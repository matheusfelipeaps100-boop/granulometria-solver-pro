import { createEmptyAnalysis, PENEIRAS_PADRAO, type AnalysisFormData, type AnalysisMaterial } from "@/lib/analysis-data";
import type { SieveData } from "@/lib/granulometry-engine";

export interface TraceItem {
  material_id: string | null;
  nome: string;
  quantidade_kg: number;
  densidade?: number;
  gradations?: SieveData[];
}

/** Receita de um traço, por batelada. */
export interface TraceValues {
  volume_batelada_litros: number | null;
  cimento_kg: number;
  agua_litros: number | null;
  aditivo_ml: number | null;
  aco_kg: number | null;
  aco_descricao: string | null;
  itens: TraceItem[];
  observacoes: string | null;
  dna_selecionado: string | null;
  limites_curva: AnalysisFormData["limites_curva"] | null;
}

const round = (v: number, casas = 3) => Number(v.toFixed(casas));
const positivo = (v: number | null | undefined, casas = 3) => (v && v > 0 ? round(v, casas) : null);

export const materialsToItems = (materiais: AnalysisMaterial[]): TraceItem[] =>
  materiais.map((m) => ({
    material_id: m.material_id || null,
    nome: m.nome,
    quantidade_kg: round(m.proporcao_kg ?? 0),
    densidade: m.densidade,
    gradations: m.gradations,
  }));

export const temGranulometria = (itens: TraceItem[]) =>
  itens.some((i) => i.gradations?.some((g) => Number(g.massa_retida) > 0));

// Todas as peneiras padrão, na ordem, mantendo alguma extra que tenha sido gravada
function completarPeneiras(gradations: SieveData[] = []): SieveData[] {
  const porId = new Map<number, SieveData>(
    PENEIRAS_PADRAO.map((p) => [p.sieve_id, { sieve_id: p.sieve_id, abertura_mm: p.abertura_mm, massa_retida: 0 }]),
  );
  for (const g of gradations) porId.set(g.sieve_id, { ...g, massa_retida: Number(g.massa_retida) || 0 });
  return [...porId.values()].sort((a, b) => a.sieve_id - b.sieve_id);
}

/** Monta os dados que a tela de granulometria espera a partir de um traço. */
export function traceToFormData(
  trace: Pick<TraceValues, "itens" | "dna_selecionado" | "limites_curva"> | null | undefined,
  tipo: string,
): AnalysisFormData {
  const itens = trace?.itens ?? [];
  const total = itens.reduce((s, i) => s + Number(i.quantidade_kg), 0);
  return {
    ...createEmptyAnalysis(),
    tipo_analise: tipo as AnalysisFormData["tipo_analise"],
    dna_selecionado: trace?.dna_selecionado ?? "",
    limites_curva: trace?.limites_curva ?? [],
    materiais_selecionados: itens.map((i) => ({
      material_id: i.material_id ?? i.nome,
      nome: i.nome,
      proporcao_kg: Number(i.quantidade_kg),
      proporcao_pct: total > 0 ? Number(i.quantidade_kg) / total : 0,
      densidade: i.densidade,
      gradations: completarPeneiras(i.gradations),
    })),
  };
}

export const fmtData = (iso: string) => iso.split("-").reverse().join("/");

/** Converte a análise nos valores do traço. */
export function analysisToTrace(data: AnalysisFormData, acoNome?: string): TraceValues {
  const cimento = data.consumo_alvo_m3 || 0; // kg por batelada, apesar do nome
  return {
    volume_batelada_litros: positivo((data.volume_m3 || 0) * 1000),
    cimento_kg: round(cimento),
    agua_litros: positivo(cimento * (data.relacao_ac || 0)),
    aditivo_ml: positivo(data.aditivos_ml, 2),
    aco_kg: positivo(data.aco_quantidade_kg),
    aco_descricao: data.aco_descricao || acoNome || null,
    itens: materialsToItems(data.materiais_selecionados ?? []),
    observacoes: data.codigo ? `Origem: análise ${data.codigo}` : null,
    dna_selecionado: data.dna_selecionado || null,
    limites_curva: data.limites_curva?.length ? data.limites_curva : null,
  };
}

/**
 * A análise grava o produto como texto ("nome — dimensões"); o id só existe
 * enquanto o rascunho está aberto.
 */
export function findProductId(
  products: Array<{ id: string; nome: string; dimensoes: string | null }>,
  data: Pick<AnalysisFormData, "produto_id" | "produto_nome">,
): string {
  const porId = products.find((p) => p.id === data.produto_id);
  if (porId) return porId.id;
  const porNome = products.filter(
    (p) => `${p.nome}${p.dimensoes ? ` — ${p.dimensoes}` : ""}` === data.produto_nome,
  );
  return porNome.length === 1 ? porNome[0].id : "";
}

export const relacaoAguaCimento = (t: { agua_litros: number | null; cimento_kg: number }) =>
  t.agua_litros && t.cimento_kg > 0 ? t.agua_litros / t.cimento_kg : null;

/** Traço em massa relativo ao cimento (1 : x : y), um valor por agregado. */
export const proporcaoTraco = (t: { cimento_kg: number; itens: Array<{ quantidade_kg: number }> }) => {
  const cimento = Number(t.cimento_kg); // decimais podem vir do banco como texto
  return cimento > 0 ? t.itens.map((i) => Number(i.quantidade_kg) / cimento) : [];
};
