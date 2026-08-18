const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

export async function buscarStatusInicial(): Promise<{ temUsuarios: boolean }> {
  const response = await fetch(`${API_BASE_URL}/api/auth/bootstrap-status`);
  if (!response.ok) throw new Error("Não foi possível verificar o status do sistema.");
  return response.json();
}

export async function criarContaInicial(email: string, senha: string): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/api/auth/bootstrap`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, senha }),
  });
  if (!response.ok) {
    const corpo = await response.json().catch(() => ({}));
    throw new Error(corpo.erro ?? "Não foi possível criar a conta.");
  }
}
