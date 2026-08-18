import { FormEvent, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Marca,
  atualizarMarca,
  contarInsumosDaMarca,
  criarMarca,
  excluirMarca,
  listarMarcas,
} from "../api/marcas";
import {
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  Input,
  Label,
  LoadingState,
  PageSubtitle,
  PageTitle,
} from "../components/ui";

export function MarcasPage() {
  const queryClient = useQueryClient();
  const [busca, setBusca] = useState("");
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [nome, setNome] = useState("");
  const [erroForm, setErroForm] = useState<string | null>(null);

  const { data: marcas, isLoading, isError } = useQuery({
    queryKey: ["marcas"],
    queryFn: listarMarcas,
  });

  const salvar = useMutation({
    mutationFn: async () => {
      if (!nome.trim()) throw new Error("Preencha o nome da marca.");
      if (editandoId) {
        await atualizarMarca(editandoId, nome.trim());
      } else {
        await criarMarca(nome.trim());
      }
    },
    onSuccess: () => {
      setNome("");
      setEditandoId(null);
      setErroForm(null);
      queryClient.invalidateQueries({ queryKey: ["marcas"] });
      queryClient.invalidateQueries({ queryKey: ["insumos"] });
    },
    onError: (error: Error) => setErroForm(error.message),
  });

  const excluir = useMutation({
    mutationFn: async (marca: Marca) => {
      const totalInsumos = await contarInsumosDaMarca(marca.id);
      if (totalInsumos > 0) {
        const confirmar = window.confirm(
          `"${marca.nome}" está em uso em ${totalInsumos} insumo(s). Excluir vai deixar esses insumos sem marca (eles não são apagados). Continuar?`
        );
        if (!confirmar) return;
      }
      await excluirMarca(marca.id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["marcas"] });
      queryClient.invalidateQueries({ queryKey: ["insumos"] });
    },
  });

  function iniciarEdicao(marca: Marca) {
    setEditandoId(marca.id);
    setNome(marca.nome);
    setErroForm(null);
  }

  function cancelarEdicao() {
    setEditandoId(null);
    setNome("");
    setErroForm(null);
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    salvar.mutate();
  }

  const marcasFiltradas = marcas?.filter((m) =>
    m.nome.toLowerCase().includes(busca.trim().toLowerCase())
  );

  return (
    <div className="space-y-8">
      <div>
        <PageTitle>Marcas</PageTitle>
        <PageSubtitle>
          Cadastre as marcas dos insumos aqui uma vez e depois é só selecionar na tela de
          Insumos — sem precisar redigitar.
        </PageSubtitle>
      </div>

      <Card className="max-w-md">
        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <Label htmlFor="nomeMarca">Nome da marca</Label>
            <Input
              id="nomeMarca"
              placeholder="Ex: 3 Corações"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
            />
          </div>
          {erroForm && <ErrorBanner message={erroForm} />}
          <div className="flex gap-3">
            <Button type="submit" disabled={salvar.isPending}>
              {salvar.isPending ? "Salvando..." : editandoId ? "Salvar alterações" : "Adicionar marca"}
            </Button>
            {editandoId && (
              <Button type="button" variant="secondary" onClick={cancelarEdicao}>
                Cancelar
              </Button>
            )}
          </div>
        </form>
      </Card>

      <Card>
        <div className="flex items-center justify-between mb-4 gap-4 flex-wrap">
          <div className="max-w-sm flex-1">
            <Input
              placeholder="Buscar marca..."
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
            />
          </div>
          {marcas && (
            <p className="text-sm text-brand-charcoal/50">
              {marcasFiltradas?.length} de {marcas.length} marca(s)
            </p>
          )}
        </div>

        {isLoading && <LoadingState message="Carregando marcas..." />}
        {isError && <ErrorBanner message="Não foi possível carregar as marcas." />}
        {marcasFiltradas && marcasFiltradas.length === 0 && (
          <EmptyState
            title="Nenhuma marca encontrada"
            description="Cadastre uma marca acima ou ajuste sua busca."
          />
        )}
        {marcasFiltradas && marcasFiltradas.length > 0 && (
          <div className="overflow-x-auto -mx-6">
            <table className="w-full text-sm min-w-[400px]">
              <thead>
                <tr className="text-left text-brand-charcoal/50 text-xs uppercase tracking-wide">
                  <th className="px-6 py-2 font-medium">Nome</th>
                  <th className="px-6 py-2 font-medium text-right">Ações</th>
                </tr>
              </thead>
              <tbody>
                {marcasFiltradas.map((marca) => (
                  <tr key={marca.id} className="border-t border-black/5">
                    <td className="px-6 py-3 font-medium">{marca.nome}</td>
                    <td className="px-6 py-3">
                      <div className="flex justify-end gap-2">
                        <Button variant="ghost" onClick={() => iniciarEdicao(marca)}>
                          Editar
                        </Button>
                        <Button
                          variant="danger"
                          onClick={() => excluir.mutate(marca)}
                          disabled={excluir.isPending}
                        >
                          Excluir
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
