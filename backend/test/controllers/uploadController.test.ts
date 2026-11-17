import { describe, it } from 'node:test';
import assert from 'node:assert';
import type { Request, NextFunction } from 'express';
import { fazerUploadFoto } from '../../src/controllers/uploadController.js';
import { AppError } from '../../src/utils/AppError.js';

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

describe('uploadController', () => {
    it('deve rejeitar requisição que não seja multipart/form-data', async () => {
        const req = {
            headers: { 'content-type': 'application/json' },
            originalUrl: '/api/upload',
        } as unknown as Request;
        const res = createMockRes();
        let erroCapturado: any = null;
        const next: NextFunction = (err) => { erroCapturado = err; };

        await fazerUploadFoto(req, res, next);

        assert.ok(erroCapturado instanceof AppError);
        assert.strictEqual(erroCapturado.statusCode, 400);
        assert.strictEqual(erroCapturado.codigo, 'E_REQUISICAO_INVALIDA');
        assert.ok(erroCapturado.message.includes('multipart/form-data'));
    });
});
