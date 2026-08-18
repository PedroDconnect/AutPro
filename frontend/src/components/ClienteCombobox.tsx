import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Cliente, buscarClientes } from "../api/autpro";
import { Input } from "./ui";

type Props = {
  clienteSelecionado: Cliente | null;
  onSelecionar: (cliente: Cliente | null) => void;
};

export function ClienteCombobox({ clienteSelecionado, onSelecionar }: Props) {
  const [texto, setTexto] = useState(clienteSelecionado?.nome ?? "");
  const [buscaDebounced, setBuscaDebounced] = useState("");
  const [aberto, setAberto] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = setTimeout(() => setBuscaDebounced(texto), 300);
    return () => clearTimeout(timer);
  }, [texto]);

  useEffect(() => {
    function onClickFora(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setAberto(false);
      }
    }
    document.addEventListener("mousedown", onClickFora);
    return () => document.removeEventListener("mousedown", onClickFora);
  }, []);

  const { data: clientes, isFetching } = useQuery({
    queryKey: ["clientes", buscaDebounced],
    queryFn: () => buscarClientes(buscaDebounced),
    enabled: aberto,
  });

  function selecionar(cliente: Cliente) {
    onSelecionar(cliente);
    setTexto(cliente.nome);
    setAberto(false);
  }

  function limpar() {
    onSelecionar(null);
    setTexto("");
    setAberto(false);
  }

  return (
    <div className="relative" ref={containerRef}>
      <Input
        placeholder="Digite o nome do cliente..."
        value={texto}
        onFocus={() => setAberto(true)}
        onChange={(e) => {
          setTexto(e.target.value);
          onSelecionar(null);
          setAberto(true);
        }}
      />
      {clienteSelecionado && (
        <button
          type="button"
          onClick={limpar}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-brand-charcoal/40 hover:text-brand-charcoal/70 text-sm"
          aria-label="Limpar cliente selecionado"
        >
          ✕
        </button>
      )}

      {aberto && !clienteSelecionado && (
        <div className="absolute z-10 mt-1.5 w-full max-h-64 overflow-y-auto rounded-xl border border-black/10 bg-white shadow-card">
          {isFetching && (
            <p className="px-4 py-3 text-sm text-brand-charcoal/50">Buscando clientes...</p>
          )}
          {!isFetching && clientes?.length === 0 && (
            <p className="px-4 py-3 text-sm text-brand-charcoal/50">Nenhum cliente encontrado.</p>
          )}
          {!isFetching &&
            clientes?.map((cliente) => (
              <button
                key={cliente.id}
                type="button"
                onClick={() => selecionar(cliente)}
                className="w-full text-left px-4 py-2.5 text-sm hover:bg-brand-blue/5 text-brand-charcoal"
              >
                {cliente.nome}
              </button>
            ))}
        </div>
      )}
    </div>
  );
}
