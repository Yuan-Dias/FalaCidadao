import type { Request, Response, NextFunction } from 'express';
import { db } from '../config/firebase.js';
import { ERROS } from '@falacidadao/shared';
import logger from '../utils/logger.js';

const TTL_MS = 24 * 60 * 60 * 1000; // 24 horas

export const idempotencyGuard = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const key = req.headers['idempotency-key'];

    if (!key || typeof key !== 'string' || key.trim() === '') {
        return next();
    }

    const idempotencyKey = key.trim();
    const docRef = db.collection('idempotency').doc(idempotencyKey);

    try {
        const docSnap = await docRef.get();

        if (docSnap.exists) {
            const data = docSnap.data();
            const criadoEm = new Date(data?.criado_em || 0).getTime();
            const agora = Date.now();

            if (agora - criadoEm < TTL_MS) {
                if (data?.status === 'PROCESSING') {
                    res.status(409).json({
                        sucesso: false,
                        codigo: ERROS.E_IDEMPOTENCY_CONFLICT.codigo,
                        mensagem: ERROS.E_IDEMPOTENCY_CONFLICT.mensagem,
                        erro: ERROS.E_IDEMPOTENCY_CONFLICT.mensagem
                    });
                    return;
                }

                if (data?.status === 'COMPLETED') {
                    res.setHeader('X-Cache', 'HIT');
                    res.setHeader('Idempotency-Key', idempotencyKey);
                    res.status(data.statusCode || 200).json(data.body);
                    return;
                }
            }
        }

        // Marca como em processamento
        await docRef.set({
            status: 'PROCESSING',
            criado_em: new Date().toISOString(),
            metodo: req.method,
            caminho: req.originalUrl
        });

        // Intercepta a resposta da requisição para salvar no Firestore
        const originalJson = res.json.bind(res);
        const originalStatus = res.status.bind(res);
        let capturedStatusCode = 200;

        res.status = (code: number) => {
            capturedStatusCode = code;
            return originalStatus(code);
        };

        res.json = (body: any) => {
            // Se foi sucesso (2xx ou 4xx tratado), salva o resultado
            if (capturedStatusCode >= 200 && capturedStatusCode < 500) {
                docRef.set({
                    status: 'COMPLETED',
                    criado_em: new Date().toISOString(),
                    statusCode: capturedStatusCode,
                    body
                }).catch(err => {
                    logger.error('Erro ao salvar cache de idempotência:', err);
                });
            } else {
                // Se falhou com 5xx, remove a chave para permitir retry imediato
                docRef.delete().catch(() => {});
            }

            res.setHeader('X-Cache', 'MISS');
            res.setHeader('Idempotency-Key', idempotencyKey);
            return originalJson(body);
        };

        next();
    } catch (error) {
        logger.error('Erro no middleware de idempotência:', error);
        next();
    }
};
