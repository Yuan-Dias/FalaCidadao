import { db } from '../config/firebase.js';
import type { Postagem } from '../models/postagemModel.js';

export const salvarPostagem = async (postagem: Postagem) => {
    await db.collection('postagens').add(postagem);
};

export const listarPostagens = async (
    limite: number = 20,
    ultimoId?: string
): Promise<{ postagens: any[]; proximoUltimoId: string | null }> => {
    let query = db.collection('postagens')
        .orderBy('data_publicacao', 'desc')
        .limit(limite + 1);

    if (ultimoId) {
        const ultimoDoc = await db.collection('postagens').doc(ultimoId).get();
        if (ultimoDoc.exists) {
            query = query.startAfter(ultimoDoc);
        }
    }

    const snapshot = await query.get();
    const docs = snapshot.docs.slice(0, limite);
    const temMais = snapshot.docs.length > limite;
    const proximoUltimoId = temMais ? docs[docs.length - 1].id : null;

    const postagens = docs.map(doc => ({ id: doc.id, ...doc.data() }));
    return { postagens, proximoUltimoId };
};