import { authHeader } from "../lib/supabaseClient";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

export type Usuario = {
  id: string;
  email: string;
  role: "admin" | "usuario" | "master_admin";
  created_at: string;
};

export type NovoUsuarioInput = {
  email: string;
  senha: string;
  papel: "admin" | "usuario";
};

async function tratarResposta<T>(response: Response): Promise<T> {
  if (!response.ok) {
    let mensagem = `Erro inesperado (HTTP ${response.status}).`;
    try {
      const corpo = await response.json();
      if (corpo?.erro) mensagem = corpo.erro;
    } catch {
      // sem corpo JSON
    }
    throw new Error(mensagem);
  }
  return response.json() as Promise<T>;
}

export async function listarUsuarios(): Promise<Usuario[]> {
  const response = await fetch(`${API_BASE_URL}/api/usuarios`, {
    headers: await authHeader(),
  });
  return tratarResposta<Usuario[]>(response);
}

export async function criarUsuario(input: NovoUsuarioInput): Promise<Usuario> {
  const response = await fetch(`${API_BASE_URL}/api/usuarios`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(await authHeader()) },
    body: JSON.stringify(input),
  });
  return tratarResposta<Usuario>(response);
}

// Só o admin master pode chamar — muda o papel de outro usuário.
export async function atualizarPapelUsuario(id: string, papel: "admin" | "usuario"): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/api/usuarios/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...(await authHeader()) },
    body: JSON.stringify({ papel }),
  });
  await tratarResposta<unknown>(response);
}

// Só o admin master pode chamar — exclui o acesso de outro usuário.
export async function excluirUsuario(id: string): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/api/usuarios/${id}`, {
    method: "DELETE",
    headers: await authHeader(),
  });
  if (!response.ok) {
    let mensagem = `Erro inesperado (HTTP ${response.status}).`;
    try {
      const corpo = await response.json();
      if (corpo?.erro) mensagem = corpo.erro;
    } catch {
      // sem corpo JSON
    }
    throw new Error(mensagem);
  }
}
