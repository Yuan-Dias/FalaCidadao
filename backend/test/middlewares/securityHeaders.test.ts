import { describe, it } from 'node:test';
import assert from 'node:assert';
import { securityHeaders } from '../../src/middlewares/securityHeaders.js';
import { mascararCpf } from '../../src/utils/cpfHash.js';

describe('Segurança e LGPD (Fase 5 - Robustez)', () => {
    it('deve aplicar cabeçalhos de segurança HTTP na resposta', () => {
        const headers: Record<string, string> = {};
        const mockReq = {} as any;
        const mockRes = {
            setHeader: (key: string, value: string) => {
                headers[key.toLowerCase()] = value;
            }
        } as any;

        let nextChamado = false;
        securityHeaders(mockReq, mockRes, () => {
            nextChamado = true;
        });

        assert.strictEqual(nextChamado, true);
        assert.strictEqual(headers['x-content-type-options'], 'nosniff');
        assert.strictEqual(headers['x-frame-options'], 'DENY');
        assert.strictEqual(headers['x-xss-protection'], '0');
        assert.strictEqual(headers['referrer-policy'], 'strict-origin-when-cross-origin');
        assert.ok(headers['permissions-policy']);
    });

    it('mascararCpf deve ocultar os 9 primeiros dígitos do CPF preservando os 2 dígitos verificadores', () => {
        const cpf = '12345678909';
        const mascarado = mascararCpf(cpf);
        assert.strictEqual(mascarado, '***.***.***-09');

        const cpfFormatado = '123.456.789-09';
        const mascarado2 = mascararCpf(cpfFormatado);
        assert.strictEqual(mascarado2, '***.***.***-09');

        const cpfInvalido = '123';
        const mascaradoInvalido = mascararCpf(cpfInvalido);
        assert.strictEqual(mascaradoInvalido, '***.***.***-**');
    });
});
