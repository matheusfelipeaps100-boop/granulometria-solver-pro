import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ArrowLeft, Copy, Plus, RotateCcw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { StepGranulometry } from "@/components/analysis/StepGranulometry";
import { CopyTraceDialog } from "@/components/traces/CopyTraceDialog";
import { useAuth } from "@/hooks/useAuth";
import { hasActionPermission } from "@/lib/permissions";
import { useProducts } from "@/hooks/api/useProducts";
import { useProductTraces, type ProductTrace } from "@/hooks/api/useProductTraces";
import { TIPOS_ANALISE } from "@/lib/analysis-data";
import { fmtReceita } from "@/lib/receita-laje";
import { loadDrafts } from "@/lib/trace-draft";
import { fmtData, relacaoAguaCimento, temGranulometria, traceToFormData } from "@/lib/trace-catalog";
import { cn } from "@/lib/utils";

export default function TraceProductPage() {
  const { productId } = useParams();
  const navigate = useNavigate();
  const { profile } = useAuth();
  const role = profile?.role ?? "LABORATORIO";
  const canCreate = hasActionPermission(role, "material:create");
  const canDelete = hasActionPermission(role, "material:delete");

  const { products, isLoading: loadingProducts } = useProducts();
  const { traces, isLoading: loadingTraces, error, deleteTrace, isDeleting } = useProductTraces();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [copiando, setCopiando] = useState(false);

  const product = products.find((p) => p.id === productId);
  const versoes = traces.filter((t) => t.product_id === productId);
  const atual = versoes.find((t) => t.vigente);
  const trace = versoes.find((t) => t.id === selectedId) ?? atual;

  const temRascunho = !!loadDrafts(profile?.id ?? "")[productId ?? ""];

  useEffect(() => setSelectedId(null), [productId]);

  const granulometria = useMemo(
    () => (trace && product ? traceToFormData(trace, product.tipo_produto) : null),
    [trace, product],
  );

  const novaVersao = (base?: ProductTrace) =>
    navigate("/standard-traces/novo", {
      // Observações são da versão, não passam para a próxima
      state: { productId, initial: base ? { ...base, observacoes: null } : undefined },
    });

  const handleDelete = async () => {
    if (!trace) return;
    try {
      await deleteTrace(trace.id);
      setSelectedId(null);
      toast.success(`Versão ${trace.versao} excluída`);
    } catch (err) {
      console.error(err);
      toast.error("Erro ao excluir a versão");
    }
  };

  const voltar = (
    <Button variant="outline" size="sm" onClick={() => navigate("/standard-traces")}>
      <ArrowLeft className="h-4 w-4 mr-1" /> Voltar
    </Button>
  );

  if (loadingProducts || loadingTraces) {
    return <p className="py-8 text-center text-sm text-muted-foreground">Carregando traço...</p>;
  }
  if (error || !product) {
    return (
      <div className="space-y-4">
        {voltar}
        <p className="text-sm text-destructive">
          {error ? "Não foi possível carregar o traço. Recarregue a página." : "Produto não encontrado."}
        </p>
      </div>
    );
  }

  const cimento = Number(trace?.cimento_kg ?? 0);
  const totalAgregados = trace?.itens.reduce((s, i) => s + Number(i.quantidade_kg), 0) ?? 0;
  const ac = trace ? relacaoAguaCimento(trace) : null;
  const complementos = trace
    ? [
        { nome: "Água", valor: trace.agua_litros, unidade: "L" },
        { nome: "Aditivo", valor: trace.aditivo_ml, unidade: "mL" },
        {
          nome: trace.aco_descricao ? `Aço — ${trace.aco_descricao}` : "Aço",
          valor: trace.aco_kg,
          unidade: "kg",
        },
      ].filter((c) => c.valor != null)
    : [];

  return (
    <div className="space-y-4 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {voltar}
          <div>
            <h1 className="text-2xl font-bold text-foreground">
              {product.nome} <span className="font-normal text-muted-foreground">{product.dimensoes}</span>
            </h1>
            <p className="text-sm text-muted-foreground">
              {TIPOS_ANALISE.find((t) => t.value === product.tipo_produto)?.label ?? product.tipo_produto}
            </p>
          </div>
        </div>
        {canCreate && (
          <Button className="gap-2" onClick={() => novaVersao(atual)}>
            <Plus className="h-4 w-4" />
            {temRascunho ? "Continuar rascunho" : atual ? "Alterar traço" : "Cadastrar traço"}
          </Button>
        )}
      </div>

      {!trace ? (
        <p className="py-8 text-center text-sm text-muted-foreground">Sem traço cadastrado.</p>
      ) : (
        <>
          <Card className="shadow-sm">
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0 pb-3">
              <div className="flex items-center gap-2">
                <CardTitle className="text-base">{trace.vigente ? "Traço atual" : "Traço já utilizado"}</CardTitle>
                <Badge variant="outline">v{trace.versao}</Badge>
                <span className="text-sm text-muted-foreground">desde {fmtData(trace.data_vigencia)}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {canCreate && (
                  <Button variant="outline" size="sm" className="gap-1" onClick={() => setCopiando(true)}>
                    <Copy className="h-4 w-4" />
                    Copiar para outros produtos
                  </Button>
                )}
                {canCreate && !trace.vigente && (
                  <Button variant="outline" size="sm" className="gap-1" onClick={() => novaVersao(trace)}>
                    <RotateCcw className="h-4 w-4" />
                    Usar novamente
                  </Button>
                )}
                {canDelete && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="gap-1 text-destructive hover:bg-destructive/10 hover:text-destructive"
                    onClick={() => setConfirmDelete(true)}
                    disabled={isDeleting}
                  >
                    <Trash2 className="h-4 w-4" />
                    Excluir
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="overflow-x-auto rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Material</TableHead>
                      <TableHead className="text-right">Por batelada</TableHead>
                      <TableHead className="text-right">Traço</TableHead>
                      <TableHead className="text-right">% agregados</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    <TableRow>
                      <TableCell className="font-medium">Cimento</TableCell>
                      <TableCell className="text-right tabular-nums">{fmtReceita(cimento)} kg</TableCell>
                      <TableCell className="text-right font-semibold tabular-nums">1</TableCell>
                      <TableCell />
                    </TableRow>
                    {trace.itens.map((item, i) => (
                      <TableRow key={i}>
                        <TableCell className="font-medium">{item.nome}</TableCell>
                        <TableCell className="text-right tabular-nums">
                          {fmtReceita(Number(item.quantidade_kg))} kg
                        </TableCell>
                        <TableCell className="text-right font-semibold tabular-nums">
                          {cimento > 0 ? fmtReceita(Number(item.quantidade_kg) / cimento) : "—"}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {totalAgregados > 0
                            ? `${fmtReceita((Number(item.quantidade_kg) / totalAgregados) * 100, 1)}%`
                            : "—"}
                        </TableCell>
                      </TableRow>
                    ))}
                    {complementos.map((c) => (
                      <TableRow key={c.nome} className="text-muted-foreground">
                        <TableCell>{c.nome}</TableCell>
                        <TableCell className="text-right tabular-nums">
                          {fmtReceita(Number(c.valor))} {c.unidade}
                        </TableCell>
                        <TableCell />
                        <TableCell />
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <p className="text-sm text-muted-foreground">
                Batelada: {trace.volume_batelada_litros ? `${fmtReceita(Number(trace.volume_batelada_litros), 0)} L` : "—"}
                {" · "}Relação a/c: {ac != null ? fmtReceita(ac) : "—"}
              </p>
              {trace.observacoes && <p className="whitespace-pre-wrap text-sm">{trace.observacoes}</p>}
            </CardContent>
          </Card>

          {granulometria && temGranulometria(trace.itens) ? (
            <StepGranulometry key={trace.id} data={granulometria} onChange={() => {}} readOnly />
          ) : (
            <Card className="border-dashed shadow-none">
              <CardContent className="flex flex-col items-center gap-3 py-8 text-center">
                <p className="text-sm text-muted-foreground">Este traço está sem granulometria.</p>
                {canCreate && trace.vigente && (
                  <Button variant="outline" size="sm" onClick={() => novaVersao(trace)}>
                    Completar granulometria
                  </Button>
                )}
              </CardContent>
            </Card>
          )}

          {versoes.length > 1 && (
            <Card className="shadow-sm">
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Traços deste produto</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="divide-y overflow-hidden rounded-md border">
                  {versoes.map((v) => (
                    <li key={v.id}>
                      <button
                        type="button"
                        aria-pressed={v.id === trace.id}
                        onClick={() => {
                          setSelectedId(v.id);
                          window.scrollTo({ top: 0, behavior: "smooth" });
                        }}
                        className={cn(
                          "flex min-h-12 w-full items-center gap-3 px-4 py-2 text-left text-sm hover:bg-muted/50",
                          v.id === trace.id && "bg-primary/5",
                        )}
                      >
                        <span className="font-medium">v{v.versao}</span>
                        <span className="flex-1 text-muted-foreground">desde {fmtData(v.data_vigencia)}</span>
                        {v.vigente && <Badge variant="outline">atual</Badge>}
                      </button>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
        </>
      )}

      {trace && (
        <CopyTraceDialog
          open={copiando}
          onOpenChange={setCopiando}
          source={product}
          trace={trace}
          products={products}
        />
      )}

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir a versão {trace?.versao}?</AlertDialogTitle>
            <AlertDialogDescription>
              Essa ação não pode ser desfeita.
              {trace?.vigente && versoes.length > 1 && " A versão anterior volta a ser a atual."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete}>Excluir</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
