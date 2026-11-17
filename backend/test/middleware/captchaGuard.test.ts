import { describe, it } from 'node:test';
import assert from 'node:assert';
import type { Request, Response, NextFunction } from 'express';
import { captchaGuard } from '../../src/middleware/captchaGuard.js';

function createMockRes() {
    let statusCode = 200;
    let jsonBody: any = null;

    const res: any = {
        status: (code: number) => {
            statusCode = code;
            return res;
        },
        json: (body: any) => {
            jsonBody = body;
            return res;
        },
        getStatusCode: () => statusCode,
        getJson: () => jsonBody,
    };
    return res;
}

describe('Middleware captchaGuard', () => {
    it('deve permitir bypass automático em ambiente de teste padrão', async () => {
        const req = { body: {} } as Request;
        const res = createMockRes();
        let nextCalled = false;
        const next: NextFunction = () => { nextCalled = true; };

        await captchaGuard(req, res, next);
        assert.strictEqual(nextCalled, true);
    });

    it('quando ativo com secret, deve bloquear se o token estiver ausente', async () => {
        const oldEnv = process.env.NODE_ENV;
        try {
            process.env.NODE_ENV = 'production';
            process.env.CAPTCHA_SECRET_KEY = 'secret-teste';

            const req = { body: {}, headers: {} } as Request;
            const res = createMockRes();
            let nextCalled = false;
            const next: NextFunction = () => { nextCalled = true; };

            await captchaGuard(req, res, next);

            assert.strictEqual(nextCalled, false);
            assert.strictEqual(res.getStatusCode(), 400);
            assert.strictEqual(res.getJson()?.codigo, 'E_CAPTCHA_INVALIDO');
        } finally {
            process.env.NODE_ENV = oldEnv;
            delete process.env.CAPTCHA_SECRET_KEY;
        }
    });

    it('quando ativo, deve permitir token válido de teste', async () => {
        const oldEnv = process.env.NODE_ENV;
        try {
            process.env.NODE_ENV = 'production';
            process.env.CAPTCHA_SECRET_KEY = 'secret-teste';

            const req = { body: { captcha_token: 'valid-test-captcha-token' }, headers: {} } as Request;
            const res = createMockRes();
            let nextCalled = false;
            const next: NextFunction = () => { nextCalled = true; };

            await captchaGuard(req, res, next);

            assert.strictEqual(nextCalled, true);
        } finally {
            process.env.NODE_ENV = oldEnv;
            delete process.env.CAPTCHA_SECRET_KEY;
        }
    });
});
