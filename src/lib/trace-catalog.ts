import type { AnalysisFormData } from "@/lib/analysis-data";

export interface TraceItem {
  material_id: string | null;
  nome: string;
  quantidade_kg: number;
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
}

const round = (v: number, casas = 3) => Number(v.toFixed(casas));
const positivo = (v: number | null | undefined, casas = 3) => (v && v > 0 ? round(v, casas) : null);

/** Converte a análise nos valores do formulário do catálogo. */
export function analysisToTrace(data: AnalysisFormData, acoNome?: string): TraceValues {
  const cimento = data.consumo_alvo_m3 || 0; // kg por batelada, apesar do nome
  return {
    volume_batelada_litros: positivo((data.volume_m3 || 0) * 1000),
    cimento_kg: round(cimento),
    agua_litros: positivo(cimento * (data.relacao_ac || 0)),
    aditivo_ml: positivo(data.aditivos_ml, 2),
    aco_kg: positivo(data.aco_quantidade_kg),
    aco_descricao: data.aco_descricao || acoNome || null,
    itens: (data.materiais_selecionados ?? []).map((m) => ({
      material_id: m.material_id || null,
      nome: m.nome,
      quantidade_kg: round(m.proporcao_kg ?? 0),
    })),
    observacoes: data.codigo ? `Origem: análise ${data.codigo}` : null,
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
