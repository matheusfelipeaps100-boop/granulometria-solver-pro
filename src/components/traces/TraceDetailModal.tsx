import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { Product } from "@/hooks/api/useProducts";
import { useProductTraces, type ProductTrace } from "@/hooks/api/useProductTraces";
import { fmtReceita } from "@/lib/receita-laje";
import { relacaoAguaCimento } from "@/lib/trace-catalog";
import { cn } from "@/lib/utils";

interface TraceDetailModalProps {
  product: Product | null;
  onClose: () => void;
  canCreate: boolean;
  canDelete: boolean;
  onNewVersion: (productId: string, base: ProductTrace | null) => void;
}

export const fmtData = (iso: string) => iso.split("-").reverse().join("/");

export function TraceDetailModal({ product, onClose, canCreate, canDelete, onNewVersion }: TraceDetailModalProps) {
  const { traces, deleteTrace, isDeleting } = useProductTraces();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const versoes = traces.filter((t) => t.product_id === product?.id);
  const vigente = versoes.find((t) => t.vigente) ?? null;
  const trace = versoes.find((t) => t.id === selectedId) ?? vigente;

  useEffect(() => setSelectedId(null), [product?.id]);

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

  const linhas = trace
    ? [
        { material: "Cimento", valor: trace.cimento_kg, unidade: "kg" },
        ...trace.itens.map((i) => ({ material: i.nome, valor: i.quantidade_kg, unidade: "kg" })),
        { material: "Água", valor: trace.agua_litros, unidade: "L" },
        { material: "Aditivo", valor: trace.aditivo_ml, unidade: "mL" },
        {
          material: trace.aco_descricao ? `Aço — ${trace.aco_descricao}` : "Aço",
          valor: trace.aco_kg,
          unidade: "kg",
        },
      ].filter((l) => l.valor != null)
    : [];
  const ac = trace ? relacaoAguaCimento(trace) : null;

  return (
    <>
      <Dialog open={!!product} onOpenChange={(open) => !open && onClose()}>
        <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{product?.nome}</DialogTitle>
            <DialogDescription>
              {product?.dimensoes || "Traço do produto"}
              {trace && ` · versão ${trace.versao}, desde ${fmtData(trace.data_vigencia)}`}
              {trace && !trace.vigente && " (arquivada)"}
            </DialogDescription>
          </DialogHeader>

          {!trace ? (
            <p className="py-6 text-center text-sm text-muted-foreground">Sem traço cadastrado.</p>
          ) : (
            <div className="space-y-4">
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Material</TableHead>
                      <TableHead className="text-right">Por batelada</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {linhas.map((l, i) => (
                      <TableRow key={i}>
                        <TableCell>{l.material}</TableCell>
                        <TableCell className="text-right font-mono">
                          {fmtReceita(Number(l.valor))} {l.unidade}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              <p className="text-sm text-muted-foreground">
                Batelada: {trace.volume_batelada_litros ? `${fmtReceita(Number(trace.volume_batelada_litros), 0)} L` : "—"}
                {" · "}Relação a/c: {ac != null ? fmtReceita(ac) : "—"}
              </p>
              {trace.observacoes && <p className="text-sm whitespace-pre-wrap">{trace.observacoes}</p>}

              {versoes.length > 1 && (
                <div className="space-y-2">
                  <p className="text-sm font-medium">Histórico</p>
                  <div className="flex flex-wrap gap-2">
                    {versoes.map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setSelectedId(v.id)}
                        aria-pressed={v.id === trace.id}
                        className={cn(
                          "flex items-center gap-2 rounded-md border px-3 py-1.5 text-sm hover:bg-muted/50",
                          v.id === trace.id && "border-primary bg-primary/5",
                        )}
                      >
                        v{v.versao} · {fmtData(v.data_vigencia)}
                        {v.vigente && <Badge variant="outline">vigente</Badge>}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          <DialogFooter className="gap-2">
            {canDelete && trace && (
              <Button
                variant="ghost"
                className="gap-2 text-destructive sm:mr-auto"
                onClick={() => setConfirmDelete(true)}
                disabled={isDeleting}
              >
                <Trash2 className="h-4 w-4" />
                Excluir versão {trace.versao}
              </Button>
            )}
            {canCreate && product && (
              <Button className="gap-2" onClick={() => onNewVersion(product.id, vigente)}>
                <Plus className="h-4 w-4" />
                {vigente ? "Nova versão" : "Cadastrar traço"}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir a versão {trace?.versao}?</AlertDialogTitle>
            <AlertDialogDescription>
              Essa ação não pode ser desfeita.
              {trace?.vigente && versoes.length > 1 && " A versão anterior volta a ser a vigente."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete}>Excluir</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
