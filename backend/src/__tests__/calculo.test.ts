import { describe, expect, it } from "vitest";
import { calcular, VinculoRow } from "../services/calculo";

describe("calcular", () => {
  it("reproduz o critério de aceite do spec: 114 doses x 7g, margem 2%, pacote 800g -> 2 pacotes", () => {
    const vinculos: VinculoRow[] = [
      {
        codigo: "CAFE LONGO # D100281002",
        insumo_id: "cafe-premium",
        produto: "Café Premium",
        marca: "3 Corações",
        unidade: "g",
        gramatura_pacote: 800,
        valor_pacote: null,
        gramas_por_dose: 7,
      },
    ];
    const vendas = new Map([["CAFE LONGO # D100281002", 114]]);

    const { resultados, naoReconhecidos } = calcular(vendas, vinculos, 2);

    expect(naoReconhecidos).toHaveLength(0);
    expect(resultados).toHaveLength(1);
    expect(resultados[0].gramasTotais).toBe(798);
    expect(resultados[0].gramasComMargem).toBeCloseTo(813.96, 5);
    expect(resultados[0].pacotesNecessarios).toBe(2);
  });

  it("agrega múltiplos códigos no mesmo insumo antes de aplicar margem e arredondamento", () => {
    const vinculos: VinculoRow[] = [
      {
        codigo: "CAFE LONGO # D1",
        insumo_id: "cafe-premium",
        produto: "Café Premium",
        marca: "3 Corações",
        unidade: "g",
        gramatura_pacote: 800,
        valor_pacote: null,
        gramas_por_dose: 7,
      },
      {
        codigo: "CAFE CURTO # D2",
        insumo_id: "cafe-premium",
        produto: "Café Premium",
        marca: "3 Corações",
        unidade: "g",
        gramatura_pacote: 800,
        valor_pacote: null,
        gramas_por_dose: 5,
      },
    ];
    const vendas = new Map([
      ["CAFE LONGO # D1", 50],
      ["CAFE CURTO # D2", 40],
    ]);

    const { resultados } = calcular(vendas, vinculos, 0);

    // 50*7 + 40*5 = 350 + 200 = 550g -> ceil(550/800) = 1 pacote
    expect(resultados).toHaveLength(1);
    expect(resultados[0].gramasTotais).toBe(550);
    expect(resultados[0].pacotesNecessarios).toBe(1);
    expect(resultados[0].detalhePorCodigo).toHaveLength(2);
  });

  it("um código pode consumir múltiplos insumos ao mesmo tempo", () => {
    const vinculos: VinculoRow[] = [
      {
        codigo: "BEBIDA MISTA",
        insumo_id: "cafe",
        produto: "Café",
        marca: "Marca X",
        unidade: "g",
        gramatura_pacote: 500,
        valor_pacote: null,
        gramas_por_dose: 7,
      },
      {
        codigo: "BEBIDA MISTA",
        insumo_id: "leite",
        produto: "Leite em pó",
        marca: "Marca Y",
        unidade: "g",
        gramatura_pacote: 1000,
        valor_pacote: null,
        gramas_por_dose: 15,
      },
    ];
    const vendas = new Map([["BEBIDA MISTA", 10]]);

    const { resultados } = calcular(vendas, vinculos, 0);

    expect(resultados).toHaveLength(2);
    const cafe = resultados.find((r) => r.insumoId === "cafe")!;
    const leite = resultados.find((r) => r.insumoId === "leite")!;
    expect(cafe.gramasTotais).toBe(70);
    expect(leite.gramasTotais).toBe(150);
  });

  it("código catalogado de propósito sem insumo (ex: água quente) é ignorado, não vai para naoReconhecidos", () => {
    const vendas = new Map([["AGUA QUENTE # D173002301", 300]]);
    const codigosCatalogados = new Set(["AGUA QUENTE # D173002301"]);

    const { resultados, naoReconhecidos } = calcular(vendas, [], 0, codigosCatalogados);

    expect(resultados).toHaveLength(0);
    expect(naoReconhecidos).toHaveLength(0);
  });

  it("código vendido sem vínculo cadastrado vai para naoReconhecidos e não gera resultado", () => {
    const vendas = new Map([["CODIGO SEM VINCULO", 5]]);

    const { resultados, naoReconhecidos } = calcular(vendas, [], 0);

    expect(resultados).toHaveLength(0);
    expect(naoReconhecidos).toEqual([{ codigo: "CODIGO SEM VINCULO", dosesVendidas: 5 }]);
  });

  it("rejeita margem negativa", () => {
    expect(() => calcular(new Map(), [], -1)).toThrow();
  });

  it("rejeita margem não numérica", () => {
    expect(() => calcular(new Map(), [], Number.NaN)).toThrow();
  });

  it("sempre arredonda pacotes para cima, mesmo com sobra mínima", () => {
    const vinculos: VinculoRow[] = [
      {
        codigo: "X",
        insumo_id: "i1",
        produto: "P",
        marca: "M",
        unidade: "g",
        gramatura_pacote: 800,
        valor_pacote: null,
        gramas_por_dose: 1,
      },
    ];
    const vendas = new Map([["X", 801]]); // 801g > 800g -> precisa de 2 pacotes

    const { resultados } = calcular(vendas, vinculos, 0);
    expect(resultados[0].pacotesNecessarios).toBe(2);
  });

  it("insumo com gramatura_pacote pendente (null) retorna pacotesNecessarios null, sem quebrar o cálculo", () => {
    const vinculos: VinculoRow[] = [
      {
        codigo: "COPO AGUA QUENTE # D173000001",
        insumo_id: "copo",
        produto: "Copo descartável 160ml",
        marca: null,
        unidade: "unidade",
        gramatura_pacote: null,
        valor_pacote: null,
        gramas_por_dose: 1,
      },
    ];
    const vendas = new Map([["COPO AGUA QUENTE # D173000001", 300]]);

    const { resultados } = calcular(vendas, vinculos, 5);

    expect(resultados).toHaveLength(1);
    expect(resultados[0].gramasTotais).toBe(300);
    expect(resultados[0].gramasComMargem).toBeCloseTo(315, 5);
    expect(resultados[0].pacotesNecessarios).toBeNull();
    expect(resultados[0].unidade).toBe("unidade");
  });

  it("calcula custoTotal do insumo (pacotes x valor_pacote) e soma no custoTotalGeral", () => {
    const vinculos: VinculoRow[] = [
      {
        codigo: "CAFE LONGO # D100281002",
        insumo_id: "cafe-premium",
        produto: "Café Premium",
        marca: "3 Corações",
        unidade: "g",
        gramatura_pacote: 800,
        valor_pacote: 25.5,
        gramas_por_dose: 7,
      },
    ];
    const vendas = new Map([["CAFE LONGO # D100281002", 114]]);

    const { resultados, custoTotalGeral, insumosSemPreco } = calcular(vendas, vinculos, 2);

    // 2 pacotes (do critério de aceite) x R$25,50 = R$51,00
    expect(resultados[0].valorPacote).toBe(25.5);
    expect(resultados[0].custoTotal).toBeCloseTo(51, 5);
    expect(custoTotalGeral).toBeCloseTo(51, 5);
    expect(insumosSemPreco).toBe(0);
  });

  it("insumo sem valor_pacote cadastrado não entra na projeção de custo, mas não quebra o cálculo", () => {
    const vinculos: VinculoRow[] = [
      {
        codigo: "CAFE LONGO # D1",
        insumo_id: "com-preco",
        produto: "Com preço",
        marca: null,
        unidade: "g",
        gramatura_pacote: 800,
        valor_pacote: 10,
        gramas_por_dose: 800, // 1 dose = 1 pacote exato
      },
      {
        codigo: "CAFE CURTO # D2",
        insumo_id: "sem-preco",
        produto: "Sem preço",
        marca: null,
        unidade: "g",
        gramatura_pacote: 500,
        valor_pacote: null,
        gramas_por_dose: 500,
      },
    ];
    const vendas = new Map([
      ["CAFE LONGO # D1", 1],
      ["CAFE CURTO # D2", 1],
    ]);

    const { resultados, custoTotalGeral, insumosSemPreco } = calcular(vendas, vinculos, 0);

    const comPreco = resultados.find((r) => r.insumoId === "com-preco")!;
    const semPreco = resultados.find((r) => r.insumoId === "sem-preco")!;
    expect(comPreco.custoTotal).toBeCloseTo(10, 5);
    expect(semPreco.custoTotal).toBeNull();
    expect(custoTotalGeral).toBeCloseTo(10, 5); // só soma quem tem preço
    expect(insumosSemPreco).toBe(1);
  });
});
