import { Router } from "express";
import { fetchVendsFiltered } from "../services/vmpay";
import { getCachedMachines } from "../services/referenceCache";
import { supabaseAdmin } from "../lib/supabaseAdmin";
import { calcular, VinculoRow } from "../services/calculo";

export const calculoRouter = Router();

type CalculoBody = {
  clienteId?: number;
  dataInicio?: string;
  dataFim?: string;
  machineAssetNumber?: string;
  margemPercentual?: number;
};

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

// POST /api/calculo
// Etapa 3 do fluxo: única chamada pesada, disparada só no clique de "Calcular".
calculoRouter.post("/", async (req, res) => {
  const body = req.body as CalculoBody;

  if (!Number.isInteger(body.clienteId)) {
    res.status(400).json({ erro: "clienteId é obrigatório e deve ser um número." });
    return;
  }
  if (!body.dataInicio || !DATE_RE.test(body.dataInicio) || !body.dataFim || !DATE_RE.test(body.dataFim)) {
    res.status(400).json({ erro: "dataInicio e dataFim são obrigatórios no formato YYYY-MM-DD." });
    return;
  }
  const margemPercentual = body.margemPercentual ?? 0;
  if (!Number.isFinite(margemPercentual) || margemPercentual < 0) {
    res.status(400).json({ erro: "margemPercentual deve ser um número maior ou igual a zero." });
    return;
  }

  try {
    let machineId: number | undefined;
    if (body.machineAssetNumber) {
      const machines = await getCachedMachines();
      const maquina = machines.find((m) => m.asset_number === body.machineAssetNumber);
      if (!maquina) {
        res.status(404).json({ erro: `Máquina com asset_number "${body.machineAssetNumber}" não encontrada.` });
        return;
      }
      machineId = maquina.id;
    }

    const vends = await fetchVendsFiltered({
      clientId: body.clienteId!,
      machineId,
      beginDate: body.dataInicio!,
      endDate: body.dataFim!,
    });

    const vendasPorCodigo = new Map<string, number>();
    for (const vend of vends) {
      const codigo = vend.good.name;
      vendasPorCodigo.set(codigo, (vendasPorCodigo.get(codigo) ?? 0) + vend.quantity);
    }

    const codigosVendidos = Array.from(vendasPorCodigo.keys());
    const { vinculos, codigosCatalogados } = await buscarVinculos(codigosVendidos);

    const resultado = calcular(vendasPorCodigo, vinculos, margemPercentual, codigosCatalogados);
    res.json(resultado);
  } catch (error) {
    console.error("[POST /api/calculo]", error);
    res.status(502).json({ erro: "Não foi possível concluir o cálculo. Tente novamente." });
  }
});

async function buscarVinculos(
  codigosVendidos: string[]
): Promise<{ vinculos: VinculoRow[]; codigosCatalogados: Set<string> }> {
  if (codigosVendidos.length === 0) return { vinculos: [], codigosCatalogados: new Set() };

  const { data, error } = await supabaseAdmin
    .from("codigo")
    .select(
      `
      codigo,
      codigo_insumo_vinculo (
        gramas_por_dose,
        insumo:insumo_id ( id, produto, unidade, gramatura_pacote, valor_pacote, marca:marca_id ( nome ) )
      )
    `
    )
    .in("codigo", codigosVendidos);

  if (error) {
    throw new Error(`Falha ao buscar vínculos no Supabase: ${error.message}`);
  }

  type Row = {
    codigo: string;
    codigo_insumo_vinculo: {
      gramas_por_dose: number;
      insumo: {
        id: string;
        produto: string;
        unidade: string;
        gramatura_pacote: number | null;
        valor_pacote: number | null;
        marca: { nome: string } | null;
      } | null;
    }[];
  };

  const rows = (data ?? []) as unknown as Row[];
  const vinculos: VinculoRow[] = [];
  const codigosCatalogados = new Set<string>();
  for (const row of rows) {
    // Todo código que já existe na tabela `codigo` conta como catalogado,
    // mesmo sem nenhum vínculo (ex: água quente, de propósito) — só isso
    // evita que ele caia em "não reconhecidos".
    codigosCatalogados.add(row.codigo);
    for (const vinculo of row.codigo_insumo_vinculo) {
      if (!vinculo.insumo) continue;
      vinculos.push({
        codigo: row.codigo,
        insumo_id: vinculo.insumo.id,
        produto: vinculo.insumo.produto,
        marca: vinculo.insumo.marca?.nome ?? null,
        unidade: vinculo.insumo.unidade,
        gramatura_pacote: vinculo.insumo.gramatura_pacote,
        valor_pacote: vinculo.insumo.valor_pacote,
        gramas_por_dose: vinculo.gramas_por_dose,
      });
    }
  }
  return { vinculos, codigosCatalogados };
}
