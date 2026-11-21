import { db } from '../config/firebase.js';
import type { Postagem } from '../models/postagemModel.js';
import { AppError } from '../utils/AppError.js';

// Só o que pode ser público: postagens antigas ainda têm o e-mail em "autor".
export const paraPostagemPublica = (doc: FirebaseFirestore.DocumentSnapshot) => {
    const d = doc.data() ?? {};
    return {
        id: doc.id,
        titulo: d.titulo,
        conteudo: d.conteudo,
        protocolo: d.protocolo ?? null,
        data_publicacao: d.data_publicacao,
        autor_nome: d.autor_nome ?? 'Prefeitura',
    };
};

export const salvarPostagem = async (postagem: Postagem) => {
    await db.collection('postagens').add(postagem);
};

export const listarPostagens = async (
    limite: number = 20,
    ultimoId?: string
): Promise<{ postagens: ReturnType<typeof paraPostagemPublica>[]; proximoUltimoId: string | null }> => {
    let query = db.collection('postagens')
        .orderBy('data_publicacao', 'desc')
        .limit(limite + 1);

    if (ultimoId) {
        const ultimoDoc = await db.collection('postagens').doc(ultimoId).get();
        // Cursor que não existe vira erro, não "volta ao início" (a tela duplicaria a lista).
        if (!ultimoDoc.exists) throw new AppError('Página inválida. Recarregue a lista.', 400);
        query = query.startAfter(ultimoDoc);
    }

    const snapshot = await query.get();
    const docs = snapshot.docs.slice(0, limite);
    const temMais = snapshot.docs.length > limite;
    const proximoUltimoId = temMais ? docs[docs.length - 1].id : null;

    return { postagens: docs.map(paraPostagemPublica), proximoUltimoId };
};
