import { env } from "../config/env";

const PER_PAGE = 100;
const MAX_PAGES = 500; // teto de segurança contra loop infinito

export type VmpayGood = {
  type: string;
  category_id: number | null;
  manufacturer_id: number | null;
  name: string;
  upc_code: string | null;
  barcode: string | null;
};

export type VmpayVend = {
  id: number;
  occurred_at: string;
  client_id: number;
  location_id: number;
  machine_id: number;
  installation_id: number;
  planogram_item_id: number;
  good_id: number;
  coil: string;
  quantity: number;
  value: number;
  client: { name: string };
  location: { client_id: number; name: string };
  machine: { machine_model_id: number; asset_number: string };
  good: VmpayGood;
};

export type VmpayClient = {
  id: number;
  name: string;
  corporate_name: string | null;
};

export type VmpayLocation = {
  id: number;
  client_id: number;
  name: string;
};

export type VmpayMachine = {
  id: number;
  asset_number: string;
};

export type VmpayInstallation = {
  id: number;
  location_id: number;
  machine_id: number;
};

const MAX_ATTEMPTS = 4;
const REQUEST_TIMEOUT_MS = 20_000;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * A VMPay às vezes fecha a conexão keep-alive no meio de uma sequência longa
 * de páginas (observado em produção: "SocketError: other side closed" após
 * dezenas de requisições seguidas). Isso é transitório — não é erro de lógica
 * — então tentamos de novo com backoff antes de desistir.
 *
 * Também observado: sob volume alto de chamadas, a VMPay às vezes não fecha
 * nem responde a conexão — ela fica pendurada indefinidamente. Sem um
 * timeout, o fetch nunca resolve nem rejeita, e a requisição inteira (e o
 * carregando... da tela) trava para sempre. Por isso todo fetch tem um
 * AbortController com prazo.
 */
async function vmpayGet<T>(path: string, params: Record<string, string | number | undefined>): Promise<T> {
  const url = new URL(`${env.vmpayBaseUrl}${path}`);
  url.searchParams.set("access_token", env.vmpayAccessToken);
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined) url.searchParams.set(key, String(value));
  }

  let lastError: unknown;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const response = await fetch(url.toString(), { signal: controller.signal });
      if (response.status === 429) {
        // Rate limit: espera bem mais que uma falha de socket comum antes de tentar de novo.
        const retryAfterHeader = Number(response.headers.get("retry-after"));
        const espera = Number.isFinite(retryAfterHeader) && retryAfterHeader > 0
          ? retryAfterHeader * 1000
          : 1500 * attempt;
        await sleep(espera);
        lastError = new Error(`Falha ao consultar VMPay (${path}): HTTP 429`);
        continue;
      }
      if (!response.ok) {
        throw new Error(`Falha ao consultar VMPay (${path}): HTTP ${response.status}`);
      }
      return (await response.json()) as T;
    } catch (error) {
      lastError =
        error instanceof Error && error.name === "AbortError"
          ? new Error(`Falha ao consultar VMPay (${path}): tempo esgotado (${REQUEST_TIMEOUT_MS}ms)`)
          : error;
      if (attempt < MAX_ATTEMPTS) {
        await sleep(300 * attempt);
      }
    } finally {
      clearTimeout(timeoutId);
    }
  }
  throw lastError;
}

// 3 requisições simultâneas é o ponto de equilíbrio encontrado: mais rápido
// que sequencial, mas sem disparar HTTP 429 (rate limit) da VMPay, que ocorreu
// de forma consistente com concorrência de 8.
const BATCH_CONCURRENCY = 3;

// Teto de tempo total por chamada paginada. Sem isso, um cliente com volume
// muito alto (observado: 14 mil+ vendas em 7 dias para um único cliente
// neste ambiente) combinado com páginas lentas/retries poderia, em tese,
// somar até horas (500 páginas x até 4 tentativas x 20s cada). Prefere-se
// falhar com uma mensagem clara a deixar o usuário esperando indefinidamente.
const OVERALL_DEADLINE_MS = 4 * 60 * 1000;

/**
 * Pagina buscando lotes de páginas em paralelo (em vez de uma por vez) — para
 * clientes de alto volume (observado: um único cliente pode ter dezenas de
 * milhares de vendas em poucos dias), a busca sequencial levava minutos.
 * Busca lotes de BATCH_CONCURRENCY páginas simultâneas e para assim que
 * alguma página do lote vier vazia ou menor que PER_PAGE (indicando fim dos
 * dados).
 *
 * Observação: como /vends é uma tabela viva (vendas continuam acontecendo),
 * paginação por número de página pode, em teoria, duplicar ou pular algum
 * registro de borda entre lotes se uma venda nova for inserida no meio da
 * busca — risco aceito na v1 pois a VMPay não oferece paginação por cursor.
 */
async function fetchAllPaginated<T>(path: string, extraParams: Record<string, string | number | undefined> = {}): Promise<T[]> {
  const inicio = Date.now();
  const all: T[] = [];
  for (let batchStart = 1; batchStart <= MAX_PAGES; batchStart += BATCH_CONCURRENCY) {
    if (Date.now() - inicio > OVERALL_DEADLINE_MS) {
      throw new Error(
        `Consulta a ${path} demorou demais (mais de ${OVERALL_DEADLINE_MS / 1000}s) — tente um período menor.`
      );
    }
    const pageNumbers = Array.from(
      { length: Math.min(BATCH_CONCURRENCY, MAX_PAGES - batchStart + 1) },
      (_, i) => batchStart + i
    );
    const batches = await Promise.all(
      pageNumbers.map((page) => vmpayGet<T[]>(path, { ...extraParams, page, per_page: PER_PAGE }))
    );

    let reachedEnd = false;
    for (const items of batches) {
      all.push(...items);
      if (items.length < PER_PAGE) {
        reachedEnd = true;
        break;
      }
    }
    if (reachedEnd) break;
  }
  return all;
}

export async function fetchAllClients(): Promise<VmpayClient[]> {
  return fetchAllPaginated<VmpayClient>("/clients");
}

/**
 * /locations ignora page/per_page e sempre devolve a lista fixa inteira
 * (confirmado ao vivo) — uma única chamada basta.
 */
export async function fetchAllLocations(): Promise<VmpayLocation[]> {
  return vmpayGet<VmpayLocation[]>("/locations", {});
}

/**
 * /machines também ignora page/per_page e devolve a lista fixa inteira
 * (confirmado ao vivo) — uma única chamada basta.
 */
export async function fetchAllMachines(): Promise<VmpayMachine[]> {
  return vmpayGet<VmpayMachine[]>("/machines", {});
}

/**
 * /installations pagina de verdade e filtra corretamente por location_id
 * (confirmado ao vivo) — sempre chamar já filtrado, nunca sem location_id.
 */
export async function fetchInstallationsByLocation(locationId: number): Promise<VmpayInstallation[]> {
  return fetchAllPaginated<VmpayInstallation>("/installations", { location_id: locationId });
}

export type VendsFilter = {
  clientId: number;
  machineId?: number;
  beginDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
};

/**
 * BUG CONFIRMADO NA VMPAY (não é algo que dê pra corrigir do lado deles a
 * partir daqui): o parâmetro `begin_date` de /vends é silenciosamente
 * ignorado — só `end_date` funciona como filtro. Testado ao vivo: fixando
 * end_date e variando begin_date (1 dia, 7 dias, e uma data de 8 meses atrás)
 * a API devolve exatamente os mesmos registros nas mesmas posições. Ou seja,
 * `/vends?end_date=X` devolve **todo o histórico do cliente até X**, não uma
 * janela — isso inflava as vendas de qualquer cliente para o volume
 * acumulado da conta inteira, não do período escolhido no AutPro.
 *
 * Confirmado também: os registros vêm ordenados do mais recente para o mais
 * antigo (occurred_at decrescente). Por isso a correção é paginar nós mesmos
 * a partir do topo e parar assim que a página cruzar `beginDate` — sem isso
 * teríamos que buscar o histórico inteiro do cliente a cada cálculo, que é
 * exatamente o problema que causava os tempos de 1-3 minutos e os volumes
 * "impossíveis" relatados.
 */
// Connect Vending opera no horário de Brasília (America/Sao_Paulo), UTC-3
// fixo (Brasil não tem mais horário de verão desde 2019). dataInicio/dataFim
// vêm como "meia-noite local" — sem isso, o corte de janela ficava 3h
// adiantado em relação ao que o painel da VMPay mostra (confirmado
// comparando com o relatório "Vendas" da própria plataforma).
const OFFSET_BRASILIA = "-03:00";

export async function fetchVendsFiltered(filter: VendsFilter): Promise<VmpayVend[]> {
  const beginDate = new Date(`${filter.beginDate}T00:00:00.000${OFFSET_BRASILIA}`);
  const endDate = new Date(`${filter.endDate}T23:59:59.999${OFFSET_BRASILIA}`);
  const extraParams = {
    client_id: filter.clientId,
    machine_id: filter.machineId,
    // Mantemos begin_date/end_date na chamada (não custa nada e ajuda se a
    // VMPay corrigir isso no futuro), mas o corte real de início de janela
    // é feito abaixo, em memória.
    begin_date: filter.beginDate,
    end_date: filter.endDate,
  };

  const inicio = Date.now();
  const dentroDaJanela: VmpayVend[] = [];

  for (let batchStart = 1; batchStart <= MAX_PAGES; batchStart += BATCH_CONCURRENCY) {
    if (Date.now() - inicio > OVERALL_DEADLINE_MS) {
      throw new Error(
        `Consulta a /vends demorou demais (mais de ${OVERALL_DEADLINE_MS / 1000}s) — tente um período menor.`
      );
    }

    const pageNumbers = Array.from(
      { length: Math.min(BATCH_CONCURRENCY, MAX_PAGES - batchStart + 1) },
      (_, i) => batchStart + i
    );
    const paginas = await Promise.all(
      pageNumbers.map((page) => vmpayGet<VmpayVend[]>("/vends", { ...extraParams, page, per_page: PER_PAGE }))
    );

    let cruzouInicioDaJanela = false;
    let acabouOsDados = false;

    for (const pagina of paginas) {
      for (const vend of pagina) {
        const dataVend = new Date(vend.occurred_at);
        if (dataVend < beginDate) {
          // Como vem ordenado do mais recente pro mais antigo, a partir daqui
          // só tem registro mais antigo ainda — pode parar.
          cruzouInicioDaJanela = true;
          break;
        }
        if (dataVend <= endDate) {
          dentroDaJanela.push(vend);
        }
      }
      if (pagina.length < PER_PAGE) acabouOsDados = true;
      if (cruzouInicioDaJanela) break;
    }

    if (cruzouInicioDaJanela || acabouOsDados) break;
  }

  return dentroDaJanela;
}
