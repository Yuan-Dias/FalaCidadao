import { describe, it } from 'node:test';
import assert from 'node:assert';
import { validarCPF } from '../../src/services/cidadaoService.js';

describe('cidadaoService - Validação de CPF', () => {
    it('deve aceitar CPFs válidos com ou sem pontuação', () => {
        // CPFs matematicamente válidos pelo algoritmo Módulo 11
        assert.strictEqual(validarCPF('52998224725'), true);
        assert.strictEqual(validarCPF('529.982.247-25'), true);
    });

    it('deve rejeitar CPFs com dígitos verificadores incorretos', () => {
        assert.strictEqual(validarCPF('52998224720'), false);
        assert.strictEqual(validarCPF('12345678900'), false);
    });

    it('deve rejeitar CPFs com sequências de dígitos repetidos', () => {
        assert.strictEqual(validarCPF('00000000000'), false);
        assert.strictEqual(validarCPF('11111111111'), false);
        assert.strictEqual(validarCPF('222.222.222-22'), false);
        assert.strictEqual(validarCPF('99999999999'), false);
    });

    it('deve rejeitar CPFs com tamanho diferente de 11 dígitos', () => {
        assert.strictEqual(validarCPF('123'), false);
        assert.strictEqual(validarCPF('123456789012'), false);
        assert.strictEqual(validarCPF(''), false);
    });
});
