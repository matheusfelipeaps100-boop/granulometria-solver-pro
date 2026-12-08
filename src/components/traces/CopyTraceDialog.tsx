import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import type { Product } from "@/hooks/api/useProducts";
import { useProductTraces, type ProductTrace } from "@/hooks/api/useProductTraces";
import { copyTrace, hoje } from "@/lib/trace-catalog";

interface CopyTraceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  source: Product;
  trace: ProductTrace;
  products: Product[];
}

const nomeCompleto = (p: Product) => `${p.nome}${p.dimensoes ? ` — ${p.dimensoes}` : ""}`;

export function CopyTraceDialog({ open, onOpenChange, source, trace, products }: CopyTraceDialogProps) {
  const { traces, createTrace } = useProductTraces();
  const [selecionados, setSelecionados] = useState<string[]>([]);
  const [busca, setBusca] = useState("");
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (!open) return;
    setSelecionados([]);
    setBusca("");
  }, [open]);

  // Só o mesmo tipo: a faixa de referência da granulometria depende dele
  const destinos = products
    .filter((p) => p.ativo && p.id !== source.id && p.tipo_produto === source.tipo_produto)
    .sort((a, b) => nomeCompleto(a).localeCompare(nomeCompleto(b), "pt-BR", { numeric: true }));
  const visiveis = destinos.filter((p) => nomeCompleto(p).toLowerCase().includes(busca.trim().toLowerCase()));
  const comTraco = new Set(traces.filter((t) => t.vigente).map((t) => t.product_id));
  const todosMarcados = visiveis.length > 0 && visiveis.every((p) => selecionados.includes(p.id));

  const alternar = (id: string) =>
    setSelecionados((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const alternarTodos = () => {
    const ids = visiveis.map((p) => p.id);
    setSelecionados((s) => (todosMarcados ? s.filter((id) => !ids.includes(id)) : [...new Set([...s, ...ids])]));
  };

  const handleCopy = async () => {
    setSalvando(true);
    const falhas: string[] = [];
    for (const id of selecionados) {
      try {
        await createTrace(copyTrace(trace, id, hoje(), `Copiado de ${nomeCompleto(source)}`));
      } catch (err) {
        console.error(err);
        falhas.push(id);
      }
    }
    setSalvando(false);

    const copiados = selecionados.length - falhas.length;
    if (copiados > 0) toast.success(`Traço copiado para ${copiados} produto(s)`);
    if (falhas.length === 0) return onOpenChange(false);
    setSelecionados(falhas); // ficam marcados para tentar de novo
    toast.error(`Não foi possível copiar para ${falhas.length} produto(s)`);
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !salvando && onOpenChange(v)}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Copiar traço para outros produtos</DialogTitle>
          <DialogDescription>
            Traço de {nomeCompleto(source)}. Quantidades, aditivo e granulometria vão juntos.
          </DialogDescription>
        </DialogHeader>

        <Input placeholder="Buscar produto ou medida..." value={busca} onChange={(e) => setBusca(e.target.value)} />

        {visiveis.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">Nenhum outro produto deste tipo.</p>
        ) : (
          <div className="rounded-md border">
            <label className="flex cursor-pointer items-center gap-3 border-b bg-muted/40 px-3 py-2 text-sm font-medium">
              <Checkbox checked={todosMarcados} onCheckedChange={alternarTodos} />
              Selecionar todos
            </label>
            <ul className="max-h-[45vh] divide-y overflow-y-auto">
              {visiveis.map((p) => (
                <li key={p.id}>
                  <label className="flex cursor-pointer items-center gap-3 px-3 py-2 text-sm hover:bg-muted/50">
                    <Checkbox checked={selecionados.includes(p.id)} onCheckedChange={() => alternar(p.id)} />
                    <span className="flex-1">{nomeCompleto(p)}</span>
                    {comTraco.has(p.id) && <span className="text-xs text-amber-700">já tem traço</span>}
                  </label>
                </li>
              ))}
            </ul>
          </div>
        )}

        {selecionados.some((id) => comTraco.has(id)) && (
          <p className="text-xs text-amber-700">
            Nos produtos que já têm traço, o atual vai para o histórico e este passa a valer.
          </p>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={salvando}>
            Cancelar
          </Button>
          <Button onClick={handleCopy} disabled={salvando || selecionados.length === 0}>
            {salvando ? "Copiando..." : `Copiar para ${selecionados.length} produto(s)`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
