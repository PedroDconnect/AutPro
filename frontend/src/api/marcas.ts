import { supabase } from "../lib/supabaseClient";

export type Marca = {
  id: string;
  nome: string;
  created_at: string;
  updated_at: string;
};

export async function listarMarcas(): Promise<Marca[]> {
  const { data, error } = await supabase.from("marca").select("*").order("nome");
  if (error) throw new Error(error.message);
  return data;
}

export async function criarMarca(nome: string): Promise<Marca> {
  const { data, error } = await supabase.from("marca").insert({ nome }).select().single();
  if (error) throw new Error(error.message);
  return data;
}

export async function atualizarMarca(id: string, nome: string): Promise<Marca> {
  const { data, error } = await supabase
    .from("marca")
    .update({ nome })
    .eq("id", id)
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function contarInsumosDaMarca(id: string): Promise<number> {
  const { count, error } = await supabase
    .from("insumo")
    .select("id", { count: "exact", head: true })
    .eq("marca_id", id);
  if (error) throw new Error(error.message);
  return count ?? 0;
}

export async function excluirMarca(id: string): Promise<void> {
  const { error } = await supabase.from("marca").delete().eq("id", id);
  if (error) throw new Error(error.message);
}
