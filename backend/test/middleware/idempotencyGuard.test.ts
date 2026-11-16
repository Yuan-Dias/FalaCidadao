import { describe, it } from 'node:test';
import assert from 'node:assert';
import type { Request, Response, NextFunction } from 'express';
import { idempotencyGuard } from '../../src/middleware/idempotencyGuard.js';

function createMockRes() {
    let statusCode = 200;
    let jsonBody: any = null;
    const headers: Record<string, any> = {};

    const res: any = {
        status: (code: number) => {
            statusCode = code;
            return res;
        },
        json: (body: any) => {
            jsonBody = body;
            return res;
        },
        setHeader: (name: string, value: any) => {
            headers[name] = value;
            return res;
        },
        getHeader: (name: string) => headers[name],
        getStatusCode: () => statusCode,
        getJson: () => jsonBody,
        getHeaders: () => headers,
    };
    return res;
}

describe('Middleware idempotencyGuard', () => {
    it('deve chamar next diretamente se o cabeçalho Idempotency-Key não estiver presente', async () => {
        const req = { headers: {} } as Request;
        const res = createMockRes();
        let nextCalled = false;
        const next: NextFunction = () => { nextCalled = true; };

        await idempotencyGuard(req, res, next);
        assert.strictEqual(nextCalled, true);
    });
});
