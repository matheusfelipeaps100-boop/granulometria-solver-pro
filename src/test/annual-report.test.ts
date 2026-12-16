import { describe, it, expect } from "vitest";
import { resistenciaAnual, totaisPorMes, type AnnualSchedule } from "@/lib/annual-report";

const ensaio = (data: string, media: number, status = "conforme", idade = 7): AnnualSchedule => ({
  idade_dias: idade,
  data_executada: data,
  batch: { analyses: { produto: "Laje", tipo: "laje" } },
  tests: [{ tipo_amostra: "laje", media_mpa: media, meta_mpa: 20, status }],
});

describe("totaisPorMes", () => {
  it("conta por mês e calcula a conformidade só do ano pedido", () => {
    const meses = totaisPorMes(2026, ["2026-03-10", "2025-03-10"], [
      ensaio("2026-03-01", 22),
      ensaio("2026-03-02", 15, "nao_conforme"),
      ensaio("2025-03-02", 15, "nao_conforme"),
    ]);
    expect(meses[2]).toMatchObject({ analises: 1, ensaios: 2, conformes: 1, naoConformes: 1, conformidade: 50 });
    expect(meses[0].conformidade).toBeNull();
  });
});

describe("resistenciaAnual", () => {
  it("compara o primeiro e o último mês com ensaio", () => {
    const [linha] = resistenciaAnual(2026, [ensaio("2026-02-01", 20), ensaio("2026-05-01", 22), ensaio("2026-05-09", 24)]);
    expect(linha).toMatchObject({ primeiroMes: 2, ultimoMes: 5, variacao: 15, tendencia: "melhorou", ensaios: 3 });
    expect(linha.meses[4]).toBe(23);
  });

  it("separa as idades e não compara com um mês só", () => {
    const linhas = resistenciaAnual(2026, [ensaio("2026-02-01", 20), ensaio("2026-03-01", 30, "conforme", 28)]);
    expect(linhas.map((l) => l.idadeDias)).toEqual([7, 28]);
    expect(linhas[0].tendencia).toBeNull();
  });

  it("trata variação pequena como estável", () => {
    const [linha] = resistenciaAnual(2026, [ensaio("2026-02-01", 20), ensaio("2026-03-01", 20.4)]);
    expect(linha.tendencia).toBe("estavel");
  });
});
