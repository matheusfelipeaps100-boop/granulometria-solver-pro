import { describe, it, expect } from "vitest";
import { alinharAgregados, analysisToTrace, colunasAgregados, copyTrace, findProductId, relacaoAguaCimento, temGranulometria, traceToFormData } from "@/lib/trace-catalog";
import type { AnalysisFormData } from "@/lib/analysis-data";

const analise = {
  codigo: "ANL-2026-001",
  consumo_alvo_m3: 137,
  relacao_ac: 0.4,
  volume_m3: 0.55,
  aditivos_ml: 0,
  materiais_selecionados: [
    { material_id: "m1", nome: "Areia média", proporcao_kg: 520 },
    { material_id: "m2", nome: "Pó de pedra", proporcao_kg: 310.5 },
  ],
} as unknown as AnalysisFormData;

describe("analysisToTrace", () => {
  it("usa o cimento por batelada e deriva água e volume", () => {
    const t = analysisToTrace(analise);
    expect(t.cimento_kg).toBe(137);
    expect(t.agua_litros).toBe(54.8);
    expect(t.volume_batelada_litros).toBe(550);
    expect(t.aditivo_ml).toBeNull();
    expect(t.itens).toMatchObject([
      { material_id: "m1", nome: "Areia média", quantidade_kg: 520 },
      { material_id: "m2", nome: "Pó de pedra", quantidade_kg: 310.5 },
    ]);
    expect(t.observacoes).toBe("Origem: análise ANL-2026-001");
    expect(relacaoAguaCimento(t)).toBeCloseTo(0.4);
  });

  it("leva o aço da laje, usando o nome do material quando não há descrição", () => {
    const t = analysisToTrace({ ...analise, aco_quantidade_kg: 42 }, "CP 190 RB");
    expect(t.aco_kg).toBe(42);
    expect(t.aco_descricao).toBe("CP 190 RB");
  });
});

describe("findProductId", () => {
  const products = [
    { id: "p1", nome: "Bloco", dimensoes: "14x19x39" },
    { id: "p2", nome: "Paver", dimensoes: null },
  ];

  it("encontra por id ou pelo texto gravado na análise", () => {
    expect(findProductId(products, { produto_id: "p2", produto_nome: "" })).toBe("p2");
    expect(findProductId(products, { produto_id: "", produto_nome: "Bloco — 14x19x39" })).toBe("p1");
    expect(findProductId(products, { produto_id: "", produto_nome: "Paver" })).toBe("p2");
  });

  it("não escolhe quando não há correspondência única", () => {
    expect(findProductId(products, { produto_id: "", produto_nome: "Outro" })).toBe("");
    const repetidos = [...products, { id: "p3", nome: "Paver", dimensoes: null }];
    expect(findProductId(repetidos, { produto_id: "", produto_nome: "Paver" })).toBe("");
  });
});

describe("granulometria do traço", () => {
  const comPeneiras = {
    ...analise,
    dna_selecionado: "dna1",
    materiais_selecionados: [
      { material_id: "m1", nome: "Areia", proporcao_kg: 300, densidade: 2.6, gradations: [{ sieve_id: 5, abertura_mm: 2.4, massa_retida: 120 }] },
      { material_id: "m2", nome: "Pó", proporcao_kg: 100, gradations: [] },
    ],
  } as unknown as AnalysisFormData;

  it("leva peneiras e DNA da análise e devolve para a tela de granulometria", () => {
    const traco = analysisToTrace(comPeneiras);
    expect(temGranulometria(traco.itens)).toBe(true);
    const fd = traceToFormData(traco, "paver");
    expect(fd.tipo_analise).toBe("paver");
    expect(fd.dna_selecionado).toBe("dna1");
    expect(fd.materiais_selecionados.map((m) => [m.proporcao_kg, m.proporcao_pct])).toEqual([[300, 0.75], [100, 0.25]]);
    const areia = fd.materiais_selecionados[0];
    expect(areia.densidade).toBe(2.6);
    expect(areia.gradations.find((g) => g.sieve_id === 5)?.massa_retida).toBe(120);
  });

  it("preenche peneiras zeradas em traço antigo, sem granulometria", () => {
    const antigo = [{ material_id: null, nome: "Brita", quantidade_kg: 80 }];
    expect(temGranulometria(antigo)).toBe(false);
    const fd = traceToFormData({ itens: antigo, dna_selecionado: null, limites_curva: null }, "paver");
    expect(fd.materiais_selecionados[0].gradations.length).toBeGreaterThan(0);
    expect(fd.materiais_selecionados[0].gradations.every((g) => g.massa_retida === 0)).toBe(true);
  });
});

describe("copyTrace", () => {
  it("leva a receita para outro produto sem os dados da versão de origem", () => {
    const origem = { ...analysisToTrace(analise), id: "t1", versao: 3, vigente: true, product_id: "p1" };
    const copia = copyTrace(origem, "p2", "2026-12-08", "Copiado de Bloco");
    expect(copia).toMatchObject({ product_id: "p2", cimento_kg: 137, itens: origem.itens, observacoes: "Copiado de Bloco" });
    expect(copia).not.toHaveProperty("id");
    expect(copia).not.toHaveProperty("versao");
    expect(copia).not.toHaveProperty("vigente");
  });
});

describe("colunas de agregados", () => {
  const item = (nome: string) => ({ material_id: null, nome, quantidade_kg: 1 });
  const bloco = [item("Pó de Pedra"), item("Areia Barranco"), item("Brita 0")];
  const drenante = [item("Brita 0"), item("Pó de Pedra")];
  const paver = [item("Areia Natural"), item("Brita 0")];
  const colunas = colunasAgregados([{ itens: bloco }, { itens: drenante }, { itens: paver }]);
  const nomes = (itens: typeof bloco) => alinharAgregados(itens, colunas).map((i) => i?.nome ?? null);

  it("mantém cada material na mesma coluna, deixando vazio o que não usa", () => {
    expect(nomes(bloco)).toEqual(["Areia Barranco", "Brita 0", "Pó de Pedra"]);
    expect(nomes(drenante)).toEqual([null, "Brita 0", "Pó de Pedra"]);
    expect(nomes(paver)).toEqual(["Areia Natural", "Brita 0", null]);
  });

  it("abre outra coluna quando um traço usa dois da mesma família", () => {
    const duas = colunasAgregados([{ itens: [item("Brita 1"), item("Brita 0")] }]);
    expect(alinharAgregados([item("Brita 1"), item("Brita 0")], duas).map((i) => i?.nome)).toEqual(["Brita 0", "Brita 1"]);
  });
});
