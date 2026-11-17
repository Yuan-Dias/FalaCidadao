import { describe, it } from 'node:test';
import assert from 'node:assert';
import { cpfValido, formataCpf, mascararCpf } from '../src/utils/cpf.ts';

describe('Frontend - Validação e Formatação de CPF', () => {
    it('deve aceitar CPFs matematicamente válidos', () => {
        assert.strictEqual(cpfValido('52998224725'), true);
        assert.strictEqual(cpfValido('529.982.247-25'), true);
        assert.strictEqual(cpfValido('07677449506'), true);
    });

    it('deve rejeitar sequências de dígitos repetidos', () => {
        assert.strictEqual(cpfValido('11111111111'), false);
        assert.strictEqual(cpfValido('000.000.000-00'), false);
        assert.strictEqual(cpfValido('99999999999'), false);
    });

    it('deve rejeitar CPFs com dígitos verificadores incorretos', () => {
        assert.strictEqual(cpfValido('52998224720'), false);
        assert.strictEqual(cpfValido('12345678901'), false);
    });

    it('deve rejeitar CPFs com tamanho diferente de 11 dígitos', () => {
        assert.strictEqual(cpfValido('123'), false);
        assert.strictEqual(cpfValido('1234567890123'), false);
        assert.strictEqual(cpfValido(''), false);
    });

    it('deve formatar CPF corretamente com máscara', () => {
        assert.strictEqual(formataCpf('52998224725'), '529.982.247-25');
        assert.strictEqual(formataCpf('5299822'), '529.982.2');
    });

    it('deve mascarar CPF ocultando os primeiros 9 dígitos para privacidade', () => {
        assert.strictEqual(mascararCpf('52998224725'), '***.***.***-25');
        assert.strictEqual(mascararCpf('529.982.247-25'), '***.***.***-25');
        assert.strictEqual(mascararCpf('123'), '***.***.***-**');
    });
});
