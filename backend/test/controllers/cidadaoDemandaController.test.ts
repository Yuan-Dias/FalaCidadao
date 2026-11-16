import { describe, it } from 'node:test';
import assert from 'node:assert';
import type { Request, Response, NextFunction } from 'express';
import {
    consultarDemandasResumo,
    obterDetalheDemanda
} from '../../src/controllers/cidadaoDemandaController.js';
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

describe('cidadaoDemandaController - Nível 1 e Nível 2 de Consulta', () => {
    describe('consultarDemandasResumo (Nível 1)', () => {
        it('deve rejeitar requisição sem CPF', async () => {
            const req = { body: {} } as Request;
            const res = createMockRes();
            let erroCapturado: any = null;
            const next: NextFunction = (err) => { erroCapturado = err; };

            await consultarDemandasResumo(req, res, next);

            assert.ok(erroCapturado instanceof AppError);
            assert.strictEqual(erroCapturado.statusCode, 400);
            assert.strictEqual(erroCapturado.codigo, 'E_CPF_OBRIGATORIO');
        });

        it('deve rejeitar requisição com CPF inválido', async () => {
            const req = { body: { cpf: '12345678900' } } as Request;
            const res = createMockRes();
            let erroCapturado: any = null;
            const next: NextFunction = (err) => { erroCapturado = err; };

            await consultarDemandasResumo(req, res, next);

            assert.ok(erroCapturado instanceof AppError);
            assert.strictEqual(erroCapturado.statusCode, 400);
            assert.strictEqual(erroCapturado.codigo, 'E_CPF_INVALIDO');
        });
    });

    describe('obterDetalheDemanda (Nível 2)', () => {
        it('deve rejeitar requisição sem protocolo', async () => {
            const req = { body: { cpf: '529.982.247-25' }, socket: {}, headers: {} } as unknown as Request;
            const res = createMockRes();
            let erroCapturado: any = null;
            const next: NextFunction = (err) => { erroCapturado = err; };

            await obterDetalheDemanda(req, res, next);

            assert.ok(erroCapturado instanceof AppError);
            assert.strictEqual(erroCapturado.statusCode, 400);
            assert.strictEqual(erroCapturado.codigo, 'E_REQUISICAO_INVALIDA');
        });

        it('deve rejeitar requisição sem CPF', async () => {
            const req = { body: { protocolo: '2026-000001' }, socket: {}, headers: {} } as unknown as Request;
            const res = createMockRes();
            let erroCapturado: any = null;
            const next: NextFunction = (err) => { erroCapturado = err; };

            await obterDetalheDemanda(req, res, next);

            assert.ok(erroCapturado instanceof AppError);
            assert.strictEqual(erroCapturado.statusCode, 400);
            assert.strictEqual(erroCapturado.codigo, 'E_CPF_OBRIGATORIO');
        });

        it('deve rejeitar requisição com CPF inválido', async () => {
            const req = { body: { protocolo: '2026-000001', cpf: '00000000000' }, socket: {}, headers: {} } as unknown as Request;
            const res = createMockRes();
            let erroCapturado: any = null;
            const next: NextFunction = (err) => { erroCapturado = err; };

            await obterDetalheDemanda(req, res, next);

            assert.ok(erroCapturado instanceof AppError);
            assert.strictEqual(erroCapturado.statusCode, 400);
            assert.strictEqual(erroCapturado.codigo, 'E_CPF_INVALIDO');
        });
    });
});
