import { FormEvent, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { atualizarPapelUsuario, criarUsuario, excluirUsuario, listarUsuarios } from "../api/usuarios";
import { useAuth } from "../auth/AuthContext";
import {
  Button,
  Card,
  ErrorBanner,
  Input,
  Label,
  LoadingState,
  PageSubtitle,
  PageTitle,
} from "../components/ui";

const FORM_VAZIO = { email: "", senha: "", papel: "usuario" as "admin" | "usuario" };

export function UsuariosPage() {
  const { perfil } = useAuth();
  const souMaster = perfil?.role === "master_admin";
  const queryClient = useQueryClient();
  const [form, setForm] = useState(FORM_VAZIO);
  const [erro, setErro] = useState<string | null>(null);
  const [erroGestao, setErroGestao] = useState<string | null>(null);
  const [ultimaSenhaCriada, setUltimaSenhaCriada] = useState<{ email: string; senha: string } | null>(null);

  const { data: usuarios, isLoading, isError } = useQuery({
    queryKey: ["usuarios"],
    queryFn: listarUsuarios,
  });

  const salvar = useMutation({
    mutationFn: () => criarUsuario({ email: form.email.trim(), senha: form.senha, papel: form.papel }),
    onSuccess: () => {
      setUltimaSenhaCriada({ email: form.email.trim(), senha: form.senha });
      setForm(FORM_VAZIO);
      setErro(null);
      queryClient.invalidateQueries({ queryKey: ["usuarios"] });
    },
    onError: (error: Error) => setErro(error.message),
  });

  const mudarPapel = useMutation({
    mutationFn: ({ id, papel }: { id: string; papel: "admin" | "usuario" }) => atualizarPapelUsuario(id, papel),
    onSuccess: () => {
      setErroGestao(null);
      queryClient.invalidateQueries({ queryKey: ["usuarios"] });
    },
    onError: (error: Error) => setErroGestao(error.message),
  });

  const excluir = useMutation({
    mutationFn: (id: string) => excluirUsuario(id),
    onSuccess: () => {
      setErroGestao(null);
      queryClient.invalidateQueries({ queryKey: ["usuarios"] });
    },
    onError: (error: Error) => setErroGestao(error.message),
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    setUltimaSenhaCriada(null);
    salvar.mutate();
  }

  function onExcluir(usuario: { id: string; email: string }) {
    if (!window.confirm(`Excluir o acesso de ${usuario.email}? Essa ação não pode ser desfeita.`)) return;
    excluir.mutate(usuario.id);
  }

  return (
    <div className="space-y-8">
      <div>
        <PageTitle>Usuários</PageTitle>
        <PageSubtitle>
          Só administradores podem cadastrar, editar ou excluir insumos e códigos. Usuários
          comuns só conseguem usar a tela de cálculo.
        </PageSubtitle>
      </div>

      <Card className="max-w-xl">
        <form onSubmit={onSubmit} className="space-y-4">
          <h2 className="font-semibold text-brand-charcoal">Criar novo usuário</h2>
          <div>
            <Label htmlFor="novoEmail">E-mail</Label>
            <Input
              id="novoEmail"
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
            />
          </div>
          <div>
            <Label htmlFor="novaSenha">Senha inicial</Label>
            <Input
              id="novaSenha"
              type="text"
              required
              minLength={6}
              placeholder="Mínimo 6 caracteres"
              value={form.senha}
              onChange={(e) => setForm((f) => ({ ...f, senha: e.target.value }))}
            />
          </div>
          <div>
            <Label>Papel</Label>
            <div className="flex gap-4 text-sm">
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  checked={form.papel === "usuario"}
                  onChange={() => setForm((f) => ({ ...f, papel: "usuario" }))}
                />
                Usuário (só consulta)
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  checked={form.papel === "admin"}
                  onChange={() => setForm((f) => ({ ...f, papel: "admin" }))}
                />
                Administrador
              </label>
            </div>
          </div>

          {erro && <ErrorBanner message={erro} />}

          {ultimaSenhaCriada && (
            <div className="rounded-xl border border-brand-olive/25 bg-brand-olive/5 px-4 py-3 text-sm text-brand-charcoal">
              Usuário criado! Repasse manualmente para <strong>{ultimaSenhaCriada.email}</strong>:
              e-mail e senha <strong>{ultimaSenhaCriada.senha}</strong>.
            </div>
          )}

          <Button type="submit" disabled={salvar.isPending}>
            {salvar.isPending ? "Criando..." : "Criar usuário"}
          </Button>
        </form>
      </Card>

      <Card>
        {isLoading && <LoadingState message="Carregando usuários..." />}
        {isError && <ErrorBanner message="Não foi possível carregar os usuários." />}
        {erroGestao && <ErrorBanner message={erroGestao} />}
        {usuarios && (
          <div className="overflow-x-auto -mx-6">
            <table className="w-full text-sm min-w-[480px]">
              <thead>
                <tr className="text-left text-brand-charcoal/50 text-xs uppercase tracking-wide">
                  <th className="px-6 py-2 font-medium">E-mail</th>
                  <th className="px-6 py-2 font-medium">Papel</th>
                  <th className="px-6 py-2 font-medium">Criado em</th>
                  {souMaster && <th className="px-6 py-2 font-medium">Ações</th>}
                </tr>
              </thead>
              <tbody>
                {usuarios.map((usuario) => {
                  const ehMaster = usuario.role === "master_admin";
                  const ehVoce = usuario.id === perfil?.id;
                  return (
                    <tr key={usuario.id} className="border-t border-black/5">
                      <td className="px-6 py-3 font-medium">
                        {usuario.email}
                        {ehVoce && <span className="ml-2 text-xs text-brand-charcoal/40">(você)</span>}
                      </td>
                      <td className="px-6 py-3">
                        <span
                          className={`text-xs rounded-full px-2.5 py-1 ${
                            ehMaster
                              ? "bg-brand-charcoal/10 text-brand-charcoal"
                              : usuario.role === "admin"
                                ? "bg-brand-olive/10 text-brand-olive"
                                : "bg-brand-blue/10 text-brand-blue"
                          }`}
                        >
                          {ehMaster ? "Admin master" : usuario.role === "admin" ? "Administrador" : "Usuário"}
                        </span>
                      </td>
                      <td className="px-6 py-3 text-brand-charcoal/60">
                        {new Date(usuario.created_at).toLocaleDateString("pt-BR")}
                      </td>
                      {souMaster && (
                        <td className="px-6 py-3">
                          {ehMaster ? (
                            <span className="text-brand-charcoal/40 text-xs">—</span>
                          ) : (
                            <div className="flex items-center gap-2">
                              <select
                                value={usuario.role}
                                disabled={mudarPapel.isPending}
                                onChange={(e) =>
                                  mudarPapel.mutate({
                                    id: usuario.id,
                                    papel: e.target.value as "admin" | "usuario",
                                  })
                                }
                                className="text-xs rounded-lg border border-black/10 px-2 py-1 bg-white"
                              >
                                <option value="usuario">Usuário</option>
                                <option value="admin">Administrador</option>
                              </select>
                              <button
                                type="button"
                                disabled={excluir.isPending || ehVoce}
                                onClick={() => onExcluir(usuario)}
                                className="text-xs text-red-600 hover:text-red-700 disabled:opacity-40 disabled:cursor-not-allowed"
                              >
                                Excluir
                              </button>
                            </div>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
