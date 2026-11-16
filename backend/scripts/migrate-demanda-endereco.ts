import { db } from '../src/config/firebase.js';
import { gerarCpfHash, normalizarCpf } from '../src/utils/cpfHash.js';
import logger from '../src/utils/logger.js';

/**
 * Script de migração para demandas legadas sem endereço ou sem cpf_hash.
 */
async function migrarDemandasEnderecoEHash() {
    logger.info('Iniciando migração de demandas para preencher endereço e cpf_hash...');
    const snapshot = await db.collection('demandas').get();

    if (snapshot.empty) {
        logger.info('Nenhuma demanda encontrada.');
        return;
    }

    let atualizadas = 0;
    const batch = db.batch();

    for (const doc of snapshot.docs) {
        const data = doc.data();
        const updates: any = {};

        if (!data.endereco || typeof data.endereco !== 'string' || data.endereco.trim() === '') {
            updates.endereco = 'Endereço não informado (legado)';
        }

        if (!data.cpf_hash && data.cpf) {
            updates.cpf_hash = gerarCpfHash(normalizarCpf(data.cpf));
        }

        if (Object.keys(updates).length > 0) {
            batch.update(doc.ref, updates);
            atualizadas++;
        }
    }

    if (atualizadas > 0) {
        await batch.commit();
    }

    logger.info(`Migração de demandas concluída! Documentos atualizados: ${atualizadas}`);
}

migrarDemandasEnderecoEHash().catch((err) => {
    logger.error('Erro na migração de demandas:', err);
    process.exit(1);
});
