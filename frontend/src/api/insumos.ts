import { supabase } from "../lib/supabaseClient";

export type Unidade = "g" | "unidade";

export type Insumo = {
  id: string;
  produto: string;
  marca_id: string | null;
  marca: string | null; // nome da marca, resolvido via join — só leitura
  unidade: Unidade;
  gramatura_pacote: number | null;
  valor_pacote: number | null;
  created_at: string;
  updated_at: string;
};

export type InsumoInput = {
  produto: string;
  marca_id: string | null;
  unidade: Unidade;
  gramatura_pacote: number | null;
  valor_pacote: number | null;
};

type InsumoRow = Omit<Insumo, "marca"> & { marca: { nome: string } | null };

function paraInsumo(row: InsumoRow): Insumo {
  return { ...row, marca: row.marca?.nome ?? null };
}

export async function listarInsumos(): Promise<Insumo[]> {
  const { data, error } = await supabase
    .from("insumo")
    .select("*, marca:marca_id ( nome )")
    .order("produto");
  if (error) throw new Error(error.message);
  return (data as unknown as InsumoRow[]).map(paraInsumo);
}

export async function criarInsumo(input: InsumoInput): Promise<Insumo> {
  const { data, error } = await supabase
    .from("insumo")
    .insert(input)
    .select("*, marca:marca_id ( nome )")
    .single();
  if (error) throw new Error(error.message);
  return paraInsumo(data as unknown as InsumoRow);
}

export async function atualizarInsumo(id: string, input: InsumoInput): Promise<Insumo> {
  const { data, error } = await supabase
    .from("insumo")
    .update(input)
    .eq("id", id)
    .select("*, marca:marca_id ( nome )")
    .single();
  if (error) throw new Error(error.message);
  return paraInsumo(data as unknown as InsumoRow);
}

export async function contarVinculosDoInsumo(id: string): Promise<number> {
  const { count, error } = await supabase
    .from("codigo_insumo_vinculo")
    .select("id", { count: "exact", head: true })
    .eq("insumo_id", id);
  if (error) throw new Error(error.message);
  return count ?? 0;
}

export async function excluirInsumo(id: string, comCascata: boolean): Promise<void> {
  if (comCascata) {
    const { error: erroVinculos } = await supabase
      .from("codigo_insumo_vinculo")
      .delete()
      .eq("insumo_id", id);
    if (erroVinculos) throw new Error(erroVinculos.message);
  }
  const { error } = await supabase.from("insumo").delete().eq("id", id);
  if (error) throw new Error(error.message);
}
