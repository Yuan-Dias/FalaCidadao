import { afterEach, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert';
import type { NextFunction, Request } from 'express';
import { login, recuperarSenha } from '../../src/controllers/authController.js';
import authRoutes from '../../src/routes/authRoutes.js';
import { limitadorIp } from '../../src/middleware/rateLimiter.js';
import { AppError } from '../../src/utils/AppError.js';

const res: any = { setHeader: () => res, status: () => res, json: () => res };
const fetchOriginal = globalThis.fetch;
let chamouFirebase = false;
const firebase = (resposta: unknown) => {
    chamouFirebase = false;
    globalThis.fetch = (async () => { chamouFirebase = true; return { json: async () => resposta }; }) as any;
};

const executar = async (fn: typeof login, body: unknown) => {
    let erro: any = null;
    const next: NextFunction = (e) => { erro = e; };
    await fn({ body } as Request, res, next);
    return erro;
};

describe('P5 — entrada e limite nas rotas de autenticação', () => {
    const chaveOriginal = process.env.FIREBASE_API_KEY;
    beforeEach(() => { process.env.FIREBASE_API_KEY = 'chave-de-teste'; });
    afterEach(() => {
        globalThis.fetch = fetchOriginal;
        process.env.FIREBASE_API_KEY = chaveOriginal;
    });

    for (const body of [undefined, { email: 123, senha: 456 }, { email: '   ', senha: 'x' }, { email: 'a@x.gov.br', senha: ['x'] }]) {
        it(`login recusa com 400 sem chamar o Firebase: ${JSON.stringify(body)}`, async () => {
            firebase({});
            const erro = await executar(login, body);
            assert.ok(erro instanceof AppError);
            assert.strictEqual(erro.statusCode, 400);
            assert.strictEqual(chamouFirebase, false);
        });
    }

    it('login com conta bloqueada pelo Firebase responde 429, não "Credenciais inválidas"', async () => {
        firebase({ error: { message: 'TOO_MANY_ATTEMPTS_TRY_LATER : Access to this account has been temporarily disabled' } });
        const erro = await executar(login, { email: 'a@x.gov.br', senha: 'certa' });
        assert.strictEqual(erro.statusCode, 429);
    });

    it('login com senha errada continua 401', async () => {
        firebase({ error: { message: 'INVALID_LOGIN_CREDENTIALS' } });
        const erro = await executar(login, { email: 'a@x.gov.br', senha: 'errada' });
        assert.strictEqual(erro.statusCode, 401);
    });

    it('recuperarSenha sem corpo responde 400 sem chamar o Firebase', async () => {
        firebase({});
        const erro = await executar(recuperarSenha, undefined);
        assert.strictEqual(erro.statusCode, 400);
        assert.strictEqual(chamouFirebase, false);
    });

    it('limitadorIp protege /login e /recuperar-senha, mas não /renovar', () => {
        const handlers = (caminho: string) =>
            (authRoutes as any).stack.find((l: any) => l.route?.path === caminho).route.stack.map((s: any) => s.handle);
        assert.ok(handlers('/login').includes(limitadorIp));
        assert.ok(handlers('/recuperar-senha').includes(limitadorIp));
        assert.ok(!handlers('/renovar').includes(limitadorIp));
    });
});
