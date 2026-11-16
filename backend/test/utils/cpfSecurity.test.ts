import { describe, it } from 'node:test';
import assert from 'node:assert';
import { gerarCpfHash, normalizarCpf } from '../../src/utils/cpfHash.js';
import { cifrarCpf, decifrarCpf } from '../../src/utils/cpfCifra.js';

describe('Módulo de Segurança de CPF - Hash e Cifra', () => {
    const cpfValido1 = '529.982.247-25';
    const cpfValido2 = '111.444.777-35';

    it('normalizarCpf deve remover pontuações e manter apenas dígitos', () => {
        assert.strictEqual(normalizarCpf(cpfValido1), '52998224725');
        assert.strictEqual(normalizarCpf(' 529-982.247/25 '), '52998224725');
    });

    it('gerarCpfHash deve ser determinístico e produzir mesmo hash para CPF com ou sem máscara', () => {
        const hash1 = gerarCpfHash(cpfValido1);
        const hash2 = gerarCpfHash('52998224725');
        assert.strictEqual(hash1, hash2);
        assert.strictEqual(typeof hash1, 'string');
        assert.strictEqual(hash1.length, 64); // SHA-256 hex é 64 caracteres
    });

    it('gerarCpfHash deve produzir hashes diferentes para CPFs distintos', () => {
        const hash1 = gerarCpfHash(cpfValido1);
        const hash2 = gerarCpfHash(cpfValido2);
        assert.notStrictEqual(hash1, hash2);
    });

    it('cifrarCpf e decifrarCpf deve recuperar o CPF original exatamente', () => {
        const cifrado = cifrarCpf(cpfValido1);
        assert.strictEqual(typeof cifrado, 'string');
        assert.ok(cifrado.includes(':'), 'Deve conter delimitador de IV:Tag:Ciphertext');

        const decifrado = decifrarCpf(cifrado);
        assert.strictEqual(decifrado, '52998224725');
    });

    it('cifrarCpf deve gerar saídas diferentes (IV aleatório) para a mesma entrada', () => {
        const cifrado1 = cifrarCpf(cpfValido1);
        const cifrado2 = cifrarCpf(cpfValido1);
        assert.notStrictEqual(cifrado1, cifrado2);

        // Ambas devem decifrar com sucesso para o mesmo valor
        assert.strictEqual(decifrarCpf(cifrado1), decifrarCpf(cifrado2));
    });

    it('decifrarCpf deve lançar erro se o payload for adulterado ou inválido', () => {
        assert.throws(() => {
            decifrarCpf('payload-invalido-sem-formato');
        }, /Formato de carga cifrada inválido/);

        const cifradoValido = cifrarCpf(cpfValido1);
        const partes = cifradoValido.split(':');
        // Corrompe o ciphertext
        const adulterado = `${partes[0]}:${partes[1]}:deadbeef`;
        assert.throws(() => {
            decifrarCpf(adulterado);
        });
    });
});
