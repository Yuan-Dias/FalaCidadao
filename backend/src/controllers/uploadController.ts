import type { Request, Response, NextFunction } from 'express';
import busboy from 'busboy';
import path from 'node:path';
import fs from 'node:fs';
import { AppError } from '../utils/AppError.js';
import { salvarFotoSegura } from '../services/storageService.js';
import logger from '../utils/logger.js';
import { ERROS, REGRAS_DEMANDA } from '@falacidadao/shared';

const TAMANHO_MAXIMO_BYTES = REGRAS_DEMANDA.UPLOAD_MAX_BYTES; // 10MB
const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');

/**
 * Upload seguro de fotografias via streaming com Busboy (NC-04).
 * Impede esgotamento de memória (DoS), impõe limites estritos em tempo de leitura,
 * e suporta requisições normais e com Transfer-Encoding: chunked.
 */
export const fazerUploadFoto = (req: Request, res: Response, next: NextFunction): void => {
    const contentType = req.headers['content-type'] || '';
    if (!contentType.includes('multipart/form-data')) {
        return next(new AppError('Content-Type deve ser multipart/form-data.', 400, 'E_REQUISICAO_INVALIDA'));
    }

    let limiteExcedido = false;
    let arquivoProcessado = false;
    let arquivosRecebidos = 0;
    const chunks: Buffer[] = [];
    let bytesRecebidos = 0;
    let finalizado = false;

    let bb: busboy.Busboy;
    try {
        bb = busboy({
            headers: req.headers,
            limits: {
                fileSize: TAMANHO_MAXIMO_BYTES, // Limite rígido por arquivo (10MB)
                files: 1,                       // Apenas 1 arquivo permitido
                fields: 5,                      // Máximo 5 campos de texto
                fieldSize: 1024,                // Limite de 1KB por campo
            },
        });
    } catch (err: any) {
        return next(new AppError('Falha ao inicializar processamento multipart.', 400, 'E_REQUISICAO_INVALIDA'));
    }

    // Tratamento de desconexão prematura do cliente
    req.on('aborted', () => {
        finalizado = true;
        chunks.length = 0;
        bb.destroy();
    });

    bb.on('file', (fieldname, fileStream) => {
        arquivosRecebidos++;

        if (arquivosRecebidos > 1) {
            limiteExcedido = true;
            fileStream.resume(); // Drena e descarta arquivos excedentes
            return;
        }

        arquivoProcessado = true;

        fileStream.on('data', (data: Buffer) => {
            bytesRecebidos += data.length;
            if (bytesRecebidos > TAMANHO_MAXIMO_BYTES) {
                limiteExcedido = true;
                fileStream.resume(); // Interrompe acúmulo e descarta o restante
            } else {
                chunks.push(data);
            }
        });

        fileStream.on('limit', () => {
            limiteExcedido = true;
            fileStream.resume();
        });

        fileStream.on('error', (err) => {
            logger.warn('Erro no stream do arquivo multipart:', err);
            fileStream.resume();
        });
    });

    bb.on('filesLimit', () => {
        limiteExcedido = true;
    });

    bb.on('error', (err) => {
        if (!finalizado) {
            finalizado = true;
            next(new AppError('Erro no processamento do arquivo enviado.', 400, 'E_ARQUIVO_INVALIDO'));
        }
    });

    bb.on('close', async () => {
        if (finalizado) return;
        finalizado = true;

        if (limiteExcedido) {
            chunks.length = 0;
            return next(
                new AppError('Tamanho da fotografia excede o limite máximo permitido de 10MB.', 400, 'E_ARQUIVO_INVALIDO')
            );
        }

        if (!arquivoProcessado || chunks.length === 0) {
            return next(new AppError('Nenhum arquivo de foto enviado. Utilize o campo "foto".', 400, 'E_FOTO_OBRIGATORIA'));
        }

        try {
            const bufferCompleto = Buffer.concat(chunks);
            chunks.length = 0; // Libera memória imediatamente

            const resultado = await salvarFotoSegura(bufferCompleto);

            res.status(201).json({
                sucesso: true,
                mensagem: 'Fotografia recebida, validada e processada com sucesso!',
                uploadToken: resultado.token,
                url: resultado.url,
                detalhes: {
                    nomeArquivo: resultado.nomeArquivo,
                    tamanho: resultado.tamanho,
                },
            });
        } catch (error) {
            next(error);
        }
    });

    req.pipe(bb);
};

/**
 * Entrega controlada e segura de fotografias com cabeçalhos de isolamento estritos.
 * Elimina o risco de Stored XSS e impede interpretação de scripts ou tipos MIME errôneos.
 */
export const servirFotoControlada = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
        const nomeArquivoRaw = req.params.nomeArquivo;
        if (!nomeArquivoRaw || typeof nomeArquivoRaw !== 'string') {
            throw new AppError('Nome de arquivo inválido.', 400, 'E_REQUISICAO_INVALIDA');
        }

        // Prevenção de Path Traversal: nome deve seguir estritamente o formato esperado
        const nomeArquivo = path.basename(nomeArquivoRaw);
        if (!/^foto-upl_[a-zA-Z0-9-]+\.(webp|jpg|jpeg|png)$/.test(nomeArquivo)) {
            throw new AppError('Nome de arquivo inválido ou não autorizado.', 400, 'E_REQUISICAO_INVALIDA');
        }

        const caminhoAbsoluto = path.join(UPLOADS_DIR, nomeArquivo);

        if (!fs.existsSync(caminhoAbsoluto)) {
            throw new AppError('Fotografia não encontrada.', 404, 'E_ARQUIVO_INVALIDO');
        }

        // Cabeçalhos de segurança estritos com política de cache privada de curta duração
        res.setHeader('Content-Type', 'image/webp');
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Content-Security-Policy', "default-src 'none'");
        res.setHeader('Cross-Origin-Resource-Policy', 'same-site');
        res.setHeader('Cache-Control', 'private, max-age=3600');

        const readStream = fs.createReadStream(caminhoAbsoluto);
        readStream.pipe(res);
    } catch (error) {
        next(error);
    }
};
