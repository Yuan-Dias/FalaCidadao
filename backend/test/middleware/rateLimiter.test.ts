import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert';
import type { Request, Response, NextFunction } from 'express';
import { limitadorIp, limitadorCpf, resetRateLimitStores } from '../../src/middleware/rateLimiter.js';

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

describe('Middlewares de Rate Limiting', () => {
    beforeEach(() => {
        resetRateLimitStores();
        process.env.ENABLE_RATE_LIMIT_IN_TEST = 'true';
    });

    it('limitadorIp deve permitir até 30 requisições e bloquear na 31ª com 429', () => {
        const ip = '192.168.1.100';
        let blocked = false;

        for (let i = 1; i <= 31; i++) {
            const req = { ip, socket: {} } as unknown as Request;
            const res = createMockRes();
            let nextCalled = false;
            const next: NextFunction = () => { nextCalled = true; };

            limitadorIp(req, res, next);

            if (i <= 30) {
                assert.strictEqual(nextCalled, true, `Requisição ${i} deveria ter passado.`);
                assert.strictEqual(res.getStatusCode(), 200);
            } else {
                assert.strictEqual(nextCalled, false, 'Requisição 31 deveria ser bloqueada.');
                assert.strictEqual(res.getStatusCode(), 429);
                assert.strictEqual(res.getJson()?.codigo, 'E_RATE_LIMIT');
                blocked = true;
            }
        }

        assert.strictEqual(blocked, true);
    });

    it('limitadorCpf deve permitir até 10 consultas por CPF e bloquear na 11ª com 429', () => {
        const cpf = '529.982.247-25';
        let blocked = false;

        for (let i = 1; i <= 11; i++) {
            const req = { body: { cpf } } as unknown as Request;
            const res = createMockRes();
            let nextCalled = false;
            const next: NextFunction = () => { nextCalled = true; };

            limitadorCpf(req, res, next);

            if (i <= 10) {
                assert.strictEqual(nextCalled, true, `Consulta ${i} deveria ter passado.`);
                assert.strictEqual(res.getStatusCode(), 200);
            } else {
                assert.strictEqual(nextCalled, false, 'Consulta 11 deveria ser bloqueada.');
                assert.strictEqual(res.getStatusCode(), 429);
                assert.strictEqual(res.getJson()?.codigo, 'E_RATE_LIMIT');
                blocked = true;
            }
        }

        assert.strictEqual(blocked, true);
    });
});
