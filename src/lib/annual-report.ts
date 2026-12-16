// Levantamento anual: consolida os rompimentos mês a mês (pela data de execução,
// mesmo critério do relatório mensal) para mostrar o que melhorou ou piorou.

export interface AnnualSchedule {
  idade_dias: number;
  data_executada: string | null;
  batch?: { analyses?: { produto?: string | null; tipo?: string | null } | null } | null;
  tests?: { tipo_amostra: string; media_mpa: number | null; meta_mpa: number | null; status: string }[] | null;
}

export interface MonthTotals {
  mes: number;
  analises: number;
  ensaios: number;
  conformes: number;
  naoConformes: number;
  /** % de conformes entre os ensaios avaliados; null se não houve avaliação */
  conformidade: number | null;
}

export type Tendencia = "melhorou" | "piorou" | "estavel";

export interface StrengthRow {
  produto: string;
  tipoAmostra: string;
  idadeDias: number;
  /** média em MPa de cada mês (índice 0 = janeiro) */
  meses: (number | null)[];
  ensaios: number;
  meta: number | null;
  primeiroMes: number | null;
  ultimoMes: number | null;
  /** variação % entre o primeiro e o último mês com ensaio */
  variacao: number | null;
  tendencia: Tendencia | null;
}

/** Variações menores que isto (em %) contam como estável */
export const MARGEM_ESTAVEL = 3;

const media = (valores: number[]) => valores.reduce((s, n) => s + n, 0) / valores.length;
const arredondar = (n: number) => Math.round(n * 100) / 100;

function mesNoAno(data: string | null | undefined, ano: number): number | null {
  if (!data || data.slice(0, 4) !== String(ano)) return null;
  return Number(data.slice(5, 7));
}

export function totaisPorMes(
  ano: number,
  datasAnalises: (string | null | undefined)[],
  schedules: AnnualSchedule[]
): MonthTotals[] {
  const meses: MonthTotals[] = Array.from({ length: 12 }, (_, i) => ({
    mes: i + 1, analises: 0, ensaios: 0, conformes: 0, naoConformes: 0, conformidade: null,
  }));

  for (const data of datasAnalises) {
    const mes = mesNoAno(data, ano);
    if (mes) meses[mes - 1].analises += 1;
  }

  for (const schedule of schedules) {
    const mes = mesNoAno(schedule.data_executada, ano);
    if (!mes) continue;
    for (const test of schedule.tests ?? []) {
      const total = meses[mes - 1];
      total.ensaios += 1;
      if (test.status === "conforme") total.conformes += 1;
      if (test.status === "nao_conforme") total.naoConformes += 1;
    }
  }

  for (const total of meses) {
    const avaliados = total.conformes + total.naoConformes;
    if (avaliados > 0) total.conformidade = Math.round((total.conformes / avaliados) * 1000) / 10;
  }

  return meses;
}

export function resistenciaAnual(ano: number, schedules: AnnualSchedule[]): StrengthRow[] {
  const grupos = new Map<string, {
    produto: string; tipoAmostra: string; idadeDias: number; meses: number[][]; metas: number[];
  }>();

  for (const schedule of schedules) {
    const mes = mesNoAno(schedule.data_executada, ano);
    if (!mes) continue;
    const produto = schedule.batch?.analyses?.produto || schedule.batch?.analyses?.tipo || "—";

    for (const test of schedule.tests ?? []) {
      if (test.media_mpa == null) continue;
      const chave = `${produto}|${test.tipo_amostra}|${schedule.idade_dias}`;
      let grupo = grupos.get(chave);
      if (!grupo) {
        grupo = {
          produto,
          tipoAmostra: test.tipo_amostra,
          idadeDias: schedule.idade_dias,
          meses: Array.from({ length: 12 }, () => []),
          metas: [],
        };
        grupos.set(chave, grupo);
      }
      grupo.meses[mes - 1].push(Number(test.media_mpa));
      if (test.meta_mpa != null) grupo.metas.push(Number(test.meta_mpa));
    }
  }

  return Array.from(grupos.values())
    .map(({ produto, tipoAmostra, idadeDias, meses, metas }) => {
      const medias = meses.map((valores) => (valores.length ? media(valores) : null));
      const comEnsaio = medias.flatMap((v, i) => (v == null ? [] : [i]));
      const primeiro = comEnsaio[0];
      const ultimo = comEnsaio[comEnsaio.length - 1];

      let variacao: number | null = null;
      let tendencia: Tendencia | null = null;
      if (comEnsaio.length > 1 && medias[primeiro]! > 0) {
        const pct = ((medias[ultimo]! - medias[primeiro]!) / medias[primeiro]!) * 100;
        variacao = Math.round(pct * 10) / 10;
        tendencia = variacao >= MARGEM_ESTAVEL ? "melhorou" : variacao <= -MARGEM_ESTAVEL ? "piorou" : "estavel";
      }

      return {
        produto,
        tipoAmostra,
        idadeDias,
        meses: medias.map((v) => (v == null ? null : arredondar(v))),
        ensaios: meses.reduce((s, valores) => s + valores.length, 0),
        meta: metas.length ? arredondar(media(metas)) : null,
        primeiroMes: comEnsaio.length ? primeiro + 1 : null,
        ultimoMes: comEnsaio.length ? ultimo + 1 : null,
        variacao,
        tendencia,
      };
    })
    .sort((a, b) =>
      a.produto.localeCompare(b.produto, "pt-BR") ||
      a.tipoAmostra.localeCompare(b.tipoAmostra) ||
      a.idadeDias - b.idadeDias
    );
}
