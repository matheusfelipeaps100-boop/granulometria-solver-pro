import { useState } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ChevronRight, Plus, Search } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { hasActionPermission } from "@/lib/permissions";
import { useProducts } from "@/hooks/api/useProducts";
import { useProductTraces, type ProductTrace } from "@/hooks/api/useProductTraces";
import { TIPOS_ANALISE } from "@/lib/analysis-data";
import { fmtReceita } from "@/lib/receita-laje";
import { proporcaoTraco } from "@/lib/trace-catalog";
import { TraceFormModal } from "@/components/traces/TraceFormModal";
import { TraceDetailModal } from "@/components/traces/TraceDetailModal";

const tipoLabel = (tipo: string) => TIPOS_ANALISE.find((t) => t.value === tipo)?.label ?? tipo;

const StandardTracesPage = () => {
  const { profile } = useAuth();
  const role = profile?.role ?? "LABORATORIO";
  const canCreate = hasActionPermission(role, "material:create");
  const canDelete = hasActionPermission(role, "material:delete");

  const { products, isLoading: loadingProducts, error: productsError } = useProducts();
  const { traces, isLoading: loadingTraces, error: tracesError } = useProductTraces();

  const [search, setSearch] = useState("");
  const [tipo, setTipo] = useState("todos");
  const [detailId, setDetailId] = useState<string | null>(null);
  const [form, setForm] = useState<{ open: boolean; productId?: string; base?: ProductTrace | null }>({
    open: false,
  });

  const vigentes = new Map(traces.filter((t) => t.vigente).map((t) => [t.product_id, t]));
  // Produto inativo só aparece se já tiver traço, para o histórico não sumir
  const catalogo = products.filter((p) => p.ativo || vigentes.has(p.id));
  const termo = search.trim().toLowerCase();
  const filtrados = catalogo.filter(
    (p) =>
      (tipo === "todos" || p.tipo_produto === tipo) &&
      `${p.nome} ${p.dimensoes ?? ""}`.toLowerCase().includes(termo),
  );
  // Agrupa por tipo; dentro do grupo, por nome e medida
  const grupos = [...new Set([...TIPOS_ANALISE.map((t) => t.value as string), ...filtrados.map((p) => p.tipo_produto)])]
    .map((t) => ({
      tipo: t,
      produtos: filtrados
        .filter((p) => p.tipo_produto === t)
        .sort((a, b) =>
          `${a.nome} ${a.dimensoes ?? ""}`.localeCompare(`${b.nome} ${b.dimensoes ?? ""}`, "pt-BR", { numeric: true }),
        ),
    }))
    .filter((g) => g.produtos.length > 0);
  const semTraco = catalogo.filter((p) => !vigentes.has(p.id)).length;
  const loading = loadingProducts || loadingTraces;
  const error = productsError || tracesError;

  const openForm = (productId?: string, base?: ProductTrace | null) =>
    setForm({
      open: true,
      productId,
      // Observações são da versão, não passam para a próxima
      base: base ? { ...base, observacoes: null } : null,
    });

  return (
    <div className="mx-auto max-w-4xl space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Catálogo de Traços</h1>
          <p className="text-sm text-muted-foreground">
            O traço vigente de cada produto
            {!loading && !error && semTraco > 0 && ` · ${semTraco} sem traço cadastrado`}
          </p>
        </div>
        {canCreate && (
          <Button className="gap-2" onClick={() => openForm()}>
            <Plus className="h-4 w-4" />
            Novo traço
          </Button>
        )}
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative w-full max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar produto..."
            className="pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Select value={tipo} onValueChange={setTipo}>
          <SelectTrigger className="w-52" aria-label="Filtrar por tipo">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todos os tipos</SelectItem>
            {TIPOS_ANALISE.map((t) => (
              <SelectItem key={t.value} value={t.value}>
                {t.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {loading ? (
        <p className="py-8 text-center text-sm text-muted-foreground">Carregando catálogo...</p>
      ) : error ? (
        <p className="py-8 text-center text-sm text-destructive">
          Não foi possível carregar o catálogo. Recarregue a página.
        </p>
      ) : filtrados.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">
          {catalogo.length === 0
            ? "Nenhum produto cadastrado. Cadastre em Configurações > Produtos."
            : "Nenhum produto encontrado."}
        </p>
      ) : (
        <div className="space-y-6">
          {grupos.map((grupo) => (
            <section key={grupo.tipo} className="space-y-2">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {tipoLabel(grupo.tipo)}
              </h2>
              <ul className="divide-y overflow-hidden rounded-lg border bg-card">
                {grupo.produtos.map((p) => {
                  const t = vigentes.get(p.id);
                  const nome = (
                    <span className="min-w-0 flex-1">
                      <span className="font-medium text-foreground">{p.nome}</span>
                      {p.dimensoes && <span className="ml-2 text-sm text-muted-foreground">{p.dimensoes}</span>}
                    </span>
                  );
                  return (
                    <li key={p.id}>
                      {t ? (
                        <button
                          type="button"
                          onClick={() => setDetailId(p.id)}
                          className="flex min-h-14 w-full flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2 text-left transition-colors hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:outline-none"
                        >
                          {nome}
                          <span className="text-sm font-medium tabular-nums text-foreground">
                            {["1", ...proporcaoTraco(t).map((v) => fmtReceita(v, 1))].join(" : ")}
                          </span>
                          <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                        </button>
                      ) : (
                        <div className="flex min-h-14 items-center gap-4 px-4 py-2">
                          {nome}
                          <span className="hidden text-sm text-muted-foreground sm:inline">Sem traço</span>
                          {canCreate && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="-mr-2 h-8 w-8 shrink-0"
                              aria-label={`Cadastrar traço de ${p.nome} ${p.dimensoes ?? ""}`}
                              title="Cadastrar traço"
                              onClick={() => openForm(p.id)}
                            >
                              <Plus className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}

      <TraceDetailModal
        product={products.find((p) => p.id === detailId) ?? null}
        onClose={() => setDetailId(null)}
        canCreate={canCreate}
        canDelete={canDelete}
        onNewVersion={openForm}
      />
      <TraceFormModal
        open={form.open}
        onOpenChange={(open) => setForm((f) => ({ ...f, open }))}
        productId={form.productId}
        initial={form.base}
      />
    </div>
  );
};

export default StandardTracesPage;
