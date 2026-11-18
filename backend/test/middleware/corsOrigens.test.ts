import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert';
import http from 'node:http';
import { app, obterOrigensPermitidas } from '../../src/app.js';

describe('CORS - Controle Restrito de Origens e Rejeição com HTTP 403', () => {
    const envOriginal = { ...process.env };

    beforeEach(() => {
        process.env = { ...envOriginal };
    });

    afterEach(() => {
        process.env = { ...envOriginal };
    });

    describe('obterOrigensPermitidas', () => {
        it('deve retornar origens padrão locais quando ALLOWED_ORIGINS não estiver definida', () => {
            delete process.env.ALLOWED_ORIGINS;
            delete process.env.TUNNEL_ORIGIN;
            const origens = obterOrigensPermitidas();
            assert.ok(origens.includes('http://localhost:5173'));
            assert.ok(origens.includes('http://localhost:3000'));
            assert.ok(origens.includes('http://127.0.0.1:5173'));
        });

        it('deve interpretar ALLOWED_ORIGINS separada por vírgulas e remover espaços', () => {
            process.env.ALLOWED_ORIGINS = 'http://site-a.com, https://site-b.com ';
            delete process.env.TUNNEL_ORIGIN;
            const origens = obterOrigensPermitidas();
            assert.ok(origens.includes('http://site-a.com'));
            assert.ok(origens.includes('https://site-b.com'));
            assert.strictEqual(origens.includes('http://localhost:5173'), false);
        });

        it('deve incluir TUNNEL_ORIGIN quando em ambiente de desenvolvimento', () => {
            process.env.NODE_ENV = 'development';
            process.env.ALLOWED_ORIGINS = 'http://localhost:5173';
            process.env.TUNNEL_ORIGIN = 'https://moore-string-websites-get.trycloudflare.com/';
            const origens = obterOrigensPermitidas();
            assert.ok(origens.includes('https://moore-string-websites-get.trycloudflare.com'));
            // Garante que barra final foi normalizada
            assert.strictEqual(origens.includes('https://moore-string-websites-get.trycloudflare.com/'), false);
        });

        it('NÃO deve aceitar TUNNEL_ORIGIN quando em produção (garante isolamento de prod)', () => {
            process.env.NODE_ENV = 'production';
            process.env.ALLOWED_ORIGINS = 'https://falacidadao.gov.br';
            process.env.TUNNEL_ORIGIN = 'https://qualquer-tunel.trycloudflare.com';
            const origens = obterOrigensPermitidas();
            assert.ok(origens.includes('https://falacidadao.gov.br'));
            assert.strictEqual(origens.includes('https://qualquer-tunel.trycloudflare.com'), false);
        });
    });

    describe('Validação HTTP real via Express Middleware', () => {
        let server: http.Server;
        let baseUrl: string;

        beforeEach(async () => {
            process.env.NODE_ENV = 'development';
            process.env.ALLOWED_ORIGINS = 'http://localhost:5173,https://moore-string-websites-get.trycloudflare.com';
            server = http.createServer(app);
            await new Promise<void>((resolve) => {
                server.listen(0, '127.0.0.1', () => resolve());
            });
            const addr = server.address() as any;
            baseUrl = `http://127.0.0.1:${addr.port}`;
        });

        afterEach(async () => {
            await new Promise<void>((resolve) => {
                server.close(() => resolve());
            });
        });

        it('deve aprovar requisição com origem autorizada e devolver Access-Control-Allow-Origin', async () => {
            const res = await fetch(`${baseUrl}/`, {
                headers: {
                    Origin: 'https://moore-string-websites-get.trycloudflare.com',
                },
            });

            assert.strictEqual(res.status, 200);
            assert.strictEqual(
                res.headers.get('access-control-allow-origin'),
                'https://moore-string-websites-get.trycloudflare.com'
            );
        });

        it('deve rejeitar com HTTP 403 Forbidden (NÃO 500) para origem não autorizada', async () => {
            const res = await fetch(`${baseUrl}/`, {
                headers: {
                    Origin: 'https://origem-atacante.com',
                },
            });

            assert.strictEqual(res.status, 403);
            const body = await res.json() as any;
            assert.strictEqual(body.sucesso, false);
            assert.strictEqual(body.codigo, 'E_ORIGEM_NAO_PERMITIDA');
            assert.match(body.mensagem, /Origem não permitida por CORS/);
        });

        it('deve permitir requisições sem cabeçalho Origin (same-origin, curl, mobile nativo)', async () => {
            const res = await fetch(`${baseUrl}/`);
            assert.strictEqual(res.status, 200);
        });
    });
});
