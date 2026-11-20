import { afterEach, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Request, Response } from 'express';
import { login, renovarSessao } from '../../src/controllers/authController.js';
import { AppError } from '../../src/utils/AppError.js';
import logger from '../../src/utils/logger.js';

const apiKeyAnterior = process.env.FIREBASE_API_KEY;
beforeEach(() => { process.env.FIREBASE_API_KEY = 'chave-de-teste'; });
afterEach(() => {
    if (apiKeyAnterior === undefined) delete process.env.FIREBASE_API_KEY;
    else process.env.FIREBASE_API_KEY = apiKeyAnterior;
});

const criarResposta = () => {
    const headers = new Map<string, string>();
    let status = 200;
    let body: unknown;
    const res = {
        setHeader(name: string, value: string) { headers.set(name.toLowerCase(), value); return res; },
        status(code: number) { status = code; return res; },
        json(data: unknown) { body = data; return res; }
    };
    return { res: res as unknown as Response, headers, status: () => status, body: () => body };
};

describe('Controller de renovação', () => {
    it('recusa entradas inválidas sem chamar Firebase e mantém no-store nos erros', async (t) => {
        const fetchMock = t.mock.method(globalThis, 'fetch', async () => { throw new Error('Não deve chamar o provedor'); });
        for (const body of [undefined, null, {}, { refreshToken: '' }, { refreshToken: ' ' }, { refreshToken: 123 }, { refreshToken: [] }]) {
            const resposta = criarResposta();
            let erro: unknown;
            await renovarSessao({ body } as Request, resposta.res, error => { erro = error; });
            assert.ok(erro instanceof AppError);
            assert.equal(erro.statusCode, 400);
            assert.equal(resposta.headers.get('cache-control'), 'no-store');
            assert.equal(resposta.body(), undefined);
        }
        assert.equal(fetchMock.mock.callCount(), 0);
    });

    it('devolve as credenciais renovadas, duração numérica e no-store, sem exigir ID token', async (t) => {
        t.mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify({
            id_token: 'novo-id', refresh_token: 'novo-refresh', expires_in: '3600'
        })));
        const resposta = criarResposta();
        let erro: unknown;
        await renovarSessao({ body: { refreshToken: 'refresh-de-teste' } } as Request, resposta.res, error => { erro = error; });
        assert.equal(erro, undefined);
        assert.equal(resposta.status(), 200);
        assert.equal(resposta.headers.get('cache-control'), 'no-store');
        assert.deepEqual(resposta.body(), { sucesso: true, token: 'novo-id', refreshToken: 'novo-refresh', expiresIn: 3600 });
    });

    it('encaminha a recusa ao errorHandler em vez de responder sucesso', async (t) => {
        t.mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify({ error: { message: 'INVALID_REFRESH_TOKEN' } }), { status: 400 }));
        const resposta = criarResposta();
        let erro: unknown;
        await renovarSessao({ body: { refreshToken: 'invalido' } } as Request, resposta.res, error => { erro = error; });
        assert.ok(erro instanceof AppError);
        assert.equal(erro.statusCode, 401);
        assert.equal(resposta.body(), undefined);
    });
});

describe('Login com contrato de sessão completo', () => {
    it('não responde sucesso quando Firebase omite refreshToken ou duração', async (t) => {
        t.mock.method(logger, 'error', () => {});
        const fetchMock = t.mock.method(globalThis, 'fetch', async () => new Response('{}'));
        for (const data of [{ idToken: 'id' }, { idToken: 'id', refreshToken: 'refresh' }, { idToken: 'id', refreshToken: 'refresh', expiresIn: 'inválido' }]) {
            fetchMock.mock.mockImplementation(async () => new Response(JSON.stringify(data)));
            const resposta = criarResposta();
            let erro: unknown;
            await login({ body: { email: 'teste@exemplo.gov.br', senha: 'somente-teste' } } as Request, resposta.res, error => { erro = error; });
            assert.ok(erro instanceof AppError);
            assert.equal(erro.statusCode, 502);
            assert.equal(resposta.body(), undefined);
        }
    });
});
