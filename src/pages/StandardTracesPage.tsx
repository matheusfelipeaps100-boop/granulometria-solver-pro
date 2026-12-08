import { useState, type CSSProperties } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ChevronRight, Plus, Search } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { hasActionPermission } from "@/lib/permissions";
import { useProducts } from "@/hooks/api/useProducts";
import { useProductTraces } from "@/hooks/api/useProductTraces";
import { TIPOS_ANALISE } from "@/lib/analysis-data";
import { loadDrafts } from "@/lib/trace-draft";
import { cn } from "@/lib/utils";
import { alinharAgregados, colunasAgregados } from "@/lib/trace-catalog";

const tipoLabel = (tipo: string) => TIPOS_ANALISE.find((t) => t.value === tipo)?.label ?? tipo;

const fmtQtd = (v: number) => Number(v).toLocaleString("pt-BR", { maximumFractionDigits: 2 });

const StandardTracesPage = () => {
  const { profile } = useAuth();
  const role = profile?.role ?? "LABORATORIO";
  const canCreate = hasActionPermission(role, "material:create");
  const navigate = useNavigate();
  const rascunhos = loadDrafts(profile?.id ?? "");

  const { products, isLoading: loadingProducts, error: productsError } = useProducts();
  const { traces, isLoading: loadingTraces, error: tracesError } = useProductTraces();

  const [search, setSearch] = useState("");
  const [tipo, setTipo] = useState("todos");

  const vigentes = new Map(traces.filter((t) => t.vigente).map((t) => [t.product_id, t]));
  // Produto inativo só aparece se já tiver traço, para o histórico não sumir
  const catalogo = products.filter((p) => p.ativo || vigentes.has(p.id));
  // Calculadas sobre todos os traços, para a busca não mudar as colunas de lugar
  const colunas = colunasAgregados([...vigentes.values()]);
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

  const novoTraco = (productId?: string) => navigate("/standard-traces/novo", { state: { productId } });

  return (
    <div className="mx-auto max-w-6xl space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Catálogo de Traços</h1>
          <p className="text-sm text-muted-foreground">
            O traço vigente de cada produto
            {!loading && !error && semTraco > 0 && ` · ${semTraco} sem traço cadastrado`}
          </p>
        </div>
        {canCreate && (
          <Button className="gap-2" onClick={() => novoTraco()}>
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
                      <span className="block break-words text-sm font-semibold leading-tight text-foreground">{p.nome}</span>
                      {p.dimensoes && <span className="block text-xs text-muted-foreground">{p.dimensoes}</span>}
                    </span>
                  );
                  return (
                    <li key={p.id}>
                      {t ? (
                        <Link
                          to={`/standard-traces/${p.id}`}
                          className="flex w-full items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:outline-none"
                        >
                          <div className="flex min-w-0 flex-1 flex-col gap-2 lg:flex-row lg:items-center lg:gap-4">
                            <div className="flex items-center gap-2 lg:w-52 lg:shrink-0">
                              {nome}
                              {canCreate && rascunhos[p.id] && (
                                <span className="text-xs font-medium text-amber-700">Rascunho</span>
                              )}
                            </div>
                            {/* Ficha do traço: mesmas colunas em todas as linhas; as divisórias são o fundo entre as células */}
                            <dl
                              className="grid min-w-0 flex-1 grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border sm:grid-cols-3 lg:grid-cols-[repeat(var(--colunas),minmax(0,1fr))]"
                              style={{ "--colunas": colunas.length + 2 } as CSSProperties}
                            >
                              {[
                                { nome: "Cimento", valor: `${fmtQtd(t.cimento_kg)} kg`, fundo: "bg-red-50", cor: "text-primary" },
                                ...alinharAgregados(t.itens, colunas).map((item, i) => ({
                                  nome: item?.nome ?? colunas[i].familia,
                                  valor: item ? `${fmtQtd(item.quantidade_kg)} kg` : "—",
                                  fundo: "bg-card",
                                  cor: item ? "text-muted-foreground" : "text-muted-foreground/50",
                                })),
                                {
                                  nome: "Aditivo",
                                  valor: t.aditivo_ml != null ? `${fmtQtd(t.aditivo_ml)} mL` : "—",
                                  fundo: "bg-amber-50",
                                  cor: "text-amber-700",
                                },
                              ].map((m, i) => (
                                <div key={i} className={cn("flex min-w-0 flex-col justify-between px-3 py-1.5", m.fundo)}>
                                  <dt className={cn("truncate text-[10px] font-semibold uppercase tracking-wide", m.cor)} title={m.nome}>
                                    {m.nome}
                                  </dt>
                                  <dd className={cn("text-sm font-semibold tabular-nums", m.valor === "—" ? "text-muted-foreground/50" : "text-foreground")}>
                                    {m.valor}
                                  </dd>
                                </div>
                              ))}
                            </dl>
                          </div>
                          <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                        </Link>
                      ) : (
                        <div className="flex min-h-14 items-center gap-4 px-4 py-2">
                          {nome}
                          {canCreate && rascunhos[p.id] ? (
                            <span className="text-xs font-medium text-amber-700">Rascunho</span>
                          ) : (
                            <span className="hidden text-sm text-muted-foreground sm:inline">Sem traço</span>
                          )}
                          {canCreate && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="-mr-2 h-8 w-8 shrink-0"
                              aria-label={`Cadastrar traço de ${p.nome} ${p.dimensoes ?? ""}`}
                              title="Cadastrar traço"
                              onClick={() => novoTraco(p.id)}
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
    </div>
  );
};

export default StandardTracesPage;
