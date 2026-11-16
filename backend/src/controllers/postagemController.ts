import type { Request, Response, NextFunction } from 'express';
import { db } from '../config/firebase.js';
import logger from '../utils/logger.js';
import { AppError } from '../utils/AppError.js';
import { obterPostagens } from '../services/postagemService.js';

export const listarPostagens = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
        const limite = parseInt(req.query.limite as string) || 20;
        const ultimoId = req.query.ultimoId as string | undefined;

        const { postagens, proximoUltimoId } = await obterPostagens(limite, ultimoId);

        res.json({
            sucesso: true,
            quantidade: postagens.length,
            proximoUltimoId,
            dados: postagens
        });
    } catch (error) {
        logger.error('Erro ao listar postagens:', error);
        next(error);
    }
};

export const obterPostagemPorId = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
        const idRaw = req.params.id;
        if (!idRaw || typeof idRaw !== 'string' || idRaw.trim() === '') {
            throw new AppError('ID inválido ou ausente.', 400);
        }
        const id = idRaw.trim();

        const docSnap = await db.collection('postagens').doc(id).get();
        if (!docSnap.exists) {
            throw new AppError('Postagem não encontrada.', 404);
        }

        res.json({
            sucesso: true,
            dados: { id: docSnap.id, ...docSnap.data() }
        });
    } catch (error) {
        logger.error('Erro ao buscar postagem por ID:', error);
        next(error);
    }
};

export const listarPostagensAdmin = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
        const limite = parseInt(req.query.limite as string) || 20;
        const ultimoId = req.query.ultimoId as string | undefined;

        const { postagens, proximoUltimoId } = await obterPostagens(limite, ultimoId);

        res.json({
            sucesso: true,
            quantidade: postagens.length,
            proximoUltimoId,
            dados: postagens
        });
    } catch (error) {
        next(error);
    }
};

export const criarPostagem = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
        const { titulo, conteudo, protocolo } = req.body;
        if (!titulo || !conteudo) {
            throw new AppError('Título e conteúdo são obrigatórios.', 400);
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
        logger.error('Erro ao criar postagem:', error);
        next(error);
    }
};

export const atualizarPostagem = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
        const idRaw = req.params.id;
        if (!idRaw || typeof idRaw !== 'string' || idRaw.trim() === '') {
            throw new AppError('ID inválido ou ausente.', 400);
        }
        const id = idRaw.trim();

        const { titulo, conteudo, protocolo } = req.body;

        const atualizacoes: any = {};
        if (titulo) atualizacoes.titulo = titulo;
        if (conteudo) atualizacoes.conteudo = conteudo;
        if (protocolo !== undefined) atualizacoes.protocolo = protocolo;

        if (Object.keys(atualizacoes).length === 0) {
            throw new AppError('Nenhum campo para atualizar.', 400);
        }

        const docRef = db.collection('postagens').doc(id);
        const docSnap = await docRef.get();
        if (!docSnap.exists) {
            throw new AppError('Postagem não encontrada.', 404);
        }

        await docRef.update(atualizacoes);
        res.json({ sucesso: true, mensagem: 'Postagem atualizada.' });
    } catch (error) {
        logger.error('Erro ao atualizar postagem:', error);
        next(error);
    }
};
