import { useState } from "react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Plus, Search } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { hasActionPermission } from "@/lib/permissions";
import { useProducts } from "@/hooks/api/useProducts";
import { useProductTraces, type ProductTrace } from "@/hooks/api/useProductTraces";
import { TIPOS_ANALISE } from "@/lib/analysis-data";
import { fmtReceita } from "@/lib/receita-laje";
import { relacaoAguaCimento } from "@/lib/trace-catalog";
import { TraceFormModal } from "@/components/traces/TraceFormModal";
import { TraceDetailModal, fmtData } from "@/components/traces/TraceDetailModal";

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
    <div className="space-y-6 animate-fade-in">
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

      <Card className="shadow-sm">
        <CardHeader className="pb-3">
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
        </CardHeader>
        <CardContent>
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
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Produto</TableHead>
                    <TableHead>Tipo</TableHead>
                    <TableHead className="text-right">Cimento</TableHead>
                    <TableHead className="text-right">a/c</TableHead>
                    <TableHead>Vigente desde</TableHead>
                    <TableHead className="text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtrados.map((p) => {
                    const t = vigentes.get(p.id);
                    const ac = t ? relacaoAguaCimento(t) : null;
                    return (
                      <TableRow key={p.id} className="hover:bg-muted/50">
                        <TableCell className="font-medium">
                          {p.nome}
                          {p.dimensoes && (
                            <span className="block text-xs font-normal text-muted-foreground">{p.dimensoes}</span>
                          )}
                        </TableCell>
                        <TableCell>{tipoLabel(p.tipo_produto)}</TableCell>
                        {t ? (
                          <>
                            <TableCell className="text-right font-mono">{fmtReceita(Number(t.cimento_kg))} kg</TableCell>
                            <TableCell className="text-right font-mono">{ac != null ? fmtReceita(ac) : "—"}</TableCell>
                            <TableCell className="whitespace-nowrap">
                              {fmtData(t.data_vigencia)} <Badge variant="outline">v{t.versao}</Badge>
                            </TableCell>
                          </>
                        ) : (
                          <TableCell colSpan={3} className="text-muted-foreground">
                            Sem traço cadastrado
                          </TableCell>
                        )}
                        <TableCell className="text-right">
                          {t ? (
                            <Button variant="outline" size="sm" onClick={() => setDetailId(p.id)}>
                              Ver traço
                            </Button>
                          ) : (
                            canCreate && (
                              <Button variant="ghost" size="sm" onClick={() => openForm(p.id)}>
                                Cadastrar
                              </Button>
                            )
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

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
