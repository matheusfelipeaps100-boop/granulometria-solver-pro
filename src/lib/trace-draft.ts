import type { AnalysisFormData } from "@/lib/analysis-data";

/** Formulário de traço ainda não salvo, guardado só neste navegador. */
export interface TraceDraft {
  produtoId: string; // "" quando o produto ainda não foi escolhido
  data: string;
  campos: {
    volume: string;
    cimento: string;
    agua: string;
    aditivo: string;
    acoKg: string;
    acoDescricao: string;
    observacoes: string;
  };
  gran: AnalysisFormData;
  origemId: string | null;
  salvoEm: number;
}

const chave = (userId: string) => `trace-drafts:${userId}`;

/** Rascunhos do usuário, um por produto. */
export function loadDrafts(userId: string): Record<string, TraceDraft> {
  try {
    return JSON.parse(localStorage.getItem(chave(userId)) ?? "{}") ?? {};
  } catch {
    return {};
  }
}

function gravar(userId: string, drafts: Record<string, TraceDraft>) {
  try {
    localStorage.setItem(chave(userId), JSON.stringify(drafts));
  } catch {
    // armazenamento cheio ou bloqueado: segue sem rascunho
  }
}

/** `anterior` é a chave usada antes de o produto ser trocado no formulário. */
export function saveDraft(userId: string, draft: TraceDraft, anterior?: string | null) {
  const drafts = loadDrafts(userId);
  if (anterior != null && anterior !== draft.produtoId) delete drafts[anterior];
  drafts[draft.produtoId] = draft;
  gravar(userId, drafts);
}

export function removeDraft(userId: string, produtoId: string) {
  const drafts = loadDrafts(userId);
  delete drafts[produtoId];
  gravar(userId, drafts);
}

/**
 * Rascunho a retomar ao abrir o formulário. Sem produto, volta o mais recente,
 * a não ser que a tela tenha vindo preenchida (aí só vale o rascunho sem produto).
 */
export function findDraft(userId: string, produtoId?: string, preenchido = false): TraceDraft | null {
  const drafts = loadDrafts(userId);
  if (produtoId) return drafts[produtoId] ?? null;
  if (preenchido) return drafts[""] ?? null;
  return Object.values(drafts).sort((a, b) => b.salvoEm - a.salvoEm)[0] ?? null;
}
