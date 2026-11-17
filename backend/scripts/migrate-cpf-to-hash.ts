import { db } from '../src/config/firebase.js';
import { gerarCpfHash, normalizarCpf } from '../src/utils/cpfHash.js';
import { cifrarCpf } from '../src/utils/cpfCifra.js';
import logger from '../src/utils/logger.js';

/**
 * Script de migração de CPFs para blind index (hash com pepper) e cifra simétrica.
 * Lê todos os registros de /cidadaos e preenche cpf_hash e cpf_cifrado sem apagar o cpf original.
 */
async function migrarCpfToHash() {
    logger.info('Iniciando migração de CPFs para hash e cifra...');
    const snapshot = await db.collection('cidadaos').get();

    if (snapshot.empty) {
        logger.info('Nenhum cidadão encontrado para migração.');
        return;
    }

    let atualizados = 0;
    let jaAtualizados = 0;
    const batch = db.batch();

    for (const doc of snapshot.docs) {
        const data = doc.data();
        if (data.cpf_hash && data.cpf_cifrado) {
            jaAtualizados++;
            continue;
        }

        const cpfOriginal = data.cpf;
        if (!cpfOriginal) {
            logger.warn(`Documento ${doc.id} não possui campo 'cpf'. Pulando.`);
            continue;
        }

        const cpfLimpo = normalizarCpf(cpfOriginal);
        const hash = gerarCpfHash(cpfLimpo);
        const cifrado = cifrarCpf(cpfLimpo);

        batch.update(doc.ref, {
            cpf: cpfLimpo,
            cpf_hash: hash,
            cpf_cifrado: cifrado,
        });

        atualizados++;
    }

    if (atualizados > 0) {
        await batch.commit();
    }

    logger.info(`Migração concluída com sucesso! Atualizados: ${atualizados}, Já compatíveis: ${jaAtualizados}`);
}

migrarCpfToHash().catch((err) => {
    logger.error('Erro na migração de CPFs:', err);
    process.exit(1);
});
