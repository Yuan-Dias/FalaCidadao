import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import logger from '../utils/logger.js';

const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');

export const salvarArquivoLocal = async (
    buffer: Buffer,
    nomeOriginal: string,
    mimeType: string
): Promise<{ url: string; nomeArquivo: string }> => {
    // Garante que o diretório de uploads existe
    await fs.mkdir(UPLOADS_DIR, { recursive: true });

    const extensao = path.extname(nomeOriginal) || (mimeType === 'image/png' ? '.png' : mimeType === 'image/webp' ? '.webp' : '.jpg');
    const nomeUnico = `foto-${crypto.randomUUID()}${extensao}`;
    const caminhoDestino = path.join(UPLOADS_DIR, nomeUnico);

    await fs.writeFile(caminhoDestino, buffer);
    logger.info(`Arquivo salvo com sucesso em: ${caminhoDestino}`);

    const baseUrl = process.env.API_BASE_URL || `http://localhost:${process.env.PORT || 3000}`;
    const url = `${baseUrl}/uploads/${nomeUnico}`;

    return { url, nomeArquivo: nomeUnico };
};

export const salvarFoto = async (
    file: { name: string; type: string; size: number; arrayBuffer: () => Promise<ArrayBuffer> }
): Promise<{ url: string; nomeOriginal: string; tamanho: number; tipo: string }> => {
    const arrayBuf = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuf);

    // Salva localmente com URL servida pela API
    const { url } = await salvarArquivoLocal(buffer, file.name, file.type);

    return {
        url,
        nomeOriginal: file.name,
        tamanho: file.size,
        tipo: file.type,
    };
};
