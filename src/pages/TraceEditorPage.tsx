import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowLeft, Save } from "lucide-react";
import { toast } from "sonner";
import { StepGranulometry } from "@/components/analysis/StepGranulometry";
import { useAuth } from "@/hooks/useAuth";
import { useProducts } from "@/hooks/api/useProducts";
import { useMaterials } from "@/hooks/api/useMaterials";
import { useAnalyses, useAnalysis } from "@/hooks/api/useAnalyses";
import { useProductTraces } from "@/hooks/api/useProductTraces";
import type { AnalysisFormData } from "@/lib/analysis-data";
import { parseNumReceita } from "@/lib/receita-laje";
import {
  analysisToTrace,
  findProductId,
  hoje,
  materialsToItems,
  traceToFormData,
  type TraceValues,
} from "@/lib/trace-catalog";
import { findDraft, removeDraft, saveDraft } from "@/lib/trace-draft";

/** Estado recebido da navegação: produto e valores para pré-preencher. */
export interface TraceEditorState {
  productId?: string;
  initial?: TraceValues;
  origemAnalysisId?: string | null;
}

const toText = (v: number | null | undefined) => (v == null ? "" : String(Number(v)).replace(".", ","));

const camposDe = (t?: TraceValues) => ({
  volume: toText(t?.volume_batelada_litros),
  cimento: toText(t?.cimento_kg || null),
  agua: toText(t?.agua_litros),
  aditivo: toText(t?.aditivo_ml),
  acoKg: toText(t?.aco_kg),
  acoDescricao: t?.aco_descricao ?? "",
  observacoes: t?.observacoes ?? "",
});

export default function TraceEditorPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const state = (location.state ?? {}) as TraceEditorState;

  const { products } = useProducts();
  const { materials } = useMaterials();
  const { analyses } = useAnalyses();
  const { traces, createTrace, isCreating } = useProductTraces();

  const { profile } = useAuth();
  const userId = profile?.id ?? "";

  const [rascunho] = useState(() => findDraft(userId, state.productId, !!state.initial));
  const [produtoId, setProdutoId] = useState(rascunho?.produtoId ?? state.productId ?? "");
  const [data, setData] = useState(() => rascunho?.data ?? hoje());
  const [campos, setCampos] = useState(() => rascunho?.campos ?? camposDe(state.initial));
  const [gran, setGran] = useState<AnalysisFormData>(() => rascunho?.gran ?? traceToFormData(state.initial, ""));
  const [origemId, setOrigemId] = useState(rascunho?.origemId ?? state.origemAnalysisId ?? null);
  const [restaurado, setRestaurado] = useState(!!rascunho);
  const chaveRascunho = useRef<string | null>(rascunho?.produtoId ?? null);
  // Só vira rascunho o que difere da tela como foi aberta
  const [original] = useState(() =>
    JSON.stringify([camposDe(state.initial), traceToFormData(state.initial, "").materiais_selecionados]),
  );
  const [importCode, setImportCode] = useState<string | null>(null);
  // Remonta a tabela de peneiras após uma importação (ela guarda texto digitado)
  const [tabelaKey, setTabelaKey] = useState(0);

  // Produtos com traço, para reaproveitar a receita
  const comTraco = traces
    .filter((t) => t.vigente && t.product_id !== produtoId)
    .flatMap((t) => {
      const p = products.find((x) => x.id === t.product_id);
      return p ? [{ trace: t, produto: p }] : [];
    });

  const { data: importada, isError: erroImportacao } = useAnalysis(importCode);

  const produto = products.find((p) => p.id === produtoId);
  const tipo = (produto?.tipo_produto ?? "") as AnalysisFormData["tipo_analise"];
  const vigente = traces.find((t) => t.product_id === produtoId && t.vigente);

  useEffect(() => {
    if (JSON.stringify([campos, gran.materiais_selecionados]) === original) return;
    saveDraft(userId, { produtoId, data, campos, gran, origemId, salvoEm: Date.now() }, chaveRascunho.current);
    chaveRascunho.current = produtoId;
  }, [userId, produtoId, data, campos, gran, origemId, original]);

  const recomecar = (apagar: boolean) => {
    if (apagar && chaveRascunho.current != null) removeDraft(userId, chaveRascunho.current);
    chaveRascunho.current = null;
    setProdutoId(state.productId ?? "");
    setData(hoje());
    setCampos(camposDe(state.initial));
    setGran(traceToFormData(state.initial, ""));
    setOrigemId(state.origemAnalysisId ?? null);
    setRestaurado(false);
    setTabelaKey((k) => k + 1);
  };

  const setCampo = (campo: keyof typeof campos, valor: string) => setCampos((c) => ({ ...c, [campo]: valor }));

  const handleProduto = (id: string) => {
    const novoTipo = products.find((p) => p.id === id)?.tipo_produto;
    // Outro tipo de produto usa outra faixa de referência
    if (tipo && novoTipo !== tipo) setGran((g) => ({ ...g, dna_selecionado: "", limites_curva: [] }));
    setProdutoId(id);
  };

  useEffect(() => {
    if (!importCode || !importada || importada.codigo !== importCode) return;
    const fd = importada.formData;
    const dosagem = (importada as any).analysis_dosage;
    const temDosagem = Array.isArray(dosagem) ? dosagem.length > 0 : !!dosagem;
    // Sem dosagem, o carregamento traz valores padrão; não gravar como se fossem da análise
    const origem = temDosagem
      ? fd
      : { ...fd, consumo_alvo_m3: 0, relacao_ac: 0, volume_m3: 0, aditivos_ml: 0 };
    const traco = analysisToTrace(origem, materials.find((m) => m.id === fd.aco_material_id)?.nome);

    setCampos(camposDe(traco));
    setGran(traceToFormData(traco, ""));
    setOrigemId(fd.id ?? null);
    setProdutoId((atual) => atual || findProductId(products, fd));
    setTabelaKey((k) => k + 1);
    setImportCode(null);
    toast.success(`Análise ${importada.codigo} importada. Confira e salve.`);
  }, [importCode, importada, materials, products]);

  useEffect(() => {
    if (!erroImportacao) return;
    toast.error("Erro ao carregar a análise");
    setImportCode(null);
  }, [erroImportacao]);

  const copiarDe = (id: string) => {
    const origem = comTraco.find((c) => c.produto.id === id);
    if (!origem) return;
    const traco = { ...origem.trace, observacoes: null };
    const novo = traceToFormData(traco, "");
    // Outro tipo de produto usa outra faixa de referência
    if (tipo && origem.produto.tipo_produto !== tipo) Object.assign(novo, { dna_selecionado: "", limites_curva: [] });

    setCampos(camposDe(traco));
    setGran(novo);
    setOrigemId(origem.trace.origem_analysis_id);
    setTabelaKey((k) => k + 1);
    toast.success("Traço copiado. Confira e salve.");
  };

  const handleSave = async () => {
    if (!produtoId) return toast.error("Selecione o produto");
    if (!data) return toast.error("Informe a data");
    const cimento = parseNumReceita(campos.cimento);
    if (cimento == null || cimento <= 0) return toast.error("Informe o cimento em kg");
    const itens = materialsToItems(gran.materiais_selecionados);
    if (itens.length === 0) return toast.error("Adicione os materiais na granulometria");
    if (itens.some((i) => !(i.quantidade_kg > 0))) return toast.error("Informe os quilos de cada material");

    try {
      await createTrace({
        product_id: produtoId,
        data_vigencia: data,
        volume_batelada_litros: parseNumReceita(campos.volume),
        cimento_kg: cimento,
        agua_litros: parseNumReceita(campos.agua),
        aditivo_ml: parseNumReceita(campos.aditivo),
        aco_kg: parseNumReceita(campos.acoKg),
        aco_descricao: campos.acoDescricao.trim() || null,
        observacoes: campos.observacoes.trim() || null,
        itens,
        dna_selecionado: gran.dna_selecionado || null,
        limites_curva: gran.limites_curva?.length ? gran.limites_curva : null,
        origem_analysis_id: origemId,
      });
      if (chaveRascunho.current != null) removeDraft(userId, chaveRascunho.current);
      toast.success("Traço salvo no catálogo");
      navigate(`/standard-traces/${produtoId}`, { replace: true });
    } catch (err) {
      console.error(err);
      toast.error("Erro ao salvar o traço");
    }
  };

  const numberField = (campo: keyof typeof campos, label: string) => (
    <div className="space-y-1.5">
      <Label htmlFor={`traco-${campo}`}>{label}</Label>
      <Input
        id={`traco-${campo}`}
        inputMode="decimal"
        value={campos[campo]}
        onChange={(e) => setCampo(campo, e.target.value)}
      />
    </div>
  );

  return (
    <div className="space-y-4 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" onClick={() => navigate(-1)}>
            <ArrowLeft className="h-4 w-4 mr-1" /> Voltar
          </Button>
          <div>
            <h1 className="text-2xl font-bold text-foreground">{vigente ? "Nova versão do traço" : "Novo traço"}</h1>
            <p className="text-sm text-muted-foreground">
              {vigente
                ? `A versão ${vigente.versao}, atual hoje, vai para o histórico.`
                : "Escolha o produto, monte a granulometria e salve."}
            </p>
          </div>
        </div>
        <Button className="gap-2" onClick={handleSave} disabled={isCreating}>
          <Save className="h-4 w-4" />
          {isCreating ? "Salvando..." : "Salvar traço"}
        </Button>
      </div>

      {restaurado && (
        <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-sm text-amber-900">
          <span>Rascunho não salvo restaurado. Continue de onde parou.</span>
          <div className="flex gap-2">
            {!state.productId && !state.initial && (
              <Button variant="outline" size="sm" onClick={() => recomecar(false)}>
                Novo em branco
              </Button>
            )}
            <Button variant="ghost" size="sm" onClick={() => recomecar(true)}>
              Descartar rascunho
            </Button>
          </div>
        </div>
      )}

      <Card className="shadow-sm">
        <CardContent className="grid gap-3 pt-6 md:grid-cols-2 xl:grid-cols-[1fr_170px_1fr_1fr]">
          <div className="space-y-1.5">
            <Label>Produto *</Label>
            <Select value={produtoId} onValueChange={handleProduto}>
              <SelectTrigger>
                <SelectValue placeholder="Selecione o produto" />
              </SelectTrigger>
              <SelectContent>
                {products
                  .filter((p) => p.ativo || p.id === produtoId)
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
            <Label htmlFor="traco-data">Em uso desde *</Label>
            <Input id="traco-data" type="date" value={data} onChange={(e) => setData(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Copiar de outro produto</Label>
            <Select value="" onValueChange={copiarDe}>
              <SelectTrigger>
                <SelectValue placeholder="Escolha um produto com traço" />
              </SelectTrigger>
              <SelectContent>
                {comTraco.map(({ produto: p }) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.nome}
                    {p.dimensoes ? ` — ${p.dimensoes}` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Importar de uma análise</Label>
            <Select value={importCode ?? ""} onValueChange={setImportCode}>
              <SelectTrigger>
                <SelectValue placeholder={importCode ? "Carregando..." : "Escolha uma análise já feita"} />
              </SelectTrigger>
              <SelectContent>
                {analyses.map((a) => (
                  <SelectItem key={a.id} value={a.codigo}>
                    {a.codigo} · {a.nome}
                    {a.produto ? ` · ${a.produto}` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <StepGranulometry
        key={tabelaKey}
        data={{ ...gran, tipo_analise: tipo }}
        onChange={(updates) => setGran((g) => ({ ...g, ...updates }))}
      />

      <Card className="shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Cimento, água e aditivo (por batelada)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {numberField("cimento", "Cimento (kg) *")}
            {numberField("agua", "Água (L)")}
            {numberField("aditivo", "Aditivo (mL)")}
            {numberField("volume", "Batelada (L)")}
          </div>
          {(tipo === "laje" || campos.acoKg || campos.acoDescricao) && (
            <div className="grid gap-3 sm:grid-cols-[160px_1fr]">
              {numberField("acoKg", "Aço (kg)")}
              <div className="space-y-1.5">
                <Label htmlFor="traco-aco-desc">Descrição do aço</Label>
                <Input
                  id="traco-aco-desc"
                  value={campos.acoDescricao}
                  onChange={(e) => setCampo("acoDescricao", e.target.value)}
                />
              </div>
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="traco-obs">Observações</Label>
            <Textarea
              id="traco-obs"
              rows={3}
              value={campos.observacoes}
              onChange={(e) => setCampo("observacoes", e.target.value)}
            />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
