import { db } from '../src/config/firebase.js';
import { DemandaStatus } from '@falacidadao/shared';
import logger from '../src/utils/logger.js';

export const normalizarParaStatusEnum = (statusRaw?: string): DemandaStatus => {
    if (!statusRaw) return DemandaStatus.PENDENTE;
    const s = statusRaw.trim().toLowerCase();

    if (s === 'pendente' || s === 'registrada' || s === 'pendente') return DemandaStatus.PENDENTE;
    if (s === 'em análise' || s === 'em analise' || s === 'em_analise') return DemandaStatus.EM_ANALISE;
    if (s === 'em andamento' || s === 'em execução' || s === 'em execucao' || s === 'em_andamento') return DemandaStatus.EM_ANDAMENTO;
    if (s === 'concluída' || s === 'concluida' || s === 'resolvida' || s === 'resolvido' || s === 'concluida') return DemandaStatus.CONCLUIDA;
    if (s === 'cancelada' || s === 'cancelado' || s === 'cancelada') return DemandaStatus.CANCELADA;

    return DemandaStatus.PENDENTE;
};

async function migrarStatusEnum() {
    logger.info('Iniciando migração de status de demandas para enum canônico...');
    const snapshot = await db.collection('demandas').get();

    if (snapshot.empty) {
        logger.info('Nenhuma demanda encontrada.');
        return;
    }

    let atualizadas = 0;
    const batch = db.batch();

    for (const doc of snapshot.docs) {
        const data = doc.data();
        const statusCanonico = normalizarParaStatusEnum(data.status);

        if (data.status !== statusCanonico) {
            batch.update(doc.ref, {
                status: statusCanonico,
                status_legado: data.status
            });
            atualizadas++;
        }
    }

    if (atualizadas > 0) {
        await batch.commit();
    }

    logger.info(`Migração de status concluída! Demandas normalizadas: ${atualizadas}`);
}

migrarStatusEnum().catch((err) => {
    logger.error('Erro na migração de status:', err);
    process.exit(1);
});
