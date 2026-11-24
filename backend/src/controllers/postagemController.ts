import type { Request, Response, NextFunction } from 'express';
import { db } from '../config/firebase.js';
import logger from '../utils/logger.js';
import { AppError } from '../utils/AppError.js';
import { obterPostagens } from '../services/postagemService.js';
import { paraPostagemPublica } from '../repositories/postagemRepository.js';
import { existeDemandaComProtocolo } from '../repositories/adminDemandaRepository.js';
import { salvarFoto } from '../services/storageService.js';
import { lerArquivoFoto } from './uploadController.js';

// Só fotos da pasta de postagens (ou o modo local de desenvolvimento): impede apontar para a foto de uma demanda.
const FOTO_POSTAGEM = /^(postagens\/\d{4}\/\d{2}\/|local:\/\/uploads\/)foto-[\w-]+\.(jpg|png|webp)$/;

const LIMITE_TITULO = 150;
const LIMITE_CONTEUDO = 5000;

const lerLimite = (v: unknown) => Math.min(Math.max(parseInt(String(v)) || 20, 1), 50);
// Só aceita ids no formato do Firestore ("/" faria o doc() quebrar com 500).
const lerCursor = (v: unknown) => (typeof v === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(v) ? v : undefined);

/** Valida e apara os campos. parcial = PUT (só confere o que veio). */
export const lerCamposPostagem = (body: unknown, parcial: boolean) => {
    const b = (body ?? {}) as Record<string, unknown>;
    const campos: { titulo?: string; conteudo?: string; protocolo?: string | null; foto?: string | null } = {};

    for (const [nome, max, rotulo] of [['titulo', LIMITE_TITULO, 'Título'], ['conteudo', LIMITE_CONTEUDO, 'Conteúdo']] as const) {
        const v = b[nome];
        if (v === undefined && parcial) continue;
        if (typeof v !== 'string' || !v.trim()) throw new AppError('Título e conteúdo são obrigatórios.', 400);
        if (v.trim().length > max) throw new AppError(`${rotulo} passa de ${max} caracteres.`, 400);
        campos[nome] = v.trim();
    }

    if (b.protocolo === null || b.protocolo === '') campos.protocolo = null;
    else if (b.protocolo !== undefined) {
        if (typeof b.protocolo !== 'string' || !/^\d{10}$/.test(b.protocolo.trim())) {
            throw new AppError('Protocolo inválido. Use os 10 dígitos, ex.: 2026000097.', 400);
        }
        campos.protocolo = b.protocolo.trim();
    }

    // null/'' remove a foto; ausente (undefined) mantém a atual.
    if (b.foto === null || b.foto === '') campos.foto = null;
    else if (b.foto !== undefined) {
        if (typeof b.foto !== 'string' || !FOTO_POSTAGEM.test(b.foto)) {
            throw new AppError('Foto inválida.', 400);
        }
        campos.foto = b.foto;
    }
    return campos;
};

const conferirProtocolo = async (protocolo: string | null | undefined) => {
    if (protocolo && !(await existeDemandaComProtocolo(protocolo))) {
        throw new AppError('Protocolo não encontrado.', 400);
    }
};

const listar = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
        const { postagens, proximoUltimoId } = await obterPostagens(lerLimite(req.query.limite), lerCursor(req.query.ultimoId));
        res.json({ sucesso: true, quantidade: postagens.length, proximoUltimoId, dados: postagens });
    } catch (error) {
        next(error);
    }
};

export const listarPostagens = listar;
export const listarPostagensAdmin = listar;

export const obterPostagemPorId = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
        const idRaw = req.params.id;
        if (!idRaw || typeof idRaw !== 'string' || idRaw.trim() === '') {
            throw new AppError('ID inválido ou ausente.', 400);
        }

        const docSnap = await db.collection('postagens').doc(idRaw.trim()).get();
        if (!docSnap.exists) {
            throw new AppError('Postagem não encontrada.', 404);
        }

        res.json({ sucesso: true, dados: await paraPostagemPublica(docSnap) });
    } catch (error) {
        next(error);
    }
};

export const criarPostagem = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
        const campos = lerCamposPostagem(req.body, false);
        await conferirProtocolo(campos.protocolo);
        const user = (req as any).user;
        const docRef = await db.collection('postagens').add({
            titulo: campos.titulo,
            conteudo: campos.conteudo,
            protocolo: campos.protocolo ?? null,
            foto: campos.foto ?? null,
            data_publicacao: new Date().toISOString(),
            autor_nome: user.nome ?? 'Prefeitura',
        });
        // A postagem é pública: e-mail do servidor só no log.
        logger.info(`Postagem ${docRef.id} criada por ${user.email}`);
        res.status(201).json({ sucesso: true, mensagem: 'Postagem criada.', id: docRef.id });
    } catch (error) {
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

        const campos = lerCamposPostagem(req.body, true);
        if (Object.keys(campos).length === 0) {
            throw new AppError('Nenhum campo para atualizar.', 400);
        }
        await conferirProtocolo(campos.protocolo);

        const docRef = db.collection('postagens').doc(id);
        const docSnap = await docRef.get();
        if (!docSnap.exists) {
            throw new AppError('Postagem não encontrada.', 404);
        }

        await docRef.update({ ...campos, data_atualizacao: new Date().toISOString() });
        logger.info(`Postagem ${id} editada por ${(req as any).user.email}`);
        res.json({ sucesso: true, mensagem: 'Postagem atualizada.' });
    } catch (error) {
        next(error);
    }
};

// shortcut: foto enviada e postagem não salva fica no bucket sem uso; criar faxina periódica se o volume crescer.
export const enviarFotoPostagem = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
        const file = await lerArquivoFoto(req);
        const resultado = await salvarFoto(file, 'postagens');
        logger.info(`Foto de postagem enviada por ${(req as any).user.email}: ${resultado.storagePath}`);
        res.status(201).json({ sucesso: true, foto: resultado.storagePath, previewUrl: resultado.url });
    } catch (error) {
        next(error);
    }
};
