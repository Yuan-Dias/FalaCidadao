// Usado pela Home e pelos Relatórios: campos de GET /api/admin/dashboard (dentro de "dados").
export interface Dashboard {
  total: number;
  pendentes: number;
  emAnalise: number;
  emAndamento: number;
  resolvidas: number;
  canceladas: number;
  porSetor: Record<string, number>;
}

export const CORES = ['#38bdf8', '#a855f7', '#f97316', '#ec4899', '#22c55e', '#e11d48', '#eab308', '#14b8a6'];

/** Fundo de rosca (conic-gradient) proporcional aos valores; sem dados, círculo cinza. */
export const fatias = (itens: { valor: number; cor: string }[]) => {
  const total = itens.reduce((s, i) => s + i.valor, 0);
  if (!total) return '#e2e8f0';
  let acumulado = 0;
  return `conic-gradient(${itens
    .map((i) => {
      const inicio = (acumulado / total) * 100;
      acumulado += i.valor;
      return `${i.cor} ${inicio}% ${(acumulado / total) * 100}%`;
    })
    .join(', ')})`;
};

export const porcento = (valor: number, total: number) => (total ? Math.round((valor / total) * 100) : 0);

// Datas do filtro no horário local, convertidas para UTC (formato gravado no banco).
export const paramsPeriodo = (setor: string, inicio: string, fim: string) => {
  const q = new URLSearchParams();
  if (setor) q.set('setor', setor);
  if (inicio) q.set('dataInicio', new Date(`${inicio}T00:00:00`).toISOString());
  if (fim) q.set('dataFim', new Date(`${fim}T23:59:59.999`).toISOString());
  return q;
};

const DIA = 86_400_000;
const paraData = (s: string) => new Date(`${s}T00:00:00Z`);
const paraTexto = (d: Date) => d.toISOString().slice(0, 10);

/** Período de comparação: o de mesmo tamanho logo antes, ou as mesmas datas no ano anterior. */
export const periodoAnterior = (inicio: string, fim: string, modo: 'periodo' | 'ano') => {
  const i = paraData(inicio);
  const f = paraData(fim);
  if (modo === 'ano') {
    i.setUTCFullYear(i.getUTCFullYear() - 1);
    f.setUTCFullYear(f.getUTCFullYear() - 1);
    return { inicio: paraTexto(i), fim: paraTexto(f) };
  }
  const dias = Math.round((f.getTime() - i.getTime()) / DIA) + 1;
  const fimAnterior = new Date(i.getTime() - DIA);
  return { inicio: paraTexto(new Date(fimAnterior.getTime() - (dias - 1) * DIA)), fim: paraTexto(fimAnterior) };
};

/** Variação em %; null quando o período anterior não teve demandas (não dá para dividir por zero). */
export const variacao = (atual: number, anterior: number): number | null =>
  anterior ? Math.round(((atual - anterior) / anterior) * 100) : null;
