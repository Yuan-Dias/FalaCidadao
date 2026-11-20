export const StatusProcessamentoClassificacao = {
    PENDENTE: 'PENDENTE',
    PROCESSANDO: 'PROCESSANDO',
    CONCLUIDA: 'CONCLUIDA',
    ABSTENCAO: 'ABSTENCAO',
    ERRO: 'ERRO'
} as const;

export type StatusProcessamentoClassificacao =
    (typeof StatusProcessamentoClassificacao)[keyof typeof StatusProcessamentoClassificacao];

export const StatusRevisaoClassificacao = {
    AGUARDANDO_REVISAO: 'AGUARDANDO_REVISAO',
    CONFIRMADA: 'CONFIRMADA',
    ALTERADA: 'ALTERADA',
    ENCAMINHADA_TRIAGEM_MANUAL: 'ENCAMINHADA_TRIAGEM_MANUAL'
} as const;

export type StatusRevisaoClassificacao =
    (typeof StatusRevisaoClassificacao)[keyof typeof StatusRevisaoClassificacao];

export interface AlternativaClassificacao {
    setor: string;
    score: number;
}

export interface SugestaoClassificacao {
    setorSugerido: string | null;
    score: number | null;
    margem: number | null;
    alternativas?: AlternativaClassificacao[];
    statusProcessamento: StatusProcessamentoClassificacao;
    statusRevisao: StatusRevisaoClassificacao;
    modeloVersao: string;
    catalogoVersao: string;
    metodo: 'minilm_hibrido' | 'heuristica_legada' | 'triagem_manual';
    dataProcessamento?: string;
    erroMensagem?: string;
    revisadoPor?: string;
    dataRevisao?: string;
    justificativaRevisao?: string;
}
