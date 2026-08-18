export type VinculoRow = {
  codigo: string;
  insumo_id: string;
  produto: string;
  marca: string | null;
  unidade: string;
  gramatura_pacote: number | null;
  valor_pacote: number | null;
  gramas_por_dose: number;
};

export type CodigoDetalhe = {
  codigo: string;
  dosesVendidas: number;
  gramasGeradas: number;
};

export type ResultadoInsumo = {
  insumoId: string;
  produto: string;
  marca: string | null;
  unidade: string;
  gramaturaPacote: number | null;
  gramasTotais: number;
  margemPercentual: number;
  gramasComMargem: number;
  // null quando o insumo ainda não tem gramatura_pacote cadastrada — não dá
  // pra saber quantos pacotes enviar, mas o consumo total já é útil por si só.
  pacotesNecessarios: number | null;
  valorPacote: number | null;
  // null quando falta gramatura_pacote e/ou valor_pacote — sem os dois não
  // dá pra projetar o custo desse insumo.
  custoTotal: number | null;
  detalhePorCodigo: CodigoDetalhe[];
};

export type NaoReconhecido = {
  codigo: string;
  dosesVendidas: number;
};

export type ResultadoCalculo = {
  resultados: ResultadoInsumo[];
  naoReconhecidos: NaoReconhecido[];
  // soma de custoTotal de quem já tem preço cadastrado — projeção parcial se
  // insumosSemPreco > 0.
  custoTotalGeral: number;
  insumosSemPreco: number;
};

/**
 * Regra de negócio central do AutPro.
 *
 * vendasPorCodigo: soma de `quantity` por `good.name` (nunca contar registros).
 * vinculos: uma linha por (codigo, insumo) vinculado, já com dados do insumo.
 * margemPercentual: aplicada uma única vez sobre o total agregado do insumo,
 * nunca por código individualmente.
 * codigosCatalogados: todo `codigo` que já existe na tabela `codigo`, mesmo
 * que sem nenhum vínculo (ex: "ÁGUA QUENTE" — dispensers de água pura, que
 * não consomem nenhum insumo físico de propósito). Um código vendido que
 * esteja aqui, mas sem vínculo, é silenciosamente ignorado; só vai para
 * naoReconhecidos quem realmente não foi cadastrado ainda.
 *
 * Critério de aceite: 114 doses × 7g/dose = 798g; margem 2% -> 813.96g;
 * pacote de 800g -> ceil(813.96/800) = 2 pacotes.
 */
export function calcular(
  vendasPorCodigo: Map<string, number>,
  vinculos: VinculoRow[],
  margemPercentual: number,
  codigosCatalogados: Set<string> = new Set()
): ResultadoCalculo {
  if (!Number.isFinite(margemPercentual) || margemPercentual < 0) {
    throw new Error("Margem percentual inválida: deve ser um número maior ou igual a zero.");
  }

  const vinculosPorCodigo = new Map<string, VinculoRow[]>();
  for (const vinculo of vinculos) {
    const lista = vinculosPorCodigo.get(vinculo.codigo) ?? [];
    lista.push(vinculo);
    vinculosPorCodigo.set(vinculo.codigo, lista);
  }

  type Acumulador = {
    produto: string;
    marca: string | null;
    unidade: string;
    gramaturaPacote: number | null;
    valorPacote: number | null;
    gramasTotais: number;
    detalhePorCodigo: CodigoDetalhe[];
  };
  const acumuladoPorInsumo = new Map<string, Acumulador>();
  const naoReconhecidos: NaoReconhecido[] = [];

  for (const [codigo, dosesVendidas] of vendasPorCodigo.entries()) {
    const vinculosDoCodigo = vinculosPorCodigo.get(codigo);
    if (!vinculosDoCodigo || vinculosDoCodigo.length === 0) {
      if (!codigosCatalogados.has(codigo)) {
        naoReconhecidos.push({ codigo, dosesVendidas });
      }
      continue;
    }

    for (const vinculo of vinculosDoCodigo) {
      const gramasGeradas = dosesVendidas * vinculo.gramas_por_dose;
      const atual = acumuladoPorInsumo.get(vinculo.insumo_id) ?? {
        produto: vinculo.produto,
        marca: vinculo.marca,
        unidade: vinculo.unidade,
        gramaturaPacote: vinculo.gramatura_pacote,
        valorPacote: vinculo.valor_pacote,
        gramasTotais: 0,
        detalhePorCodigo: [],
      };
      atual.gramasTotais += gramasGeradas;
      atual.detalhePorCodigo.push({ codigo, dosesVendidas, gramasGeradas });
      acumuladoPorInsumo.set(vinculo.insumo_id, atual);
    }
  }

  const resultados: ResultadoInsumo[] = Array.from(acumuladoPorInsumo.entries()).map(
    ([insumoId, acumulado]) => {
      const gramasComMargem = acumulado.gramasTotais * (1 + margemPercentual / 100);
      const pacotesNecessarios =
        acumulado.gramaturaPacote != null ? Math.ceil(gramasComMargem / acumulado.gramaturaPacote) : null;
      const custoTotal =
        pacotesNecessarios != null && acumulado.valorPacote != null
          ? pacotesNecessarios * acumulado.valorPacote
          : null;
      return {
        insumoId,
        produto: acumulado.produto,
        marca: acumulado.marca,
        unidade: acumulado.unidade,
        gramaturaPacote: acumulado.gramaturaPacote,
        gramasTotais: acumulado.gramasTotais,
        margemPercentual,
        gramasComMargem,
        pacotesNecessarios,
        valorPacote: acumulado.valorPacote,
        custoTotal,
        detalhePorCodigo: acumulado.detalhePorCodigo,
      };
    }
  );

  const custoTotalGeral = resultados.reduce((soma, r) => soma + (r.custoTotal ?? 0), 0);
  const insumosSemPreco = resultados.filter((r) => r.custoTotal == null).length;

  return { resultados, naoReconhecidos, custoTotalGeral, insumosSemPreco };
}
