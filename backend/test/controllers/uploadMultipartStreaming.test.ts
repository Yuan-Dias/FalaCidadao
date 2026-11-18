import { describe, it } from 'node:test';
import assert from 'node:assert';
import http from 'node:http';
import express from 'express';
import { fazerUploadFoto } from '../../src/controllers/uploadController.js';
import { errorHandler } from '../../src/middleware/errorHandler.js';

describe('uploadController - Streaming Multipart com Busboy e Limites Rigorosos (NC-04)', () => {
    // Cria um mini-app Express em porta efêmera para testar chamadas HTTP reais com streaming
    const criarServidorTeste = async () => {
        const app = express();
        app.post('/upload', fazerUploadFoto);
        app.use(errorHandler);

        const server = http.createServer(app);
        await new Promise<void>((resolve) => server.listen(0, resolve));
        const port = (server.address() as any).port;
        return { server, port };
    };

    it('deve rejeitar requisição sem Content-Type multipart/form-data', async () => {
        const { server, port } = await criarServidorTeste();

        try {
            const res = await fetch(`http://localhost:${port}/upload`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ foto: 'data' }),
            });

            assert.strictEqual(res.status, 400);
            const data: any = await res.json();
            assert.strictEqual(data.codigo, 'E_REQUISICAO_INVALIDA');
        } finally {
            server.close();
        }
    });

    it('deve aceitar upload de imagem JPEG válida dentro do limite de 10MB via multipart stream', async () => {
        const { server, port } = await criarServidorTeste();

        // Buffer JPEG mínimo válido
        const jpegBuffer = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x01, 0x00, 0x48, 0x00, 0x48, 0x00, 0x00, 0xff, 0xdb, 0x00, 0x43, 0x00, 0x08, 0x06, 0x06, 0x07, 0x06, 0x05, 0x08, 0x07, 0x07, 0x07, 0x09, 0x09, 0x08, 0x0a, 0x0c, 0x14, 0x0d, 0x0c, 0x0b, 0x0b, 0x0c, 0x19, 0x12, 0x13, 0x0f, 0x14, 0x1d, 0x1a, 0x1f, 0x1e, 0x1d, 0x1a, 0x1c, 0x1c, 0x20, 0x24, 0x2e, 0x27, 0x20, 0x22, 0x2c, 0x23, 0x1c, 0x1c, 0x28, 0x37, 0x29, 0x2c, 0x30, 0x31, 0x34, 0x34, 0x34, 0x1f, 0x27, 0x39, 0x3d, 0x38, 0x32, 0x3c, 0x2e, 0x33, 0x34, 0x32, 0xff, 0xc0, 0x00, 0x0b, 0x08, 0x00, 0x01, 0x00, 0x01, 0x01, 0x01, 0x11, 0x00, 0xff, 0xc4, 0x00, 0x1f, 0x00, 0x00, 0x01, 0x05, 0x01, 0x01, 0x01, 0x01, 0x01, 0x01, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07, 0x08, 0x09, 0x0a, 0x0b, 0xff, 0xda, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3f, 0x00, 0xbf, 0x00, 0xff, 0xd9]);

        const boundary = '----WebKitFormBoundary7MA4YWxkTrZu0gW';
        const body = Buffer.concat([
            Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="foto"; filename="foto.jpg"\r\nContent-Type: image/jpeg\r\n\r\n`),
            jpegBuffer,
            Buffer.from(`\r\n--${boundary}--\r\n`),
        ]);

        try {
            const res = await fetch(`http://localhost:${port}/upload`, {
                method: 'POST',
                headers: {
                    'Content-Type': `multipart/form-data; boundary=${boundary}`,
                    'Content-Length': String(body.length),
                },
                body,
            });

            assert.strictEqual(res.status, 201);
            const data: any = await res.json();
            assert.strictEqual(data.sucesso, true);
            assert.ok(data.uploadToken.startsWith('upl_'));
            assert.ok(data.url.includes('/api/upload/foto/'));
        } finally {
            server.close();
        }
    });

    it('deve rejeitar e interromper arquivo com tamanho superior a 10MB', async () => {
        const { server, port } = await criarServidorTeste();

        // Gera payload sintético de 10.5 MB
        const tamanhoExcedente = 10.5 * 1024 * 1024;
        const fakeChunk = Buffer.alloc(1024 * 1024, 0xff); // 1MB repetido

        const boundary = '----WebKitFormBoundaryBigFileLimit';
        const header = Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="foto"; filename="gigante.jpg"\r\nContent-Type: image/jpeg\r\n\r\n`);
        const footer = Buffer.from(`\r\n--${boundary}--\r\n`);

        try {
            const req = http.request({
                hostname: 'localhost',
                port,
                path: '/upload',
                method: 'POST',
                headers: {
                    'Content-Type': `multipart/form-data; boundary=${boundary}`,
                    // Utiliza Transfer-Encoding: chunked para validar suporte a chunks sem Content-Length
                    'Transfer-Encoding': 'chunked',
                },
            });

            req.write(header);
            for (let i = 0; i < 11; i++) {
                req.write(fakeChunk);
            }
            req.write(footer);
            req.end();

            const statusCode = await new Promise<number>((resolve) => {
                req.on('response', (res) => resolve(res.statusCode || 500));
            });

            assert.strictEqual(statusCode, 400);
        } finally {
            server.close();
        }
    });

    it('deve rejeitar upload com múltiplos arquivos (limite estrito de 1 arquivo)', async () => {
        const { server, port } = await criarServidorTeste();

        const boundary = '----WebKitFormBoundaryMultipleFiles';
        const body = Buffer.concat([
            Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="foto"; filename="foto1.jpg"\r\nContent-Type: image/jpeg\r\n\r\nRIFF....WEBP`),
            Buffer.from(`\r\n--${boundary}\r\nContent-Disposition: form-data; name="foto_extra"; filename="foto2.jpg"\r\nContent-Type: image/jpeg\r\n\r\nRIFF....WEBP`),
            Buffer.from(`\r\n--${boundary}--\r\n`),
        ]);

        try {
            const res = await fetch(`http://localhost:${port}/upload`, {
                method: 'POST',
                headers: {
                    'Content-Type': `multipart/form-data; boundary=${boundary}`,
                },
                body,
            });

            assert.strictEqual(res.status, 400);
        } finally {
            server.close();
        }
    });
});
