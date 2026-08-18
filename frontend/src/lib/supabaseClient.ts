import { createClient } from "@supabase/supabase-js";

// Publishable key: seguro no front-end. As tabelas (insumo, codigo,
// codigo_insumo_vinculo) têm RLS habilitada no Supabase, restrita a admin.
export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
);

// Usado para autenticar chamadas ao backend próprio (Express) — o token de
// sessão do usuário logado vai no header Authorization.
export async function authHeader(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}
