import { useEffect, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Cliente, ResultadoCalculo, buscarMaquinasDoCliente, calcularReabastecimento } from "../api/autpro";
import { ClienteCombobox } from "../components/ClienteCombobox";
import { ResultadoTabela } from "../components/ResultadoTabela";
import { ResumoEnvio } from "../components/ResumoEnvio";
import { AlertaNaoReconhecidos } from "../components/AlertaNaoReconhecidos";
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
  StepLabel,
} from "../components/ui";

function hojeISO(): string {
  return new Date().toISOString().slice(0, 10);
}

function haDiasAtrasISO(dias: number): string {
  const data = new Date();
  data.setDate(data.getDate() - dias);
  return data.toISOString().slice(0, 10);
}

type PeriodoPreset = "ultimos7" | "ultimos15" | "ultimoMes" | "personalizado";

const PRESETS: { chave: PeriodoPreset; rotulo: string; dias?: number }[] = [
  { chave: "ultimos7", rotulo: "Últimos 7 dias", dias: 7 },
  { chave: "ultimos15", rotulo: "Últimos 15 dias", dias: 15 },
  { chave: "ultimoMes", rotulo: "Último mês", dias: 30 },
  { chave: "personalizado", rotulo: "Personalizado" },
];

function mensagemDeEspera(segundos: number): string {
  if (segundos < 10) {
    return "Buscando vendas desse cliente na VMPay e cruzando com os insumos cadastrados...";
  }
  if (segundos < 30) {
    return `Ainda buscando (${segundos}s)... clientes com bastante movimento levam um pouco mais.`;
  }
  return `Ainda buscando (${segundos}s)... para clientes com muito volume de vendas isso pode levar até 2-3 minutos. Não feche a página.`;
}

function useSegundosDecorridos(ativo: boolean): number {
  const [segundos, setSegundos] = useState(0);
  useEffect(() => {
    if (!ativo) {
      setSegundos(0);
      return;
    }
    const inicio = Date.now();
    const id = setInterval(() => setSegundos(Math.floor((Date.now() - inicio) / 1000)), 1000);
    return () => clearInterval(id);
  }, [ativo]);
  return segundos;
}

export function CalculoPage() {
  const [cliente, setCliente] = useState<Cliente | null>(null);
  const [assetNumber, setAssetNumber] = useState<string>("");
  const [preset, setPreset] = useState<PeriodoPreset>("ultimoMes");
  const [dataInicio, setDataInicio] = useState(haDiasAtrasISO(30));
  const [dataFim, setDataFim] = useState(hojeISO());
  const [margem, setMargem] = useState("0");
  const [erroValidacao, setErroValidacao] = useState<string | null>(null);

  function aplicarPreset(chave: PeriodoPreset) {
    setPreset(chave);
    const definicao = PRESETS.find((p) => p.chave === chave);
    if (definicao?.dias) {
      setDataInicio(haDiasAtrasISO(definicao.dias));
      setDataFim(hojeISO());
    }
  }

  const { data: maquinas, isFetching: carregandoMaquinas } = useQuery({
    queryKey: ["maquinas", cliente?.id],
    queryFn: () => buscarMaquinasDoCliente(cliente!.id),
    enabled: !!cliente,
  });

  const calculo = useMutation({
    mutationFn: (): Promise<ResultadoCalculo> => {
      const margemNumero = Number(margem.replace(",", "."));
      return calcularReabastecimento({
        clienteId: cliente!.id,
        dataInicio,
        dataFim,
        machineAssetNumber: assetNumber || undefined,
        margemPercentual: margemNumero,
      });
    },
  });

  const segundosCalculando = useSegundosDecorridos(calculo.isPending);

  function onCalcular() {
    setErroValidacao(null);
    const margemNumero = Number(margem.replace(",", "."));
    if (!cliente) {
      setErroValidacao("Selecione um cliente antes de calcular.");
      return;
    }
    if (!dataInicio || !dataFim) {
      setErroValidacao("Informe o período (data início e data fim).");
      return;
    }
    if (dataInicio > dataFim) {
      setErroValidacao("A data de início não pode ser depois da data de fim.");
      return;
    }
    if (!Number.isFinite(margemNumero) || margemNumero < 0) {
      setErroValidacao("A margem de segurança deve ser um número maior ou igual a zero.");
      return;
    }
    calculo.mutate();
  }

  function onSelecionarCliente(novoCliente: Cliente | null) {
    setCliente(novoCliente);
    setAssetNumber("");
    calculo.reset();
  }

  const resultado = calculo.data;
  const semVendas = resultado && resultado.resultados.length === 0 && resultado.naoReconhecidos.length === 0;

  return (
    <div className="space-y-8">
      <div>
        <PageTitle>Calcular reabastecimento</PageTitle>
        <PageSubtitle>
          Escolha o cliente, opcionalmente uma máquina específica, o período e a margem de
          segurança para descobrir quantos pacotes de cada insumo enviar.
        </PageSubtitle>
      </div>

      <Card className="max-w-3xl">
        <div className="space-y-6">
          <div>
            <StepLabel numero={1} concluido={!!cliente}>
              Cliente
            </StepLabel>
            <ClienteCombobox clienteSelecionado={cliente} onSelecionar={onSelecionarCliente} />
          </div>

          <div className="pt-6 border-t border-black/5">
            <StepLabel numero={2} concluido={!!cliente}>
              Máquina (opcional)
            </StepLabel>
            <select
              disabled={!cliente}
              className="w-full rounded-xl border border-black/10 bg-white px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-blue/40 disabled:bg-black/5 disabled:text-brand-charcoal/40 disabled:cursor-not-allowed"
              value={assetNumber}
              onChange={(e) => setAssetNumber(e.target.value)}
            >
              <option value="">Todas as máquinas do cliente</option>
              {maquinas?.map((maquina) => (
                <option key={maquina.machineId} value={maquina.assetNumber}>
                  Máquina {maquina.assetNumber}
                </option>
              ))}
            </select>
            {cliente && carregandoMaquinas && (
              <p className="text-xs text-brand-charcoal/50 mt-1.5">Buscando máquinas desse cliente...</p>
            )}
            {cliente && !carregandoMaquinas && maquinas?.length === 0 && (
              <p className="text-xs text-brand-charcoal/50 mt-1.5">
                Nenhuma máquina instalada encontrada para esse cliente.
              </p>
            )}
          </div>

          <div className="pt-6 border-t border-black/5">
            <StepLabel numero={3} concluido={!!cliente}>
              Período e margem de segurança
            </StepLabel>

            <div className="flex flex-wrap gap-2 mb-3">
              {PRESETS.map((p) => (
                <button
                  key={p.chave}
                  type="button"
                  disabled={!cliente}
                  onClick={() => aplicarPreset(p.chave)}
                  className={[
                    "text-sm rounded-full px-3.5 py-1.5 border transition-colors disabled:opacity-40 disabled:cursor-not-allowed",
                    preset === p.chave
                      ? "bg-brand-olive text-white border-brand-olive"
                      : "bg-white text-brand-charcoal/70 border-black/10 hover:bg-black/[0.03]",
                  ].join(" ")}
                >
                  {p.rotulo}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <Label htmlFor="dataInicio" className="text-xs text-brand-charcoal/55">
                  Data início
                </Label>
                <Input
                  id="dataInicio"
                  type="date"
                  disabled={!cliente}
                  value={dataInicio}
                  onChange={(e) => {
                    setDataInicio(e.target.value);
                    setPreset("personalizado");
                  }}
                />
              </div>
              <div>
                <Label htmlFor="dataFim" className="text-xs text-brand-charcoal/55">
                  Data fim
                </Label>
                <Input
                  id="dataFim"
                  type="date"
                  disabled={!cliente}
                  value={dataFim}
                  onChange={(e) => {
                    setDataFim(e.target.value);
                    setPreset("personalizado");
                  }}
                />
              </div>
              <div>
                <Label htmlFor="margem" className="text-xs text-brand-charcoal/55">
                  Margem de segurança (%)
                </Label>
                <Input
                  id="margem"
                  type="text"
                  inputMode="decimal"
                  disabled={!cliente}
                  placeholder="Ex: 2"
                  value={margem}
                  onChange={(e) => setMargem(e.target.value)}
                />
              </div>
            </div>
          </div>

          {erroValidacao && <ErrorBanner message={erroValidacao} />}
          {calculo.isError && (
            <ErrorBanner message={(calculo.error as Error).message ?? "Falha ao calcular."} />
          )}

          <Button onClick={onCalcular} disabled={!cliente || calculo.isPending} className="w-full sm:w-auto">
            {calculo.isPending ? "Calculando..." : "Calcular"}
          </Button>
        </div>
      </Card>

      {calculo.isPending && (
        <Card>
          <LoadingState message={mensagemDeEspera(segundosCalculando)} />
        </Card>
      )}

      {resultado && !calculo.isPending && (
        <div className="space-y-6">
          {semVendas ? (
            <Card>
              <EmptyState
                title="Nenhuma venda encontrada nesse período"
                description="Confira o cliente, a máquina e o intervalo de datas escolhidos."
              />
            </Card>
          ) : (
            <>
              {resultado.resultados.length > 0 && (
                <div className="space-y-8">
                  <div>
                    <p className="text-xs font-semibold text-brand-charcoal/45 uppercase tracking-wider mb-3">
                      Resultado do cálculo
                    </p>
                    <div className="grid lg:grid-cols-[1.3fr_1fr] gap-5 items-stretch">
                      <ResumoEnvio resultados={resultado.resultados} />
                      <div className="rounded-2xl bg-brand-olive text-white px-6 py-5 flex flex-col justify-center gap-2">
                        <p className="text-sm text-white/75">
                          Projeção de gasto total com reabastecimento
                        </p>
                        <p className="text-3xl font-bold">
                          {resultado.custoTotalGeral.toLocaleString("pt-BR", {
                            style: "currency",
                            currency: "BRL",
                          })}
                        </p>
                        {resultado.insumosSemPreco > 0 && (
                          <p className="text-xs text-white/75">
                            Valor parcial — {resultado.insumosSemPreco} insumo(s) ainda sem preço
                            de pacote/caixa cadastrado.
                          </p>
                        )}
                      </div>
                    </div>
                  </div>

                  <div>
                    <h2 className="text-lg font-semibold text-brand-charcoal mb-3">
                      Reabastecimento por insumo
                    </h2>
                    <ResultadoTabela resultados={resultado.resultados} />
                  </div>
                </div>
              )}
              <AlertaNaoReconhecidos itens={resultado.naoReconhecidos} />
            </>
          )}
        </div>
      )}
    </div>
  );
}
