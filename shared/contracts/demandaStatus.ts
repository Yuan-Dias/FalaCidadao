export const DemandaStatus = {
    PENDENTE: 'PENDENTE',
    EM_ANALISE: 'EM_ANALISE',
    EM_ANDAMENTO: 'EM_ANDAMENTO',
    CONCLUIDA: 'CONCLUIDA',
    CANCELADA: 'CANCELADA'
} as const;

export type DemandaStatus = (typeof DemandaStatus)[keyof typeof DemandaStatus];

export const STATUS_LABEL: Record<DemandaStatus, string> = {
    [DemandaStatus.PENDENTE]: 'Pendente',
    [DemandaStatus.EM_ANALISE]: 'Em análise',
    [DemandaStatus.EM_ANDAMENTO]: 'Em andamento',
    [DemandaStatus.CONCLUIDA]: 'Concluída',
    [DemandaStatus.CANCELADA]: 'Cancelada'
};
