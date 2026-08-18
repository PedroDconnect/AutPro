import { authHeader } from "../lib/supabaseClient";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

export type Cliente = {
  id: number;
  nome: string;
};

export type Maquina = {
  machineId: number;
  assetNumber: string;
};

export type CodigoDetalhe = {
  codigo: string;
  dosesVendidas: number;
  gramasGeradas: number;
};

export type ResultadoInsumo = {
  insumoId: string;
  produto: string;
  marca: string | null;
  unidade: string;
  gramaturaPacote: number | null;
  gramasTotais: number;
  margemPercentual: number;
  gramasComMargem: number;
  pacotesNecessarios: number | null;
  valorPacote: number | null;
  custoTotal: number | null;
  detalhePorCodigo: CodigoDetalhe[];
};

export type NaoReconhecido = {
  codigo: string;
  dosesVendidas: number;
};

export type ResultadoCalculo = {
  resultados: ResultadoInsumo[];
  naoReconhecidos: NaoReconhecido[];
  custoTotalGeral: number;
  insumosSemPreco: number;
};

export type CalculoParams = {
  clienteId: number;
  dataInicio: string;
  dataFim: string;
  machineAssetNumber?: string;
  margemPercentual: number;
};

async function tratarResposta<T>(response: Response): Promise<T> {
  if (!response.ok) {
    let mensagem = `Erro inesperado (HTTP ${response.status}).`;
    try {
      const corpo = await response.json();
      if (corpo?.erro) mensagem = corpo.erro;
    } catch {
      // resposta sem corpo JSON, mantém mensagem genérica
    }
    throw new Error(mensagem);
  }
  return response.json() as Promise<T>;
}

export async function buscarClientes(search: string): Promise<Cliente[]> {
  const url = new URL(`${API_BASE_URL}/api/clientes`);
  if (search) url.searchParams.set("search", search);
  const response = await fetch(url.toString(), { headers: await authHeader() });
  return tratarResposta<Cliente[]>(response);
}

export async function buscarMaquinasDoCliente(clienteId: number): Promise<Maquina[]> {
  const response = await fetch(`${API_BASE_URL}/api/clientes/${clienteId}/maquinas`, {
    headers: await authHeader(),
  });
  return tratarResposta<Maquina[]>(response);
}

export async function calcularReabastecimento(params: CalculoParams): Promise<ResultadoCalculo> {
  const response = await fetch(`${API_BASE_URL}/api/calculo`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(await authHeader()) },
    body: JSON.stringify(params),
  });
  return tratarResposta<ResultadoCalculo>(response);
}
