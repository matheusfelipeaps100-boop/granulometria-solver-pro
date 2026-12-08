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

/** Data local de hoje em YYYY-MM-DD. */
export const hoje = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

/** Novo traço para outro produto, com a mesma receita e granulometria. */
export function copyTrace(
  trace: TraceValues & { origem_analysis_id?: string | null },
  productId: string,
  data: string,
  observacoes: string,
) {
  // Campos listados um a um: id, versão e produto de origem não podem ir junto
  return {
    product_id: productId,
    data_vigencia: data,
    volume_batelada_litros: trace.volume_batelada_litros,
    cimento_kg: trace.cimento_kg,
    agua_litros: trace.agua_litros,
    aditivo_ml: trace.aditivo_ml,
    aco_kg: trace.aco_kg,
    aco_descricao: trace.aco_descricao,
    itens: trace.itens,
    dna_selecionado: trace.dna_selecionado,
    limites_curva: trace.limites_curva,
    origem_analysis_id: trace.origem_analysis_id ?? null,
    observacoes,
  };
}

// "Areia Barranco" e "Areia Natural" dividem a coluna "Areia"
const familia = (nome: string) => nome.trim().split(/\s+/)[0].toLocaleLowerCase("pt-BR");

const porFamilia = (itens: TraceItem[]) => {
  const grupos = new Map<string, TraceItem[]>();
  for (const item of [...itens].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR", { numeric: true }))) {
    grupos.set(familia(item.nome), [...(grupos.get(familia(item.nome)) ?? []), item]);
  }
  return grupos;
};

/** Colunas de agregados comuns a todos os traços, para a lista ficar alinhada. */
export function colunasAgregados(traces: Array<{ itens: TraceItem[] }>) {
  const quantas = new Map<string, number>();
  for (const t of traces) {
    for (const [nome, itens] of porFamilia(t.itens)) quantas.set(nome, Math.max(quantas.get(nome) ?? 0, itens.length));
  }
  return [...quantas.keys()]
    .sort((a, b) => a.localeCompare(b, "pt-BR"))
    .flatMap((nome) => Array.from({ length: quantas.get(nome)! }, (_, posicao) => ({ familia: nome, posicao })));
}

/** Os agregados de um traço distribuídos nas colunas; null onde ele não usa. */
export function alinharAgregados(itens: TraceItem[], colunas: ReturnType<typeof colunasAgregados>) {
  const grupos = porFamilia(itens);
  return colunas.map((c) => grupos.get(c.familia)?.[c.posicao] ?? null);
}
