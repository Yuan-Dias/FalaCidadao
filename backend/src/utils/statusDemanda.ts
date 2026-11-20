import { DemandaStatus } from '@falacidadao/shared';

// Cada status do contrato com as grafias já gravadas no banco (formato antigo).
export const VARIACOES_STATUS: Record<DemandaStatus, string[]> = {
    PENDENTE: ['PENDENTE', 'Pendente', 'pendente', 'Registrada', 'registrada', 'Aberta', 'aberta'],
    EM_ANALISE: ['EM_ANALISE', 'Em análise', 'Em analise', 'em análise', 'em analise'],
    EM_ANDAMENTO: ['EM_ANDAMENTO', 'Em andamento', 'em andamento', 'Em execução', 'Em Execução', 'em execucao'],
    CONCLUIDA: ['CONCLUIDA', 'Concluída', 'concluida', 'Resolvido', 'Resolvida', 'resolvido', 'resolvida', 'Concluido', 'concluido'],
    CANCELADA: ['CANCELADA', 'Cancelada', 'cancelada', 'Cancelado', 'cancelado'],
};

/** Converte qualquer grafia conhecida para o status do contrato; null se não reconhecer. */
export const normalizarStatus = (status: string): DemandaStatus | null => {
    const alvo = status.trim().toLowerCase();
    for (const [canonico, grafias] of Object.entries(VARIACOES_STATUS)) {
        if (grafias.some(g => g.toLowerCase() === alvo)) return canonico as DemandaStatus;
    }
    return null;
};
