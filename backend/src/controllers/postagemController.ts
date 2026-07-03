import type { Request, Response } from 'express';
import { db } from '../config/firebase.js';

/**
 * Lista as últimas postagens (acesso público).
 * Suporta parâmetro opcional `limite` (padrão 20).
 */
export const listarPostagens = async (req: Request, res: Response): Promise<void> => {
    try {
        const limiteRaw = req.query.limite;
        let limite = 20;
        if (typeof limiteRaw === 'string') {
            const parsed = parseInt(limiteRaw, 10);
            if (!isNaN(parsed) && parsed > 0) limite = parsed;
        }

        const snapshot = await db.collection('postagens')
            .orderBy('data_publicacao', 'desc')
            .limit(limite)
            .get();

        const postagens = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
        }));

        res.json({ sucesso: true, quantidade: postagens.length, dados: postagens });
    } catch (error) {
        console.error('Erro ao listar postagens:', error);
        res.status(500).json({ erro: 'Erro interno.' });
    }
};

/**
 * Cria uma nova postagem (apenas admin).
 * Campos obrigatórios: titulo, conteudo.
 * Opcional: protocolo (para vincular a uma demanda).
 */
export const criarPostagem = async (req: Request, res: Response): Promise<void> => {
    try {
        const { titulo, conteudo, protocolo } = req.body;
        if (!titulo || !conteudo) {
            res.status(400).json({ erro: 'Título e conteúdo são obrigatórios.' });
            return;
        }

        const autor = (req as any).user.email;
        const novaPostagem = {
            titulo,
            conteudo,
            protocolo: protocolo ?? null,
            data_publicacao: new Date().toISOString(),
            autor
        };

        const docRef = await db.collection('postagens').add(novaPostagem);
        res.status(201).json({
            sucesso: true,
            mensagem: 'Postagem criada.',
            id: docRef.id
        });
    } catch (error) {
        console.error('Erro ao criar postagem:', error);
        res.status(500).json({ erro: 'Erro interno.' });
    }
};

/**
 * Atualiza uma postagem existente (apenas admin).
 */
export const atualizarPostagem = async (req: Request, res: Response): Promise<void> => {
    try {
        const idRaw = req.params.id;
        if (!idRaw || typeof idRaw !== 'string' || idRaw.trim() === '') {
            res.status(400).json({ erro: 'ID inválido ou ausente.' });
            return;
        }
        const id = idRaw;

        const { titulo, conteudo, protocolo } = req.body;

        const atualizacoes: any = {};
        if (titulo) atualizacoes.titulo = titulo;
        if (conteudo) atualizacoes.conteudo = conteudo;
        if (protocolo !== undefined) atualizacoes.protocolo = protocolo;

        if (Object.keys(atualizacoes).length === 0) {
            res.status(400).json({ erro: 'Nenhum campo para atualizar.' });
            return;
        }

        await db.collection('postagens').doc(id).update(atualizacoes);
        res.json({ sucesso: true, mensagem: 'Postagem atualizada.' });
    } catch (error) {
        console.error('Erro ao atualizar postagem:', error);
        res.status(500).json({ erro: 'Erro interno.' });
    }
};