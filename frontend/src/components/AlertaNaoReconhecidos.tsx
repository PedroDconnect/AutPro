import { NaoReconhecido } from "../api/autpro";

export function AlertaNaoReconhecidos({ itens }: { itens: NaoReconhecido[] }) {
  if (itens.length === 0) return null;

  return (
    <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
      <p className="font-medium text-amber-900">
        {itens.length} código(s) vendido(s) sem insumo vinculado
      </p>
      <p className="text-sm text-amber-800/80 mt-1 mb-3">
        Esses códigos venderam no período filtrado, mas ainda não foram cadastrados na tela de
        Códigos. Eles não entraram no cálculo acima — cadastre o vínculo e recalcule quando
        puder.
      </p>
      <ul className="space-y-1">
        {itens.map((item) => (
          <li
            key={item.codigo}
            className="flex items-center justify-between text-sm bg-white/60 rounded-lg px-3 py-1.5"
          >
            <span className="text-amber-900">{item.codigo}</span>
            <span className="text-amber-700/80">{item.dosesVendidas} doses</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
