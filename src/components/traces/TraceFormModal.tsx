import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useProducts } from "@/hooks/api/useProducts";
import { useMaterials } from "@/hooks/api/useMaterials";
import { useProductTraces } from "@/hooks/api/useProductTraces";
import { parseNumReceita } from "@/lib/receita-laje";
import type { TraceValues } from "@/lib/trace-catalog";

interface TraceFormModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  productId?: string;
  /** Valores iniciais (traço vigente ou receita de uma análise). */
  initial?: TraceValues | null;
  origemAnalysisId?: string | null;
  onSaved?: () => void;
}

interface ItemRow {
  key: number;
  material_id: string;
  nome: string;
  quantidade: string;
}

let nextKey = 0;
const emptyRow = (): ItemRow => ({ key: nextKey++, material_id: "", nome: "", quantidade: "" });
const toText = (v: number | null | undefined) => (v == null ? "" : String(v).replace(".", ","));
const hoje = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

export function TraceFormModal({
  open,
  onOpenChange,
  productId,
  initial,
  origemAnalysisId,
  onSaved,
}: TraceFormModalProps) {
  const { products } = useProducts();
  const { materials } = useMaterials();
  const { traces, createTrace, isCreating } = useProductTraces();

  const [produto, setProduto] = useState("");
  const [data, setData] = useState(hoje);
  const [volume, setVolume] = useState("");
  const [cimento, setCimento] = useState("");
  const [agua, setAgua] = useState("");
  const [aditivo, setAditivo] = useState("");
  const [acoKg, setAcoKg] = useState("");
  const [acoDescricao, setAcoDescricao] = useState("");
  const [observacoes, setObservacoes] = useState("");
  const [rows, setRows] = useState<ItemRow[]>([]);

  // Preenche só ao abrir, para um refetch não apagar o que está sendo digitado
  useEffect(() => {
    if (!open) return;
    setProduto(productId ?? "");
    setData(hoje());
    setVolume(toText(initial?.volume_batelada_litros));
    setCimento(toText(initial?.cimento_kg));
    setAgua(toText(initial?.agua_litros));
    setAditivo(toText(initial?.aditivo_ml));
    setAcoKg(toText(initial?.aco_kg));
    setAcoDescricao(initial?.aco_descricao ?? "");
    setObservacoes(initial?.observacoes ?? "");
    setRows(
      initial?.itens.length
        ? initial.itens.map((i) => ({
            key: nextKey++,
            material_id: i.material_id ?? "",
            nome: i.nome,
            quantidade: toText(i.quantidade_kg),
          }))
        : [emptyRow()],
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const produtoSelecionado = products.find((p) => p.id === produto);
  const vigente = traces.find((t) => t.product_id === produto && t.vigente);

  const updateRow = (key: number, patch: Partial<ItemRow>) =>
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  const handleSave = async () => {
    if (!produto) return toast.error("Selecione o produto");
    if (!data) return toast.error("Informe a data");

    const cimentoKg = parseNumReceita(cimento);
    if (cimentoKg == null || cimentoKg <= 0) return toast.error("Informe o cimento em kg");

    const preenchidas = rows.filter((r) => r.material_id || r.nome || r.quantidade.trim());
    if (preenchidas.some((r) => !r.nome || !((parseNumReceita(r.quantidade) ?? 0) > 0))) {
      return toast.error("Cada agregado precisa de material e quantidade");
    }

    try {
      await createTrace({
        product_id: produto,
        data_vigencia: data,
        volume_batelada_litros: parseNumReceita(volume),
        cimento_kg: cimentoKg,
        agua_litros: parseNumReceita(agua),
        aditivo_ml: parseNumReceita(aditivo),
        aco_kg: parseNumReceita(acoKg),
        aco_descricao: acoDescricao.trim() || null,
        observacoes: observacoes.trim() || null,
        itens: preenchidas.map((r) => ({
          material_id: r.material_id || null,
          nome: r.nome,
          quantidade_kg: parseNumReceita(r.quantidade)!,
        })),
        origem_analysis_id: origemAnalysisId ?? null,
      });
      toast.success("Traço salvo no catálogo");
      onOpenChange(false);
      onSaved?.();
    } catch (err) {
      console.error(err);
      toast.error("Erro ao salvar o traço");
    }
  };

  const numberField = (id: string, label: string, value: string, set: (v: string) => void) => (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} inputMode="decimal" value={value} onChange={(e) => set(e.target.value)} />
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{vigente ? "Nova versão do traço" : "Cadastrar traço"}</DialogTitle>
          <DialogDescription>
            {vigente
              ? `A versão ${vigente.versao}, vigente hoje, vai para o histórico.`
              : "Quantidades por batelada."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="grid gap-3 sm:grid-cols-[1fr_170px]">
            <div className="space-y-1.5">
              <Label>Produto *</Label>
              <Select value={produto} onValueChange={setProduto}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione o produto" />
                </SelectTrigger>
                <SelectContent>
                  {products
                    .filter((p) => p.ativo || p.id === produto)
                    .map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.nome}
                        {p.dimensoes ? ` — ${p.dimensoes}` : ""}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="traco-data">Vigente desde *</Label>
              <Input id="traco-data" type="date" value={data} onChange={(e) => setData(e.target.value)} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {numberField("traco-volume", "Batelada (L)", volume, setVolume)}
            {numberField("traco-cimento", "Cimento (kg) *", cimento, setCimento)}
            {numberField("traco-agua", "Água (L)", agua, setAgua)}
            {numberField("traco-aditivo", "Aditivo (mL)", aditivo, setAditivo)}
          </div>

          <div className="space-y-2">
            <Label>Agregados</Label>
            {rows.map((row) => (
              <div key={row.key} className="flex items-center gap-2">
                <div className="min-w-0 flex-1">
                  <Select
                    value={row.material_id}
                    onValueChange={(id) =>
                      updateRow(row.key, {
                        material_id: id,
                        nome: materials.find((m) => m.id === id)?.nome ?? row.nome,
                      })
                    }
                  >
                    <SelectTrigger aria-label="Material">
                      <SelectValue placeholder={row.nome || "Material"} />
                    </SelectTrigger>
                    <SelectContent>
                      {materials
                        .filter(
                          (m) =>
                            m.id === row.material_id ||
                            (m.ativo && !["cimento", "aditivo", "aco"].includes(m.tipo)),
                        )
                        .map((m) => (
                          <SelectItem key={m.id} value={m.id}>
                            {m.nome}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </div>
                <Input
                  className="w-28"
                  inputMode="decimal"
                  placeholder="kg"
                  aria-label="Quantidade em kg"
                  value={row.quantidade}
                  onChange={(e) => updateRow(row.key, { quantidade: e.target.value })}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Remover agregado"
                  onClick={() => setRows((rs) => rs.filter((r) => r.key !== row.key))}
                >
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="gap-1"
              onClick={() => setRows((rs) => [...rs, emptyRow()])}
            >
              <Plus className="h-4 w-4" />
              Adicionar agregado
            </Button>
          </div>

          {(produtoSelecionado?.tipo_produto === "laje" || acoKg || acoDescricao) && (
            <div className="grid gap-3 sm:grid-cols-[140px_1fr]">
              {numberField("traco-aco", "Aço (kg)", acoKg, setAcoKg)}
              <div className="space-y-1.5">
                <Label htmlFor="traco-aco-desc">Descrição do aço</Label>
                <Input id="traco-aco-desc" value={acoDescricao} onChange={(e) => setAcoDescricao(e.target.value)} />
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="traco-obs">Observações</Label>
            <Textarea id="traco-obs" rows={3} value={observacoes} onChange={(e) => setObservacoes(e.target.value)} />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isCreating}>
            Cancelar
          </Button>
          <Button onClick={handleSave} disabled={isCreating}>
            {isCreating ? "Salvando..." : "Salvar traço"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
