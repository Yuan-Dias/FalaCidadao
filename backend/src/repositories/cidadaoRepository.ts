import { db } from '../config/firebase.js';
import type { Cidadao } from '../models/cidadaoModel.js';
import { gerarCpfHash, normalizarCpf } from '../utils/cpfHash.js';
import { cifrarCpf, decifrarCpf } from '../utils/cpfCifra.js';

export const buscarPorCpfHash = async (cpfHash: string): Promise<Cidadao | null> => {
    const snapshot = await db
        .collection('cidadaos')
        .where('cpf_hash', '==', cpfHash)
        .limit(1)
        .get();

    if (snapshot.empty) return null;

    const doc = snapshot.docs[0];
    if (!doc) return null;

    return { uuid: doc.id, ...doc.data() } as Cidadao;
};

export const buscarPorCpf = async (cpf: string): Promise<Cidadao | null> => {
    const limpo = normalizarCpf(cpf);
    const hash = gerarCpfHash(limpo);

    // 1. Tenta buscar pelo hash indexado
    const porHash = await buscarPorCpfHash(hash);
    if (porHash) return porHash;

    // 2. Fallback de compatibilidade para registros legados ainda não migrados
    const snapshot = await db
        .collection('cidadaos')
        .where('cpf', '==', limpo)
        .limit(1)
        .get();

    if (snapshot.empty) return null;

    const doc = snapshot.docs[0];
    if (!doc) return null;

    return { uuid: doc.id, ...doc.data() } as Cidadao;
};

export const buscarCpfPorUuid = async (uuid: string): Promise<string | null> => {
    const doc = await db.collection('cidadaos').doc(uuid).get();
    if (!doc.exists) return null;
    const data = doc.data();
    if (!data) return null;
    if (data.cpf_cifrado) {
        return decifrarCpf(data.cpf_cifrado);
    }
    return data.cpf ?? null;
};

export const salvarCidadao = async (
    uuid: string,
    cpf: string,
    nome?: string
): Promise<void> => {
    const limpo = normalizarCpf(cpf);
    const hash = gerarCpfHash(limpo);
    const cifrado = cifrarCpf(limpo);

    const dados: any = {
        cpf_hash: hash,
        cpf_cifrado: cifrado,
        uuid,
        data_criacao: new Date().toISOString(),
    };

    if (nome && typeof nome === 'string' && nome.trim()) {
        dados.nome = nome.trim();
    }

    await db.collection('cidadaos').doc(uuid).set(dados);
};
