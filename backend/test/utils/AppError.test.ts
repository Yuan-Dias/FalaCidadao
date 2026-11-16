import { describe, it } from 'node:test';
import assert from 'node:assert';
import { AppError } from '../../src/utils/AppError.js';

describe('AppError - Tratamento de Erros Operacionais', () => {
    it('deve instanciar com statusCode e mensagem corretos', () => {
        const erro = new AppError('CPF inválido.', 400);

        assert.strictEqual(erro.message, 'CPF inválido.');
        assert.strictEqual(erro.statusCode, 400);
        assert.strictEqual(erro.isOperational, true);
        assert.strictEqual(erro instanceof Error, true);
        assert.strictEqual(erro instanceof AppError, true);
    });

    it('deve permitir definir isOperational como false para falhas graves', () => {
        const erro = new AppError('Falha de infraestrutura', 500, false);

        assert.strictEqual(erro.statusCode, 500);
        assert.strictEqual(erro.isOperational, false);
    });

    it('deve capturar stack trace adequado', () => {
        const erro = new AppError('Teste de stack', 500);
        assert.ok(typeof erro.stack === 'string');
        assert.ok(erro.stack.includes('AppError.test.ts'));
    });
});
