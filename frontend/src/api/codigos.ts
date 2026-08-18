import { supabase } from "../lib/supabaseClient";

export type VinculoComInsumo = {
  id: string;
  insumo_id: string;
  gramas_por_dose: number;
  insumo: {
    id: string;
    produto: string;
    marca: string | null;
    unidade: "g" | "unidade";
    gramatura_pacote: number | null;
  } | null;
};

type VinculoComInsumoRow = Omit<VinculoComInsumo, "insumo"> & {
  insumo: (Omit<NonNullable<VinculoComInsumo["insumo"]>, "marca"> & { marca: { nome: string } | null }) | null;
};

export type CodigoComVinculos = {
  id: string;
  codigo: string;
  created_at: string;
  updated_at: string;
  codigo_insumo_vinculo: VinculoComInsumo[];
};

type CodigoComVinculosRow = Omit<CodigoComVinculos, "codigo_insumo_vinculo"> & {
  codigo_insumo_vinculo: VinculoComInsumoRow[];
};

export type VinculoInput = {
  insumo_id: string;
  gramas_por_dose: number;
};

export async function listarCodigos(search: string): Promise<CodigoComVinculos[]> {
  let query = supabase
    .from("codigo")
    .select(
      `
      id, codigo, created_at, updated_at,
      codigo_insumo_vinculo (
        id, insumo_id, gramas_por_dose,
        insumo:insumo_id ( id, produto, unidade, gramatura_pacote, marca:marca_id ( nome ) )
      )
    `
    )
    .order("codigo");

  if (search) {
    query = query.ilike("codigo", `%${search}%`);
  }

  const { data, error } = await query;
  if (error) throw new Error(error.message);

  const rows = data as unknown as CodigoComVinculosRow[];
  return rows.map((row) => ({
    ...row,
    codigo_insumo_vinculo: row.codigo_insumo_vinculo.map((v) => ({
      ...v,
      insumo: v.insumo ? { ...v.insumo, marca: v.insumo.marca?.nome ?? null } : null,
    })),
  }));
}

export async function contarCodigos(): Promise<number> {
  const { count, error } = await supabase.from("codigo").select("id", { count: "exact", head: true });
  if (error) throw new Error(error.message);
  return count ?? 0;
}

export async function criarCodigoComVinculos(
  codigoTexto: string,
  vinculos: VinculoInput[]
): Promise<void> {
  const insumoIds = vinculos.map((v) => v.insumo_id);
  if (new Set(insumoIds).size !== insumoIds.length) {
    throw new Error("O mesmo insumo não pode ser vinculado duas vezes ao mesmo código.");
  }

  const { data: codigo, error: erroCodigo } = await supabase
    .from("codigo")
    .insert({ codigo: codigoTexto })
    .select()
    .single();
  if (erroCodigo) throw new Error(erroCodigo.message);

  if (vinculos.length > 0) {
    const { error: erroVinculos } = await supabase.from("codigo_insumo_vinculo").insert(
      vinculos.map((v) => ({
        codigo_id: codigo.id,
        insumo_id: v.insumo_id,
        gramas_por_dose: v.gramas_por_dose,
      }))
    );
    if (erroVinculos) throw new Error(erroVinculos.message);
  }
}

export async function atualizarCodigo(
  codigoId: string,
  codigoTexto: string,
  vinculos: VinculoInput[]
): Promise<void> {
  const insumoIds = vinculos.map((v) => v.insumo_id);
  if (new Set(insumoIds).size !== insumoIds.length) {
    throw new Error("O mesmo insumo não pode ser vinculado duas vezes ao mesmo código.");
  }

  const { error: erroCodigo } = await supabase
    .from("codigo")
    .update({ codigo: codigoTexto })
    .eq("id", codigoId);
  if (erroCodigo) throw new Error(erroCodigo.message);

  const { error: erroLimpeza } = await supabase
    .from("codigo_insumo_vinculo")
    .delete()
    .eq("codigo_id", codigoId);
  if (erroLimpeza) throw new Error(erroLimpeza.message);

  if (vinculos.length > 0) {
    const { error: erroVinculos } = await supabase.from("codigo_insumo_vinculo").insert(
      vinculos.map((v) => ({
        codigo_id: codigoId,
        insumo_id: v.insumo_id,
        gramas_por_dose: v.gramas_por_dose,
      }))
    );
    if (erroVinculos) throw new Error(erroVinculos.message);
  }
}

export async function excluirCodigo(codigoId: string): Promise<void> {
  const { error } = await supabase.from("codigo").delete().eq("id", codigoId);
  if (error) throw new Error(error.message);
}
