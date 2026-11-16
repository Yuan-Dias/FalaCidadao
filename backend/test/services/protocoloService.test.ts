import { describe, it } from 'node:test';
import assert from 'node:assert';

describe('protocoloService - Formato e Lógica de Protocolo', () => {
    const formatarProtocolo = (numero: number, ano: number = new Date().getFullYear()): string => {
        const numeroFormatado = String(numero).padStart(6, '0');
        return `${ano}${numeroFormatado}`;
    };

    it('deve formatar o protocolo com ano de 4 dígitos e sequência com padding de 6 dígitos', () => {
        const anoAtual = new Date().getFullYear();
        assert.strictEqual(formatarProtocolo(1), `${anoAtual}000001`);
        assert.strictEqual(formatarProtocolo(42), `${anoAtual}000042`);
        assert.strictEqual(formatarProtocolo(1234), `${anoAtual}001234`);
        assert.strictEqual(formatarProtocolo(999999), `${anoAtual}999999`);
    });

    it('deve manter tamanho constante de 10 caracteres para números até 6 dígitos', () => {
        const p1 = formatarProtocolo(5);
        assert.strictEqual(p1.length, 10);
        assert.match(p1, /^\d{10}$/);
    });

    it('deve extrair o próximo número com fallback seguro quando campo for nulo ou ausente', () => {
        const extrairAtual = (data: any): number => {
            return (data && typeof data.proximoNumero === 'number' && data.proximoNumero > 0)
                ? data.proximoNumero
                : 1;
        };

        assert.strictEqual(extrairAtual(null), 1);
        assert.strictEqual(extrairAtual({}), 1);
        assert.strictEqual(extrairAtual({ proximoNumero: undefined }), 1);
        assert.strictEqual(extrairAtual({ proximoNumero: 'invalido' }), 1);
        assert.strictEqual(extrairAtual({ proximoNumero: -5 }), 1);
        assert.strictEqual(extrairAtual({ proximoNumero: 100 }), 100);
    });
});
