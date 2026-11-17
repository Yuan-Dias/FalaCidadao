import { db } from '../src/config/firebase.js';
import { FieldValue } from 'firebase-admin/firestore';
import { gerarCpfHash, normalizarCpf } from '../src/utils/cpfHash.js';
import { cifrarCpf } from '../src/utils/cpfCifra.js';
import logger from '../src/utils/logger.js';

/**
 * Script de Higienização LGPD:
 * Remove definitivamente o campo 'cpf' em texto plano das coleções 'cidadaos' e 'demandas',
 * garantindo previamente a presença de 'cpf_hash' (blind index) e 'cpf_cifrado' (AES-256-GCM).
 */
async function higienizarCpfPlaintext() {
    logger.info('=== INICIANDO MIGRAÇÃO DE HIGIENIZAÇÃO LGPD (REMOÇÃO DE CPF PLAINTEXT) ===');

    // 1. Higienização da coleção 'cidadaos'
    logger.info('--- Higienizando coleção: cidadaos ---');
    const cidadaosSnap = await db.collection('cidadaos').get();
    let cidadaosHigienizados = 0;
    let cidadaosJaLimpos = 0;

    const batchCidadaos = db.batch();

    for (const doc of cidadaosSnap.docs) {
        const data = doc.data();
        if (!data.cpf) {
            cidadaosJaLimpos++;
            continue;
        }

        const cpfLimpo = normalizarCpf(data.cpf);
        const hash = data.cpf_hash || gerarCpfHash(cpfLimpo);
        const cifrado = data.cpf_cifrado || cifrarCpf(cpfLimpo);

        batchCidadaos.update(doc.ref, {
            cpf_hash: hash,
            cpf_cifrado: cifrado,
            cpf: FieldValue.delete(),
        });
        cidadaosHigienizados++;
    }

    if (cidadaosHigienizados > 0) {
        await batchCidadaos.commit();
    }
    logger.info(`Cidadãos processados: ${cidadaosSnap.size} (Higienizados: ${cidadaosHigienizados}, Já conformes: ${cidadaosJaLimpos})`);

    // 2. Higienização da coleção 'demandas'
    logger.info('--- Higienizando coleção: demandas ---');
    const demandasSnap = await db.collection('demandas').get();
    let demandasHigienizadas = 0;
    let demandasJaLimpas = 0;

    const batchDemandas = db.batch();

    for (const doc of demandasSnap.docs) {
        const data = doc.data();
        if (!data.cpf) {
            demandasJaLimpas++;
            continue;
        }

        const cpfLimpo = normalizarCpf(data.cpf);
        const hash = data.cpf_hash || gerarCpfHash(cpfLimpo);
        const cifrado = data.cpf_cifrado || cifrarCpf(cpfLimpo);

        batchDemandas.update(doc.ref, {
            cpf_hash: hash,
            cpf_cifrado: cifrado,
            cpf: FieldValue.delete(),
        });
        demandasHigienizadas++;
    }

    if (demandasHigienizadas > 0) {
        await batchDemandas.commit();
    }
    logger.info(`Demandas processadas: ${demandasSnap.size} (Higienizadas: ${demandasHigienizadas}, Já conformes: ${demandasJaLimpas})`);

    logger.info('=== MIGRAÇÃO LGPD CONCLUÍDA COM SUCESSO ===');
}

higienizarCpfPlaintext().catch((err) => {
    logger.error('Erro na migração de higienização LGPD:', err);
    process.exit(1);
});
