import { FormEvent, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Insumo,
  Unidade,
  atualizarInsumo,
  contarVinculosDoInsumo,
  criarInsumo,
  excluirInsumo,
  listarInsumos,
} from "../api/insumos";
import { listarMarcas } from "../api/marcas";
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

type FormState = {
  produto: string;
  marca_id: string;
  unidade: Unidade;
  gramatura_pacote: string;
  valor_pacote: string;
};
const FORM_VAZIO: FormState = {
  produto: "",
  marca_id: "",
  unidade: "g",
  gramatura_pacote: "",
  valor_pacote: "",
};

function formatarMoeda(valor: number): string {
  return valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function InsumosPage() {
  const queryClient = useQueryClient();
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(FORM_VAZIO);
  const [erroForm, setErroForm] = useState<string | null>(null);
  const [busca, setBusca] = useState("");
  const [soPendentes, setSoPendentes] = useState(false);
  const [soSemPreco, setSoSemPreco] = useState(false);

  const { data: insumos, isLoading, isError } = useQuery({
    queryKey: ["insumos"],
    queryFn: listarInsumos,
  });
  const { data: marcas } = useQuery({ queryKey: ["marcas"], queryFn: listarMarcas });

  const salvar = useMutation({
    mutationFn: async () => {
      if (!form.produto.trim()) {
        throw new Error("Preencha o nome do produto.");
      }
      let gramatura: number | null = null;
      if (form.gramatura_pacote.trim()) {
        gramatura = Number(form.gramatura_pacote.replace(",", "."));
        if (!Number.isFinite(gramatura) || gramatura <= 0) {
          throw new Error("A gramatura/quantidade por caixa deve ser um número maior que zero (ou deixe em branco).");
        }
      }
      let valor: number | null = null;
      if (form.valor_pacote.trim()) {
        valor = Number(form.valor_pacote.replace(",", "."));
        if (!Number.isFinite(valor) || valor <= 0) {
          throw new Error("O valor do pacote deve ser um número maior que zero (ou deixe em branco).");
        }
      }
      const input = {
        produto: form.produto.trim(),
        marca_id: form.marca_id || null,
        unidade: form.unidade,
        gramatura_pacote: gramatura,
        valor_pacote: valor,
      };
      if (editandoId) {
        await atualizarInsumo(editandoId, input);
      } else {
        await criarInsumo(input);
      }
    },
    onSuccess: () => {
      setForm(FORM_VAZIO);
      setEditandoId(null);
      setErroForm(null);
      queryClient.invalidateQueries({ queryKey: ["insumos"] });
    },
    onError: (error: Error) => setErroForm(error.message),
  });

  const excluir = useMutation({
    mutationFn: async (insumo: Insumo) => {
      const totalVinculos = await contarVinculosDoInsumo(insumo.id);
      if (totalVinculos > 0) {
        const confirmar = window.confirm(
          `"${insumo.produto}" está vinculado a ${totalVinculos} código(s). Excluir mesmo assim vai remover também esses vínculos. Continuar?`
        );
        if (!confirmar) return;
        await excluirInsumo(insumo.id, true);
      } else {
        await excluirInsumo(insumo.id, false);
      }
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["insumos"] }),
  });

  function iniciarEdicao(insumo: Insumo) {
    setEditandoId(insumo.id);
    setForm({
      produto: insumo.produto,
      marca_id: insumo.marca_id ?? "",
      unidade: insumo.unidade,
      gramatura_pacote: insumo.gramatura_pacote != null ? String(insumo.gramatura_pacote) : "",
      valor_pacote: insumo.valor_pacote != null ? String(insumo.valor_pacote) : "",
    });
    setErroForm(null);
  }

  function cancelarEdicao() {
    setEditandoId(null);
    setForm(FORM_VAZIO);
    setErroForm(null);
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    salvar.mutate();
  }

  const totalPendentes = insumos?.filter((i) => i.gramatura_pacote == null).length ?? 0;
  const totalSemPreco = insumos?.filter((i) => i.valor_pacote == null).length ?? 0;

  const insumosFiltrados = insumos?.filter((i) => {
    if (soPendentes && i.gramatura_pacote != null) return false;
    if (soSemPreco && i.valor_pacote != null) return false;
    if (busca.trim() && !i.produto.toLowerCase().includes(busca.trim().toLowerCase())) return false;
    return true;
  });

  return (
    <div className="space-y-8">
      <div>
        <PageTitle>Insumos</PageTitle>
        <PageSubtitle>
          Cadastre os produtos físicos de reposição (café, chocolate, leite em pó, copo,
          açúcar...). Itens como copo, mexedor, palheta e sachê são medidos em "unidade"; os
          demais em gramas (g). O valor do pacote/caixa alimenta a projeção de gasto no cálculo.
        </PageSubtitle>
      </div>

      <Card className="max-w-xl">
        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <Label htmlFor="produto">Produto</Label>
            <Input
              id="produto"
              placeholder="Ex: Café Premium"
              value={form.produto}
              onChange={(e) => setForm((f) => ({ ...f, produto: e.target.value }))}
            />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <Label className="mb-0" htmlFor="marca">
                Marca (opcional)
              </Label>
              <Link to="/marcas" className="text-xs text-brand-blue hover:underline">
                + cadastrar nova marca
              </Link>
            </div>
            <select
              id="marca"
              className="w-full rounded-xl border border-black/10 bg-white px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-blue/40"
              value={form.marca_id}
              onChange={(e) => setForm((f) => ({ ...f, marca_id: e.target.value }))}
            >
              <option value="">— Sem marca —</option>
              {marcas?.map((marca) => (
                <option key={marca.id} value={marca.id}>
                  {marca.nome}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <Label htmlFor="unidade">Medido em</Label>
              <select
                id="unidade"
                className="w-full rounded-xl border border-black/10 bg-white px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-blue/40"
                value={form.unidade}
                onChange={(e) => setForm((f) => ({ ...f, unidade: e.target.value as Unidade }))}
              >
                <option value="g">Gramas (g)</option>
                <option value="unidade">Unidades (copo, mexedor, sachê...)</option>
              </select>
            </div>
            <div>
              <Label htmlFor="gramatura">
                {form.unidade === "unidade" ? "Unidades por caixa" : "Gramatura do pacote (g)"}
              </Label>
              <Input
                id="gramatura"
                inputMode="decimal"
                placeholder="Deixe em branco se ainda não souber"
                value={form.gramatura_pacote}
                onChange={(e) => setForm((f) => ({ ...f, gramatura_pacote: e.target.value }))}
              />
            </div>
            <div>
              <Label htmlFor="valorPacote">Valor do pacote/caixa (R$)</Label>
              <Input
                id="valorPacote"
                inputMode="decimal"
                placeholder="Deixe em branco se ainda não souber"
                value={form.valor_pacote}
                onChange={(e) => setForm((f) => ({ ...f, valor_pacote: e.target.value }))}
              />
            </div>
          </div>
          {erroForm && <ErrorBanner message={erroForm} />}
          <div className="flex gap-3">
            <Button type="submit" disabled={salvar.isPending}>
              {salvar.isPending ? "Salvando..." : editandoId ? "Salvar alterações" : "Adicionar insumo"}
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
          <div className="flex items-center gap-3 flex-1 flex-wrap">
            <div className="max-w-sm flex-1 min-w-[200px]">
              <Input
                placeholder="Buscar produto..."
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
              />
            </div>
            <label className="flex items-center gap-2 text-sm text-brand-charcoal/70 whitespace-nowrap">
              <input
                type="checkbox"
                checked={soPendentes}
                onChange={(e) => setSoPendentes(e.target.checked)}
              />
              Só sem gramatura ({totalPendentes})
            </label>
            <label className="flex items-center gap-2 text-sm text-brand-charcoal/70 whitespace-nowrap">
              <input
                type="checkbox"
                checked={soSemPreco}
                onChange={(e) => setSoSemPreco(e.target.checked)}
              />
              Só sem preço ({totalSemPreco})
            </label>
          </div>
          {insumos && (
            <p className="text-sm text-brand-charcoal/50 whitespace-nowrap">
              {insumosFiltrados?.length} de {insumos.length} insumo(s)
            </p>
          )}
        </div>

        {isLoading && <LoadingState message="Carregando insumos..." />}
        {isError && <ErrorBanner message="Não foi possível carregar os insumos." />}
        {insumosFiltrados && insumosFiltrados.length === 0 && (
          <EmptyState
            title="Nenhum insumo encontrado"
            description="Ajuste a busca/filtro ou cadastre um insumo acima."
          />
        )}
        {insumosFiltrados && insumosFiltrados.length > 0 && (
          <div className="overflow-x-auto -mx-6">
            <table className="w-full text-sm min-w-[720px]">
              <thead>
                <tr className="text-left text-brand-charcoal/50 text-xs uppercase tracking-wide">
                  <th className="px-6 py-2 font-medium">Produto</th>
                  <th className="px-6 py-2 font-medium">Marca</th>
                  <th className="px-6 py-2 font-medium">Por caixa/pacote</th>
                  <th className="px-6 py-2 font-medium">Valor pacote</th>
                  <th className="px-6 py-2 font-medium text-right">Ações</th>
                </tr>
              </thead>
              <tbody>
                {insumosFiltrados.map((insumo) => (
                  <tr key={insumo.id} className="border-t border-black/5">
                    <td className="px-6 py-3 font-medium">{insumo.produto}</td>
                    <td className="px-6 py-3 text-brand-charcoal/70">{insumo.marca ?? "—"}</td>
                    <td className="px-6 py-3 text-brand-charcoal/70">
                      {insumo.gramatura_pacote != null ? (
                        `${insumo.gramatura_pacote} ${insumo.unidade === "unidade" ? "unidades" : "g"}`
                      ) : (
                        <span className="text-amber-700 text-xs bg-amber-50 border border-amber-200 rounded-full px-2.5 py-1">
                          ⚠ pendente
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-3 text-brand-charcoal/70">
                      {insumo.valor_pacote != null ? (
                        formatarMoeda(insumo.valor_pacote)
                      ) : (
                        <span className="text-brand-blue text-xs bg-brand-blue/5 border border-brand-blue/20 rounded-full px-2.5 py-1">
                          sem preço
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-3">
                      <div className="flex justify-end gap-2">
                        <Button variant="ghost" onClick={() => iniciarEdicao(insumo)}>
                          Editar
                        </Button>
                        <Button
                          variant="danger"
                          onClick={() => excluir.mutate(insumo)}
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
