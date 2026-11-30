import { describe, it, expect } from "vitest";
import { analysisToTrace, findProductId, proporcaoTraco, relacaoAguaCimento } from "@/lib/trace-catalog";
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
    expect(t.itens).toEqual([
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

describe("proporcaoTraco", () => {
  it("divide cada agregado pelo cimento", () => {
    expect(proporcaoTraco({ cimento_kg: 100, itens: [{ quantidade_kg: 320 }, { quantidade_kg: 210 }] })).toEqual([3.2, 2.1]);
  });

  it("não calcula sem cimento", () => {
    expect(proporcaoTraco({ cimento_kg: 0, itens: [{ quantidade_kg: 320 }] })).toEqual([]);
  });
});
