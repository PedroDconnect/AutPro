import { ResultadoInsumo } from "../api/autpro";

function rotuloPacotes(item: ResultadoInsumo): string {
  const singular = item.unidade === "unidade" ? "caixa" : "pacote";
  const plural = item.unidade === "unidade" ? "caixas" : "pacotes";
  return item.pacotesNecessarios === 1 ? singular : plural;
}

export function ResumoEnvio({ resultados }: { resultados: ResultadoInsumo[] }) {
  const prontos = [...resultados]
    .filter((r) => r.pacotesNecessarios != null)
    .sort((a, b) => a.produto.localeCompare(b.produto, "pt-BR"));

  if (prontos.length === 0) return null;

  return (
    <div className="h-full rounded-2xl bg-white border border-black/5 shadow-card px-6 py-5 flex flex-col">
      <p className="text-xs font-medium text-brand-charcoal/50 uppercase tracking-wide mb-3">
        Resumo para enviar
      </p>
      <ul className="grid sm:grid-cols-2 gap-x-10 overflow-y-auto max-h-72 content-start">
        {prontos.map((item) => (
          <li
            key={item.insumoId}
            className="flex items-baseline justify-between gap-3 py-2 border-b border-black/5"
          >
            <span className="text-sm text-brand-charcoal">
              {item.produto}
              {item.marca && <span className="text-brand-charcoal/50"> · {item.marca}</span>}
            </span>
            <span className="font-semibold text-brand-olive whitespace-nowrap">
              {item.pacotesNecessarios} {rotuloPacotes(item)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
