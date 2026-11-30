import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FlaskConical, Plus } from "lucide-react";
import type { Product } from "@/hooks/api/useProducts";
import type { ProductTrace } from "@/hooks/api/useProductTraces";
import { fmtReceita } from "@/lib/receita-laje";
import { proporcaoTraco, relacaoAguaCimento } from "@/lib/trace-catalog";
import { cn } from "@/lib/utils";
import { fmtData } from "./TraceDetailModal";

// Cimento é sempre a primeira cor; os agregados seguem na ordem cadastrada
const CORES = ["bg-slate-500", "bg-amber-500", "bg-sky-500", "bg-emerald-500", "bg-violet-500", "bg-rose-500"];

const fmtQtd = (v: number) => Number(v).toLocaleString("pt-BR", { maximumFractionDigits: 2 });

interface TraceCardProps {
  product: Product;
  tipoLabel: string;
  trace?: ProductTrace;
  canCreate: boolean;
  onView: () => void;
  onCreate: () => void;
}

export function TraceCard({ product, tipoLabel, trace, canCreate, onView, onCreate }: TraceCardProps) {
  const componentes = trace
    ? [
        { nome: "Cimento", kg: Number(trace.cimento_kg) },
        ...trace.itens.map((i) => ({ nome: i.nome, kg: Number(i.quantidade_kg) })),
      ]
    : [];
  const totalKg = componentes.reduce((s, c) => s + c.kg, 0);
  const ac = trace ? relacaoAguaCimento(trace) : null;

  return (
    <Card
      className={cn(
        "flex flex-col gap-4 p-5",
        trace ? "shadow-sm transition-shadow hover:shadow-md" : "border-dashed bg-muted/20 shadow-none",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-semibold leading-tight text-foreground break-words">{product.nome}</h2>
          {product.dimensoes && <p className="mt-0.5 text-xs text-muted-foreground">{product.dimensoes}</p>}
          <Badge variant="secondary" className="mt-2 font-medium">
            {tipoLabel}
          </Badge>
        </div>
        {trace && (
          <Badge variant="outline" className="shrink-0 border-primary/30 bg-primary/5 text-primary">
            v{trace.versao}
          </Badge>
        )}
      </div>

      {trace ? (
        <>
          <div className="space-y-2 rounded-lg bg-muted/40 p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Traço em massa</p>
            <p className="text-2xl font-bold tabular-nums text-foreground break-words">
              {["1", ...proporcaoTraco(trace).map((p) => fmtReceita(p, 1))].join(" : ")}
            </p>
            <div className="flex h-2.5 gap-0.5 overflow-hidden rounded-full" aria-hidden="true">
              {componentes.map((c, i) => (
                <span key={i} className={CORES[i % CORES.length]} style={{ width: `${(c.kg / totalKg) * 100}%` }} />
              ))}
            </div>
          </div>

          <ul className="space-y-1.5 text-sm">
            {componentes.map((c, i) => (
              <li key={i} className="flex items-center gap-2">
                <span className={cn("h-2.5 w-2.5 shrink-0 rounded-full", CORES[i % CORES.length])} />
                <span className="min-w-0 flex-1 truncate" title={c.nome}>
                  {c.nome}
                </span>
                <span className="font-medium tabular-nums">{fmtQtd(c.kg)} kg</span>
              </li>
            ))}
          </ul>

          {(trace.agua_litros != null || trace.aditivo_ml != null || trace.aco_kg != null) && (
            <dl className="flex flex-wrap gap-x-5 gap-y-1 border-t pt-3 text-sm">
              {trace.agua_litros != null && (
                <div className="flex gap-1.5">
                  <dt className="text-muted-foreground">Água</dt>
                  <dd className="font-medium">
                    {fmtQtd(trace.agua_litros)} L{ac != null && ` (a/c ${fmtReceita(ac)})`}
                  </dd>
                </div>
              )}
              {trace.aditivo_ml != null && (
                <div className="flex gap-1.5">
                  <dt className="text-muted-foreground">Aditivo</dt>
                  <dd className="font-medium">{fmtQtd(trace.aditivo_ml)} mL</dd>
                </div>
              )}
              {trace.aco_kg != null && (
                <div className="flex gap-1.5">
                  <dt className="text-muted-foreground">Aço</dt>
                  <dd className="font-medium">{fmtQtd(trace.aco_kg)} kg</dd>
                </div>
              )}
            </dl>
          )}

          <div className="mt-auto flex items-center justify-between gap-2 pt-1">
            <p className="text-xs text-muted-foreground">Desde {fmtData(trace.data_vigencia)}</p>
            <Button variant="outline" size="sm" onClick={onView}>
              Ver traço
            </Button>
          </div>
        </>
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 py-6 text-center">
          <FlaskConical className="h-8 w-8 text-muted-foreground/50" />
          <p className="text-sm text-muted-foreground">Sem traço cadastrado</p>
          {canCreate && (
            <Button variant="outline" size="sm" className="gap-1" onClick={onCreate}>
              <Plus className="h-4 w-4" />
              Cadastrar
            </Button>
          )}
        </div>
      )}
    </Card>
  );
}
