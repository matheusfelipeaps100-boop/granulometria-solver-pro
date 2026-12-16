import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, XAxis, YAxis } from "recharts";
import { ArrowLeft, FileText, Minus, RefreshCw, TrendingDown, TrendingUp } from "lucide-react";
import { toast } from "sonner";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

import { useAnalyses } from "@/hooks/api/useAnalyses";
import { useOrganization } from "@/hooks/api/useOrganization";
import { useAuth } from "@/hooks/useAuth";
import { useRuptureSchedulesWithTests } from "@/hooks/api/useMonthlyReports";
import { generateElementPDF } from "@/lib/pdf-generator";
import { resistenciaAnual, totaisPorMes, MARGEM_ESTAVEL, type Tendencia } from "@/lib/annual-report";

const MESES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

const TIPOS_AMOSTRA: Record<string, string> = { bloco: "Bloco", paver: "Paver", cp: "CP", laje: "Laje" };

const idade = (dias: number) => (dias <= 3 ? `${dias * 24} h` : `${dias} d`);
const numero = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 1 });

const TENDENCIAS: Record<Tendencia, { titulo: string; cor: string; icone: typeof Minus }> = {
  melhorou: { titulo: "Melhorou", cor: "text-success", icone: TrendingUp },
  estavel: { titulo: "Estável", cor: "text-muted-foreground", icone: Minus },
  piorou: { titulo: "Piorou", cor: "text-destructive", icone: TrendingDown },
};

const AnnualReportPage = () => {
  const navigate = useNavigate();
  const hoje = new Date();
  const [ano, setAno] = useState(hoje.getFullYear());
  const [generatingPdf, setGeneratingPdf] = useState(false);
  const reportRef = useRef<HTMLDivElement>(null);

  const { analyses, isLoading: loadingAnalyses } = useAnalyses();
  const { data: schedules = [], isLoading: loadingSchedules } = useRuptureSchedulesWithTests();
  const { organization } = useOrganization();
  const { profile } = useAuth();

  // A conclusão fica guardada neste computador, para não se perder ao sair da tela
  const chaveConclusao = `levantamento-anual:${profile?.organization_id}:${ano}`;
  const [conclusao, setConclusao] = useState("");
  useEffect(() => {
    setConclusao(localStorage.getItem(chaveConclusao) ?? "");
  }, [chaveConclusao]);

  const meses = useMemo(
    () => totaisPorMes(ano, analyses.map((a) => a.data_analise || a.created_at), schedules),
    [ano, analyses, schedules]
  );
  const linhas = useMemo(() => resistenciaAnual(ano, schedules), [ano, schedules]);

  const mesesComDados = meses.filter((m) => m.analises > 0 || m.ensaios > 0);
  const anoEmAndamento = ano === hoje.getFullYear();
  const mesAtual = hoje.getMonth() + 1;
  const nomeMes = (mes: number) => `${MESES[mes - 1]}${anoEmAndamento && mes === mesAtual ? "*" : ""}`;

  const totalEnsaios = meses.reduce((s, m) => s + m.ensaios, 0);
  const conformes = meses.reduce((s, m) => s + m.conformes, 0);
  const naoConformes = meses.reduce((s, m) => s + m.naoConformes, 0);
  const conformidade = conformes + naoConformes > 0 ? (conformes / (conformes + naoConformes)) * 100 : null;

  const grafico = mesesComDados.map((m) => ({ mes: nomeMes(m.mes), conformidade: m.conformidade }));

  const handleExportPDF = async () => {
    if (!reportRef.current) return;
    setGeneratingPdf(true);
    try {
      const blob = await generateElementPDF(reportRef.current);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `levantamento_anual_${ano}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      toast.success("PDF gerado com sucesso.");
    } catch (err) {
      console.error(err);
      toast.error("Erro ao gerar PDF.");
    } finally {
      setGeneratingPdf(false);
    }
  };

  if (loadingAnalyses || loadingSchedules) {
    return (
      <div className="h-full w-full flex items-center justify-center p-12 text-primary">
        <RefreshCw className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Levantamento Anual de Qualidade</h1>
          <p className="text-sm text-muted-foreground">Evolução mês a mês dos rompimentos</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="ghost" size="sm" className="gap-1.5" onClick={() => navigate("/reports")}>
            <ArrowLeft className="h-4 w-4" />
            Voltar
          </Button>
          <Select value={String(ano)} onValueChange={(v) => setAno(Number(v))}>
            <SelectTrigger className="h-9 w-[90px] text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Array.from({ length: 5 }, (_, i) => hoje.getFullYear() - i).map((y) => (
                <SelectItem key={y} value={String(y)}>{y}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button size="sm" className="gap-1.5" onClick={handleExportPDF} disabled={generatingPdf}>
            {generatingPdf ? <RefreshCw className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
            Gerar PDF
          </Button>
        </div>
      </div>

      <div ref={reportRef} className="space-y-6 bg-background p-1">
        <Card data-pdf-avoid-break>
          <CardContent className="pt-6 flex items-start justify-between flex-wrap gap-2">
            <div>
              <h2 className="text-lg font-bold">{organization?.nome ?? "—"}</h2>
              <p className="text-sm text-muted-foreground">Levantamento Anual de Controle de Qualidade</p>
            </div>
            <div className="text-right text-sm text-muted-foreground">
              <p><strong className="text-foreground">Ano:</strong> {ano}{anoEmAndamento ? " (em andamento)" : ""}</p>
              <p><strong className="text-foreground">Responsável:</strong> {profile?.nome ?? "—"}</p>
              <p><strong className="text-foreground">Emitido em:</strong> {hoje.toLocaleDateString("pt-BR")}</p>
            </div>
          </CardContent>
        </Card>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3" data-pdf-avoid-break>
          {[
            { label: "Análises", valor: String(meses.reduce((s, m) => s + m.analises, 0)) },
            { label: "Ensaios de resistência", valor: String(totalEnsaios) },
            { label: "Ensaios conformes", valor: conformidade == null ? "—" : `${numero(conformidade)}%` },
            { label: "Não conformes", valor: String(naoConformes) },
          ].map((c) => (
            <Card key={c.label}>
              <CardContent className="pt-6 text-center">
                <p className="text-2xl font-black">{c.valor}</p>
                <p className="text-xs text-muted-foreground mt-1">{c.label}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {mesesComDados.length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center text-sm text-muted-foreground italic">
              Sem dados registrados em {ano}.
            </CardContent>
          </Card>
        ) : (
          <>
            <Card data-pdf-avoid-break>
              <CardHeader><CardTitle className="text-base">Percentual de ensaios conformes</CardTitle></CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={240}>
                  <BarChart data={grafico} margin={{ top: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="mes" tickLine={false} fontSize={12} />
                    <YAxis domain={[0, 100]} unit="%" fontSize={12} width={44} />
                    <Bar dataKey="conformidade" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} maxBarSize={48} isAnimationActive={false}>
                      <LabelList dataKey="conformidade" position="top" fontSize={11} formatter={(v: number | null) => (v == null ? "" : `${numero(v)}%`)} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle className="text-base">Resumo mês a mês</CardTitle></CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Mês</TableHead>
                      <TableHead className="text-right">Análises</TableHead>
                      <TableHead className="text-right">Ensaios</TableHead>
                      <TableHead className="text-right">Conformes</TableHead>
                      <TableHead className="text-right">Não conformes</TableHead>
                      <TableHead className="text-right">% conforme</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {mesesComDados.map((m) => (
                      <TableRow key={m.mes}>
                        <TableCell className="font-medium">{nomeMes(m.mes)}</TableCell>
                        <TableCell className="text-right">{m.analises}</TableCell>
                        <TableCell className="text-right">{m.ensaios}</TableCell>
                        <TableCell className="text-right">{m.conformes}</TableCell>
                        <TableCell className="text-right">{m.naoConformes}</TableCell>
                        <TableCell className="text-right">{m.conformidade == null ? "—" : `${numero(m.conformidade)}%`}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>

            <Card data-pdf-avoid-break>
              <CardHeader><CardTitle className="text-base">O que melhorou e o que piorou</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                <div className="grid gap-4 md:grid-cols-3">
                  {(Object.keys(TENDENCIAS) as Tendencia[]).map((tendencia) => {
                    const { titulo, cor, icone: Icone } = TENDENCIAS[tendencia];
                    const itens = linhas.filter((l) => l.tendencia === tendencia);
                    return (
                      <div key={tendencia}>
                        <p className={`flex items-center gap-1.5 text-sm font-bold ${cor}`}>
                          <Icone className="h-4 w-4" /> {titulo} ({itens.length})
                        </p>
                        <ul className="mt-2 space-y-1.5 text-sm">
                          {itens.length === 0 && <li className="text-muted-foreground italic">Nenhum</li>}
                          {itens.map((l) => (
                            <li key={`${l.produto}${l.tipoAmostra}${l.idadeDias}`}>
                              <span className="font-medium">{l.produto}</span> · {TIPOS_AMOSTRA[l.tipoAmostra] ?? l.tipoAmostra} {idade(l.idadeDias)}
                              <span className="block text-xs text-muted-foreground">
                                {nomeMes(l.primeiroMes!)} {numero(l.meses[l.primeiroMes! - 1]!)} → {nomeMes(l.ultimoMes!)} {numero(l.meses[l.ultimoMes! - 1]!)} MPa
                                {" "}({l.variacao! > 0 ? "+" : ""}{numero(l.variacao!)}%)
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    );
                  })}
                </div>
                <p className="text-xs text-muted-foreground">
                  Compara a resistência média do primeiro e do último mês com ensaio. Variação menor que {MARGEM_ESTAVEL}% conta como estável.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle className="text-base">Resistência média por mês (MPa)</CardTitle></CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Produto / idade</TableHead>
                      <TableHead className="text-right">Meta</TableHead>
                      {mesesComDados.map((m) => (
                        <TableHead key={m.mes} className="text-right">{nomeMes(m.mes)}</TableHead>
                      ))}
                      <TableHead className="text-right">Ensaios</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {linhas.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={mesesComDados.length + 3} className="text-center text-muted-foreground italic py-6">
                          Sem ensaios registrados no ano.
                        </TableCell>
                      </TableRow>
                    )}
                    {linhas.map((l) => (
                      <TableRow key={`${l.produto}${l.tipoAmostra}${l.idadeDias}`}>
                        <TableCell className="font-medium">
                          {l.produto} · {TIPOS_AMOSTRA[l.tipoAmostra] ?? l.tipoAmostra} {idade(l.idadeDias)}
                        </TableCell>
                        <TableCell className="text-right text-muted-foreground">{l.meta == null ? "—" : numero(l.meta)}</TableCell>
                        {mesesComDados.map((m) => {
                          const valor = l.meses[m.mes - 1];
                          const abaixo = valor != null && l.meta != null && valor < l.meta;
                          return (
                            <TableCell key={m.mes} className={`text-right ${abaixo ? "text-destructive font-bold" : ""}`}>
                              {valor == null ? "—" : numero(valor)}
                            </TableCell>
                          );
                        })}
                        <TableCell className="text-right text-muted-foreground">{l.ensaios}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                <p className="mt-2 text-xs text-muted-foreground">Em vermelho: média do mês abaixo da meta.</p>
              </CardContent>
            </Card>
          </>
        )}

        {anoEmAndamento && (
          <p className="text-xs text-muted-foreground">* Mês ainda em andamento: os números podem mudar.</p>
        )}

        <Card data-pdf-avoid-break>
          <CardHeader><CardTitle className="text-base">Conclusão Técnica</CardTitle></CardHeader>
          <CardContent>
            <Textarea
              placeholder="Principais melhorias do ano, pontos de atenção, ações realizadas e metas para o próximo ano."
              className="min-h-[120px]"
              value={conclusao}
              onChange={(e) => {
                setConclusao(e.target.value);
                localStorage.setItem(chaveConclusao, e.target.value);
              }}
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default AnnualReportPage;
