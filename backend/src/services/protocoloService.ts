import { db } from '../config/firebase.js';

/**
 * Gera o próximo protocolo numérico sequencial no formato AAAAMMDDDNNNNNN.
 * O contador é mantido em /config/sequences/contadores/demandas.
 * Se o documento não existir, inicia com 1.
 */
export const obterProximoProtocolo = async (): Promise<string> => {
    const contadorRef = db
        .collection('config')
        .doc('sequences')
        .collection('contadores')
        .doc('demandas');

    const novoNumero = await db.runTransaction(async (transaction) => {
        const doc = await transaction.get(contadorRef);
        const atual: number = doc.exists ? doc.data()?.proximoNumero : 1;
        const proximo = atual + 1;

        transaction.set(contadorRef, { proximoNumero: proximo }, { merge: true });
        return atual;
    });

    const ano = new Date().getFullYear();
    const numeroFormatado = String(novoNumero).padStart(6, '0'); // ex: 000123
    return `${ano}${numeroFormatado}`;
};