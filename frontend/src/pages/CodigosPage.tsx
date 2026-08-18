import { FormEvent, useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { listarInsumos } from "../api/insumos";
import {
  CodigoComVinculos,
  VinculoInput,
  atualizarCodigo,
  contarCodigos,
  criarCodigoComVinculos,
  excluirCodigo,
  listarCodigos,
} from "../api/codigos";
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

type LinhaVinculo = { insumoId: string; gramasPorDose: string };

export function CodigosPage() {
  const queryClient = useQueryClient();
  const [busca, setBusca] = useState("");
  const [buscaDebounced, setBuscaDebounced] = useState("");
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [codigoTexto, setCodigoTexto] = useState("");
  const [linhas, setLinhas] = useState<LinhaVinculo[]>([]);
  const [erroForm, setErroForm] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setBuscaDebounced(busca), 300);
    return () => clearTimeout(timer);
  }, [busca]);

  const { data: insumos } = useQuery({ queryKey: ["insumos"], queryFn: listarInsumos });
  const { data: totalCodigos } = useQuery({ queryKey: ["codigos", "total"], queryFn: contarCodigos });

  const {
    data: codigos,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["codigos", buscaDebounced],
    queryFn: () => listarCodigos(buscaDebounced),
  });

  const salvar = useMutation({
    mutationFn: async () => {
      if (!codigoTexto.trim()) {
        throw new Error('Informe o código (o valor exato de "good.name").');
      }
      const insumoIds = linhas.map((l) => l.insumoId).filter(Boolean);
      if (new Set(insumoIds).size !== insumoIds.length) {
        throw new Error("O mesmo insumo não pode ser vinculado duas vezes ao mesmo código.");
      }
      const vinculos: VinculoInput[] = linhas
        .filter((l) => l.insumoId)
        .map((l) => {
          const gramas = Number(l.gramasPorDose.replace(",", "."));
          if (!Number.isFinite(gramas) || gramas <= 0) {
            throw new Error("Gramas por dose deve ser um número maior que zero em todos os vínculos.");
          }
          return { insumo_id: l.insumoId, gramas_por_dose: gramas };
        });

      if (editandoId) {
        await atualizarCodigo(editandoId, codigoTexto.trim(), vinculos);
      } else {
        await criarCodigoComVinculos(codigoTexto.trim(), vinculos);
      }
    },
    onSuccess: () => {
      cancelarEdicao();
      queryClient.invalidateQueries({ queryKey: ["codigos"] });
    },
    onError: (error: Error) => setErroForm(error.message),
  });

  const excluir = useMutation({
    mutationFn: (codigoId: string) => excluirCodigo(codigoId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["codigos"] }),
  });

  function iniciarEdicao(codigo: CodigoComVinculos) {
    setEditandoId(codigo.id);
    setCodigoTexto(codigo.codigo);
    setLinhas(
      codigo.codigo_insumo_vinculo.map((v) => ({
        insumoId: v.insumo_id,
        gramasPorDose: String(v.gramas_por_dose),
      }))
    );
    setErroForm(null);
  }

  function cancelarEdicao() {
    setEditandoId(null);
    setCodigoTexto("");
    setLinhas([]);
    setErroForm(null);
  }

  function adicionarLinha() {
    setLinhas((prev) => [...prev, { insumoId: "", gramasPorDose: "" }]);
  }

  function removerLinha(index: number) {
    setLinhas((prev) => prev.filter((_, i) => i !== index));
  }

  function atualizarLinha(index: number, campo: keyof LinhaVinculo, valor: string) {
    setLinhas((prev) => prev.map((linha, i) => (i === index ? { ...linha, [campo]: valor } : linha)));
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    salvar.mutate();
  }

  return (
    <div className="space-y-8">
      <div>
        <PageTitle>Códigos</PageTitle>
        <PageSubtitle>
          Cada código é o valor exato de <code className="text-brand-blue">good.name</code>{" "}
          retornado pela API de vendas (ex: "CAFE LONGO # D100281002"). Vincule cada código a
          um ou mais insumos, com a gramatura consumida por dose de cada um.
        </PageSubtitle>
      </div>

      <Card className="max-w-2xl">
        <form onSubmit={onSubmit} className="space-y-5">
          <div>
            <Label htmlFor="codigo">Código (good.name)</Label>
            <Input
              id="codigo"
              placeholder='Ex: CAFE LONGO # D100281002'
              value={codigoTexto}
              onChange={(e) => setCodigoTexto(e.target.value)}
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <Label className="mb-0">Insumos vinculados</Label>
              <Button type="button" variant="ghost" onClick={adicionarLinha}>
                + Adicionar insumo
              </Button>
            </div>

            {linhas.length === 0 && (
              <p className="text-sm text-brand-charcoal/50 italic">
                Nenhum insumo vinculado ainda — o código ficará como "não reconhecido" no
                cálculo até você adicionar pelo menos um.
              </p>
            )}

            <div className="space-y-2">
              {linhas.map((linha, index) => (
                <div key={index} className="flex gap-2 items-start">
                  <select
                    className="flex-1 rounded-xl border border-black/10 bg-white px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-blue/40"
                    value={linha.insumoId}
                    onChange={(e) => atualizarLinha(index, "insumoId", e.target.value)}
                  >
                    <option value="">Selecione um insumo...</option>
                    {insumos?.map((insumo) => (
                      <option key={insumo.id} value={insumo.id}>
                        {insumo.produto}
                        {insumo.marca ? ` — ${insumo.marca}` : ""}
                      </option>
                    ))}
                  </select>
                  <Input
                    className="w-36"
                    inputMode="decimal"
                    placeholder={
                      insumos?.find((i) => i.id === linha.insumoId)?.unidade === "unidade"
                        ? "Unidades/dose"
                        : "Gramas/dose"
                    }
                    value={linha.gramasPorDose}
                    onChange={(e) => atualizarLinha(index, "gramasPorDose", e.target.value)}
                  />
                  <Button type="button" variant="danger" onClick={() => removerLinha(index)}>
                    Remover
                  </Button>
                </div>
              ))}
            </div>
          </div>

          {erroForm && <ErrorBanner message={erroForm} />}

          <div className="flex gap-3">
            <Button type="submit" disabled={salvar.isPending}>
              {salvar.isPending ? "Salvando..." : editandoId ? "Salvar alterações" : "Adicionar código"}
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
          <div className="max-w-sm flex-1 min-w-[200px]">
            <Input
              placeholder="Buscar código..."
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
            />
          </div>
          {totalCodigos !== undefined && codigos && (
            <p className="text-sm text-brand-charcoal/50 whitespace-nowrap">
              {codigos.length} de {totalCodigos} código(s)
            </p>
          )}
        </div>

        {isLoading && <LoadingState message="Carregando códigos..." />}
        {isError && <ErrorBanner message="Não foi possível carregar os códigos." />}
        {codigos && codigos.length === 0 && (
          <EmptyState
            title="Nenhum código encontrado"
            description="Cadastre um código acima ou ajuste sua busca."
          />
        )}

        {codigos && codigos.length > 0 && (
          <div className="space-y-3">
            {codigos.map((codigo) => (
              <div
                key={codigo.id}
                className="border border-black/5 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <p className="font-medium text-sm">{codigo.codigo}</p>
                  {codigo.codigo_insumo_vinculo.length === 0 ? (
                    <p className="text-xs text-amber-700 mt-1">Sem insumo vinculado</p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5 mt-1.5">
                      {codigo.codigo_insumo_vinculo.map((v) => (
                        <span
                          key={v.id}
                          className="text-xs bg-brand-blue/10 text-brand-blue rounded-full px-2.5 py-1"
                        >
                          {v.insumo?.produto} · {v.gramas_por_dose}
                          {v.insumo?.unidade === "unidade" ? " un." : "g"}/dose
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <div className="flex gap-2 shrink-0">
                  <Button variant="ghost" onClick={() => iniciarEdicao(codigo)}>
                    Editar
                  </Button>
                  <Button
                    variant="danger"
                    onClick={() => excluir.mutate(codigo.id)}
                    disabled={excluir.isPending}
                  >
                    Excluir
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
