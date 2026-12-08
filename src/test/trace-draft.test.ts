import { describe, it, expect, beforeEach } from "vitest";
import { findDraft, loadDrafts, removeDraft, saveDraft, type TraceDraft } from "@/lib/trace-draft";

const draft = (produtoId: string, salvoEm: number) => ({ produtoId, salvoEm }) as TraceDraft;

describe("rascunho de traço", () => {
  beforeEach(() => localStorage.clear());

  it("guarda um por produto e por usuário", () => {
    saveDraft("u1", draft("p1", 1));
    saveDraft("u1", draft("p2", 2));
    expect(findDraft("u1", "p1")?.salvoEm).toBe(1);
    expect(findDraft("u2", "p1")).toBeNull();
  });

  it("sem produto retoma o mais recente, exceto quando a tela veio preenchida", () => {
    saveDraft("u1", draft("p1", 5));
    saveDraft("u1", draft("p2", 2));
    expect(findDraft("u1")?.produtoId).toBe("p1");
    expect(findDraft("u1", "", true)).toBeNull();
  });

  it("move o rascunho quando o produto é trocado e apaga ao remover", () => {
    saveDraft("u1", draft("", 1));
    saveDraft("u1", draft("p1", 2), "");
    expect(Object.keys(loadDrafts("u1"))).toEqual(["p1"]);
    removeDraft("u1", "p1");
    expect(findDraft("u1")).toBeNull();
  });

  it("ignora conteúdo corrompido", () => {
    localStorage.setItem("trace-drafts:u1", "{quebrado");
    expect(loadDrafts("u1")).toEqual({});
  });
});
