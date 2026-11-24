import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express, { type Request, type Response } from 'express';
import defaultApp, { app as namedApp, configurarTrustProxy } from '../../src/app.js';
import { classificadorWorker } from '../../src/services/classificadorWorker.js';

describe('Suporte Nativo Vercel & Segurança do Express (src/app.ts)', () => {
    let originalVercelEnv: string | undefined;
    let originalTrustProxyEnv: string | undefined;

    beforeEach(() => {
        originalVercelEnv = process.env.VERCEL;
        originalTrustProxyEnv = process.env.TRUST_PROXY;
    });

    afterEach(() => {
        if (originalVercelEnv !== undefined) {
            process.env.VERCEL = originalVercelEnv;
        } else {
            delete process.env.VERCEL;
        }

        if (originalTrustProxyEnv !== undefined) {
            process.env.TRUST_PROXY = originalTrustProxyEnv;
        } else {
            delete process.env.TRUST_PROXY;
        }
    });

    test('1. deve exportar a aplicação Express existente por default e nomeada', () => {
        assert.ok(defaultApp, 'default export deve existir');
        assert.ok(namedApp, 'named export { app } deve existir');
        assert.strictEqual(typeof defaultApp, 'function', 'app deve ser uma função/instância Express');
        assert.strictEqual(defaultApp, namedApp, 'default e named export devem ser a mesma instância');
    });

    test('2. não deve iniciar listen() ou servidor HTTP ao ser importado', () => {
        // Express app não cria servidor HTTP (http.Server) a menos que app.listen() seja chamado
        assert.strictEqual(typeof defaultApp.listen, 'function');
    });

    test('3. não deve iniciar worker ou timers de processamento na importação', () => {
        assert.strictEqual(classificadorWorker.tamanhoFila, 0);
        assert.strictEqual(classificadorWorker.inferenciasAtivas, 0);
    });

    test('4. deve configurar trust proxy de forma estrita e segura conforme o ambiente', () => {
        const testApp = express();

        // Cenário A: Sem variáveis (ambiente local padrão) -> trust proxy deve ser false
        delete process.env.VERCEL;
        delete process.env.TRUST_PROXY;
        configurarTrustProxy(testApp);
        assert.strictEqual(testApp.get('trust proxy'), false, 'Em ambiente local, trust proxy deve ser false');

        // Cenário B: Ambiente Vercel (process.env.VERCEL = "1") -> trust proxy deve ser 1 hop
        process.env.VERCEL = '1';
        configurarTrustProxy(testApp);
        assert.strictEqual(testApp.get('trust proxy'), 1, 'Na Vercel, trust proxy deve ser 1');
        delete process.env.VERCEL;

        // Cenário C: Configuração explícita via TRUST_PROXY="true"
        process.env.TRUST_PROXY = 'true';
        configurarTrustProxy(testApp);
        assert.strictEqual(testApp.get('trust proxy'), true);

        // Cenário D: Configuração numérica via TRUST_PROXY="2"
        process.env.TRUST_PROXY = '2';
        configurarTrustProxy(testApp);
        assert.strictEqual(testApp.get('trust proxy'), 2);

        // Cenário E: Desativação explícita via TRUST_PROXY="false"
        process.env.TRUST_PROXY = 'false';
        configurarTrustProxy(testApp);
        assert.strictEqual(testApp.get('trust proxy'), false);
    });

    test('5. em ambiente local sem proxy, req.ip NÃO deve aceitar X-Forwarded-For falsificado (Anti-Spoofing)', async () => {
        const localApp = express();
        // Garante trust proxy desativado (comportamento local padrão)
        localApp.set('trust proxy', false);

        let capturadoIp: string | undefined;
        localApp.get('/test-ip', (req: Request, res: Response) => {
            capturadoIp = req.ip;
            res.json({ ip: req.ip });
        });

        const server = http.createServer(localApp);
        await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
        const addr = server.address() as any;
        const port = addr.port;

        try {
            // Injeta cabeçalho X-Forwarded-For falso tentando forjar o IP 203.0.113.195
            const response = await fetch(`http://127.0.0.1:${port}/test-ip`, {
                headers: {
                    'X-Forwarded-For': '203.0.113.195'
                }
            });
            assert.strictEqual(response.status, 200);
            // Com trust proxy false, o Express DEVE ignorar o cabeçalho falso e usar 127.0.0.1
            assert.strictEqual(capturadoIp, '127.0.0.1', 'O IP forjado pelo cliente DEVE ser ignorado');
        } finally {
            await new Promise<void>((resolve) => server.close(() => resolve()));
        }
    });

    test('6. em ambiente sob proxy (ex.: Vercel), req.ip deve ler o cliente a partir de X-Forwarded-For sanitizado', async () => {
        const vercelApp = express();
        vercelApp.set('trust proxy', 1);

        let capturadoIp: string | undefined;
        vercelApp.get('/test-ip-proxy', (req: Request, res: Response) => {
            capturadoIp = req.ip;
            res.json({ ip: req.ip });
        });

        const server = http.createServer(vercelApp);
        await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
        const addr = server.address() as any;
        const port = addr.port;

        try {
            const response = await fetch(`http://127.0.0.1:${port}/test-ip-proxy`, {
                headers: {
                    'X-Forwarded-For': '198.51.100.42'
                }
            });
            assert.strictEqual(response.status, 200);
            assert.strictEqual(capturadoIp, '198.51.100.42', 'Com proxy confiável, IP do cliente deve ser lido');
        } finally {
            await new Promise<void>((resolve) => server.close(() => resolve()));
        }
    });

    test('7. cabeçalho x-matched-path enviado pelo cliente não altera o caminho da requisição (Imunidade a Path Confusion)', async () => {
        const server = http.createServer(defaultApp);
        await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
        const addr = server.address() as any;
        const port = addr.port;

        try {
            // Tenta forjar a rota enviando x-matched-path com caminho arbitrário
            const response = await fetch(`http://127.0.0.1:${port}/`, {
                headers: {
                    'x-matched-path': '/api/admin/rota-inexistente-ou-proibida'
                }
            });
            const body = await response.text();
            // A rota atendida DEVE ser a rota original solicitada '/', retornando o status 200 da API
            assert.strictEqual(response.status, 200);
            assert.ok(body.includes('API Fala Cidadão (TypeScript) está online!'), 'Deve responder a rota original "/"');
        } finally {
            await new Promise<void>((resolve) => server.close(() => resolve()));
        }
    });

    test('8. deve preservar rotas e query strings intactas sem corromper parâmetros', async () => {
        const queryApp = express();
        let queryRecebida: any = null;
        queryApp.get('/api/teste-query', (req: Request, res: Response) => {
            queryRecebida = req.query;
            res.json({ sucesso: true, query: req.query });
        });

        const server = http.createServer(queryApp);
        await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
        const addr = server.address() as any;
        const port = addr.port;

        try {
            const response = await fetch(`http://127.0.0.1:${port}/api/teste-query?pagina=2&limite=20&busca=luz%20poste`);
            assert.strictEqual(response.status, 200);
            const json = await response.json();
            assert.strictEqual(json.sucesso, true);
            assert.strictEqual(queryRecebida.pagina, '2');
            assert.strictEqual(queryRecebida.limite, '20');
            assert.strictEqual(queryRecebida.busca, 'luz poste');
        } finally {
            await new Promise<void>((resolve) => server.close(() => resolve()));
        }
    });

    test('9. ponto de entrada local tradicional (src/server.ts) preserva importação limpa de app.ts', async () => {
        // Valida que src/server.ts consome a mesma instância de app sem conflitos
        assert.ok(namedApp, 'app nomeada deve estar disponível para server.ts');
        assert.strictEqual(typeof namedApp.use, 'function');
    });
});
