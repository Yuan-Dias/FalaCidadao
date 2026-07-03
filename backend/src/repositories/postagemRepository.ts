import { db } from '../config/firebase.js';
import type { Postagem } from '../models/postagemModel.js';

export const salvarPostagem = async (postagem: Postagem) => {
    await db.collection('postagens').add(postagem);
};

export const listarPostagens = async (limit = 20): Promise<Postagem[]> => {
    const snapshot = await db.collection('postagens')
        .orderBy('data_publicacao', 'desc')
        .limit(limit)
        .get();
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Postagem));
};