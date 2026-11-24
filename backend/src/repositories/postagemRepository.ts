import { db } from '../config/firebase.js';
import type { Postagem } from '../models/postagemModel.js';
import { AppError } from '../utils/AppError.js';
import { resolverUrlFotoParaLeitura, resolverUrlsFotoParaLeitura } from '../services/storageService.js';

// Só o que pode ser público: postagens antigas ainda têm o e-mail em "autor".
// A foto sai como link assinado temporário (o caminho no bucket não sai).
const montarPublica = (doc: FirebaseFirestore.DocumentSnapshot, fotoUrl: string | null) => {
    const d = doc.data() ?? {};
    return {
        id: doc.id,
        titulo: d.titulo,
        conteudo: d.conteudo,
        protocolo: d.protocolo ?? null,
        data_publicacao: d.data_publicacao,
        autor_nome: d.autor_nome ?? 'Prefeitura',
        fotoUrl,
    };
};

export const paraPostagemPublica = async (doc: FirebaseFirestore.DocumentSnapshot) =>
    montarPublica(doc, await resolverUrlFotoParaLeitura(doc.data()?.foto ?? null));

export const salvarPostagem = async (postagem: Postagem) => {
    await db.collection('postagens').add(postagem);
};

export const listarPostagens = async (
    limite: number = 20,
    ultimoId?: string
): Promise<{ postagens: ReturnType<typeof montarPublica>[]; proximoUltimoId: string | null }> => {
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

    // Uma chamada ao Supabase para assinar todas as fotos da página.
    const fotos = await resolverUrlsFotoParaLeitura(docs.map((d) => d.data()?.foto ?? null));
    return { postagens: docs.map((d, i) => montarPublica(d, fotos[i] ?? null)), proximoUltimoId };
};
