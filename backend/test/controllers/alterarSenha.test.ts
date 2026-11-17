import { afterEach, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert';
import type { NextFunction, Request } from 'express';
import { alterarSenha } from '../../src/controllers/adminController.js';
import { AppError } from '../../src/utils/AppError.js';

function criarRes() {
    const headers = new Map<string, string>();
    let status = 200;
    let corpo: any = null;
    const res: any = {
        setHeader: (n: string, v: string) => { headers.set(n.toLowerCase(), v); return res; },
        status: (c: number) => { status = c; return res; },
        json: (b: any) => { corpo = b; return res; },
    };
    return { res, headers, getStatus: () => status, getCorpo: () => corpo };
}

const req = (body: unknown) => ({ body, user: { email: 'gestor@exemplo.gov.br' } }) as unknown as Request;

// Simula o Firebase: cada chamada de fetch consome a próxima resposta da fila.
let chamadas: Array<{ url: string; body: any }> = [];
const firebase = (...respostas: any[]) => {
    globalThis.fetch = (async (url: string, init: RequestInit) => {
        chamadas.push({ url, body: JSON.parse(String(init.body)) });
        const r = respostas.shift();
        assert.ok(r, 'chamada inesperada ao Firebase');
        return { json: async () => r };
    }) as any;
};

const executar = async (body: unknown) => {
    const { res, headers, getStatus, getCorpo } = criarRes();
    let erro: any = null;
    const next: NextFunction = (e) => { erro = e; };
    await alterarSenha(req(body), res, next);
    return { erro, headers, status: getStatus(), corpo: getCorpo() };
};

describe('adminController.alterarSenha', () => {
    const fetchOriginal = globalThis.fetch;
    const chaveOriginal = process.env.FIREBASE_API_KEY;

    beforeEach(() => {
        chamadas = [];
        process.env.FIREBASE_API_KEY = 'chave-de-teste';
    });
    afterEach(() => {
        globalThis.fetch = fetchOriginal;
        process.env.FIREBASE_API_KEY = chaveOriginal;
    });

    for (const body of [undefined, {}, { senhaAtual: 123, novaSenha: 'nova123' }, { senhaAtual: 'a', novaSenha: ['x'] }]) {
        it(`recusa com 400 sem chamar o Firebase: ${JSON.stringify(body)}`, async () => {
            firebase();
            const { erro, headers } = await executar(body);
            assert.ok(erro instanceof AppError);
            assert.strictEqual(erro.statusCode, 400);
            assert.strictEqual(chamadas.length, 0);
            assert.strictEqual(headers.get('cache-control'), 'no-store');
        });
    }

    it('senha atual incorreta responde 400 (não 401, que encerraria a sessão no frontend)', async () => {
        firebase({ error: { message: 'INVALID_LOGIN_CREDENTIALS' } });
        const { erro } = await executar({ senhaAtual: 'errada', novaSenha: 'nova123' });
        assert.strictEqual(erro.statusCode, 400);
        assert.strictEqual(erro.message, 'Senha atual incorreta.');
        assert.strictEqual(chamadas.length, 1, 'não tenta atualizar a senha');
    });

    it('muitas tentativas responde 429', async () => {
        firebase({ error: { message: 'TOO_MANY_ATTEMPTS_TRY_LATER : Access disabled' } });
        const { erro } = await executar({ senhaAtual: 'x', novaSenha: 'nova123' });
        assert.strictEqual(erro.statusCode, 429);
    });

    it('senha fraca responde 400 e outras falhas do provedor 502', async () => {
        firebase({ idToken: 'id' }, { error: { message: 'WEAK_PASSWORD : Password should be at least 6 characters' } });
        assert.strictEqual((await executar({ senhaAtual: 'x', novaSenha: '123' })).erro.statusCode, 400);

        firebase({ idToken: 'id' }, { error: { message: 'INTERNAL_ERROR' } });
        assert.strictEqual((await executar({ senhaAtual: 'x', novaSenha: 'nova123' })).erro.statusCode, 502);
    });

    it('sucesso: confere a senha do usuário logado e devolve nova sessão', async () => {
        firebase({ idToken: 'id-antigo' }, { idToken: 'tk-novo', refreshToken: 'rf-novo', expiresIn: '3600' });
        const { erro, corpo, status, headers } = await executar({ senhaAtual: 'atual', novaSenha: 'nova123' });

        assert.strictEqual(erro, null);
        assert.strictEqual(status, 200);
        assert.deepStrictEqual(corpo, {
            sucesso: true,
            mensagem: 'Senha alterada com sucesso.',
            token: 'tk-novo',
            refreshToken: 'rf-novo',
            expiresIn: 3600,
        });
        assert.strictEqual(headers.get('cache-control'), 'no-store');
        assert.strictEqual(chamadas[0].body.email, 'gestor@exemplo.gov.br', 'usa o e-mail do token, não do corpo');
        assert.deepStrictEqual(chamadas[1].body, { idToken: 'id-antigo', password: 'nova123', returnSecureToken: true });
    });

    it('sucesso sem sessão válida responde 200 sem token (a senha já foi trocada)', async () => {
        firebase({ idToken: 'id' }, { idToken: 'tk' });
        const { erro, status, corpo } = await executar({ senhaAtual: 'x', novaSenha: 'nova123' });
        assert.strictEqual(erro, null);
        assert.strictEqual(status, 200);
        assert.deepStrictEqual(corpo, { sucesso: true, mensagem: 'Senha alterada com sucesso.' });
    });
});
