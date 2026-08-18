import { useState } from "react";
import { ResultadoInsumo } from "../api/autpro";

function formatarQuantidade(valor: number, unidade: string): string {
  const numero = valor.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
  if (unidade === "unidade") {
    return `${numero} ${Number(valor) === 1 ? "unidade" : "unidades"}`;
  }
  return `${numero} g`;
}

function formatarMoeda(valor: number): string {
  return valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function rotuloPacote(item: ResultadoInsumo): string {
  if (item.gramaturaPacote == null) return "Gramatura/quantidade por caixa pendente";
  return item.unidade === "unidade"
    ? `Caixa com ${item.gramaturaPacote} unidades`
    : `Pacote de ${item.gramaturaPacote} g`;
}

export function ResultadoTabela({ resultados }: { resultados: ResultadoInsumo[] }) {
  const [expandidoId, setExpandidoId] = useState<string | null>(null);

  return (
    <div className="space-y-3">
      {resultados.map((item) => {
        const expandido = expandidoId === item.insumoId;
        const pendente = item.pacotesNecessarios == null;
        return (
          <div
            key={item.insumoId}
            className={[
              "border border-l-4 rounded-2xl overflow-hidden transition-colors",
              pendente ? "border-black/5 border-l-amber-300" : "border-black/5 border-l-brand-olive",
            ].join(" ")}
          >
            <button
              type="button"
              onClick={() => setExpandidoId(expandido ? null : item.insumoId)}
              className="w-full flex items-center justify-between gap-4 px-5 py-4 bg-white hover:bg-black/[0.015] text-left"
            >
              <div>
                <p className="font-semibold text-brand-charcoal">{item.produto}</p>
                {item.marca && <p className="text-sm text-brand-charcoal/55">{item.marca}</p>}
              </div>
              <div className="flex items-center gap-6">
                <div className="hidden sm:block text-right text-xs text-brand-charcoal/50 leading-relaxed">
                  <p>
                    {formatarQuantidade(item.gramasTotais, item.unidade)} + {item.margemPercentual}% margem
                  </p>
                  <p>{rotuloPacote(item)}</p>
                </div>
                <div className="text-right">
                  {pendente ? (
                    <span className="inline-block text-xs font-medium text-amber-700 bg-amber-50 border border-amber-200 rounded-full px-3 py-1.5">
                      ⚠ gramatura pendente
                    </span>
                  ) : (
                    <>
                      <p className="text-3xl font-bold text-brand-olive leading-none">
                        {item.pacotesNecessarios}
                      </p>
                      <p className="text-[11px] uppercase tracking-wide text-brand-charcoal/45 mt-1">
                        {item.pacotesNecessarios === 1 ? "caixa/pacote" : "caixas/pacotes"}
                      </p>
                      {item.custoTotal != null && (
                        <p className="text-xs text-brand-charcoal/60 mt-1">
                          ≈ {formatarMoeda(item.custoTotal)}
                        </p>
                      )}
                    </>
                  )}
                </div>
                <span
                  className={`text-brand-charcoal/40 transition-transform ${expandido ? "rotate-180" : ""}`}
                >
                  ▾
                </span>
              </div>
            </button>

            {expandido && (
              <div className="border-t border-black/5 bg-black/[0.015] px-5 py-4">
                {pendente && (
                  <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 mb-4">
                    Cadastre a gramatura/quantidade por caixa deste insumo para calcular quantos
                    pacotes enviar — por enquanto só temos o consumo total.
                  </p>
                )}
                {!pendente && item.valorPacote == null && (
                  <p className="text-xs text-brand-blue bg-brand-blue/5 border border-brand-blue/20 rounded-lg px-3 py-2 mb-4">
                    Cadastre o valor do pacote/caixa deste insumo para entrar na projeção de
                    gasto total.
                  </p>
                )}
                <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm mb-4">
                  <div>
                    <dt className="text-xs text-brand-charcoal/45">Consumo necessário</dt>
                    <dd className="font-medium">{formatarQuantidade(item.gramasTotais, item.unidade)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-brand-charcoal/45">Margem aplicada</dt>
                    <dd className="font-medium">{item.margemPercentual}%</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-brand-charcoal/45">Com margem</dt>
                    <dd className="font-medium">{formatarQuantidade(item.gramasComMargem, item.unidade)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-brand-charcoal/45">Pacote/caixa</dt>
                    <dd className="font-medium">{rotuloPacote(item)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-brand-charcoal/45">Valor do pacote/caixa</dt>
                    <dd className="font-medium">
                      {item.valorPacote != null ? formatarMoeda(item.valorPacote) : "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-brand-charcoal/45">Custo total estimado</dt>
                    <dd className="font-medium">
                      {item.custoTotal != null ? formatarMoeda(item.custoTotal) : "—"}
                    </dd>
                  </div>
                </dl>

                <p className="text-xs font-medium text-brand-charcoal/50 uppercase tracking-wide mb-2">
                  Detalhamento por código vendido
                </p>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-brand-charcoal/45 text-xs">
                        <th className="py-1.5 pr-4 font-medium">Código</th>
                        <th className="py-1.5 pr-4 font-medium">Doses vendidas</th>
                        <th className="py-1.5 font-medium">Consumo gerado</th>
                      </tr>
                    </thead>
                    <tbody>
                      {item.detalhePorCodigo.map((detalhe) => (
                        <tr key={detalhe.codigo} className="border-t border-black/5">
                          <td className="py-1.5 pr-4">{detalhe.codigo}</td>
                          <td className="py-1.5 pr-4">{detalhe.dosesVendidas}</td>
                          <td className="py-1.5">{formatarQuantidade(detalhe.gramasGeradas, item.unidade)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
