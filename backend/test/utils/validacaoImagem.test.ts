import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
    detectarTipoImagemReal,
    validarArquivoImagem
} from '../../src/utils/validacaoImagem.js';
import { AppError } from '../../src/utils/AppError.js';

describe('Validação de Imagens (Magic Numbers e Tamanho)', () => {
    // Magic numbers válidos
    const jpegValido = Buffer.concat([
        Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]),
        Buffer.alloc(100)
    ]);

    const pngValido = Buffer.concat([
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]),
        Buffer.alloc(100)
    ]);

    const webpValido = Buffer.concat([
        Buffer.from([0x52, 0x49, 0x46, 0x46]), // 'RIFF'
        Buffer.from([0x24, 0x00, 0x00, 0x00]), // 4 bytes de tamanho
        Buffer.from([0x57, 0x45, 0x42, 0x50]), // 'WEBP'
        Buffer.alloc(100)
    ]);

    describe('detectarTipoImagemReal', () => {
        it('deve identificar corretamente imagem JPEG pelo header binário', () => {
            const resultado = detectarTipoImagemReal(jpegValido);
            assert.strictEqual(resultado.valido, true);
            assert.strictEqual(resultado.mimeReal, 'image/jpeg');
            assert.strictEqual(resultado.extensaoRecomendada, '.jpg');
        });

        it('deve identificar corretamente imagem PNG pelo header binário', () => {
            const resultado = detectarTipoImagemReal(pngValido);
            assert.strictEqual(resultado.valido, true);
            assert.strictEqual(resultado.mimeReal, 'image/png');
            assert.strictEqual(resultado.extensaoRecomendada, '.png');
        });

        it('deve identificar corretamente imagem WEBP pelo header binário', () => {
            const resultado = detectarTipoImagemReal(webpValido);
            assert.strictEqual(resultado.valido, true);
            assert.strictEqual(resultado.mimeReal, 'image/webp');
            assert.strictEqual(resultado.extensaoRecomendada, '.webp');
        });

        it('deve retornar valido: false para arquivos com menos de 12 bytes', () => {
            const bufferPequeno = Buffer.from([0xff, 0xd8, 0xff]);
            const resultado = detectarTipoImagemReal(bufferPequeno);
            assert.strictEqual(resultado.valido, false);
            assert.strictEqual(resultado.mimeReal, null);
        });

        it('deve retornar valido: false para arquivos com formato desconhecido ou executáveis (ELF/PE/Bash)', () => {
            const scriptBash = Buffer.from('#!/bin/bash\necho "exploit"\n');
            assert.strictEqual(detectarTipoImagemReal(scriptBash).valido, false);

            const executavelPE = Buffer.from('MZ\x90\x00\x03\x00\x00\x00\x04\x00\x00\x00\xff\xff');
            assert.strictEqual(detectarTipoImagemReal(executavelPE).valido, false);

            const textoSimples = Buffer.from('{"nome": "teste", "payload": "invalido"}');
            assert.strictEqual(detectarTipoImagemReal(textoSimples).valido, false);
        });
    });

    describe('validarArquivoImagem', () => {
        const limiteMaximo = 10 * 1024 * 1024; // 10MB

        it('deve aprovar imagem JPEG válida com mime compatível', () => {
            const resultado = validarArquivoImagem(jpegValido, 'image/jpeg', limiteMaximo);
            assert.strictEqual(resultado.mimeReal, 'image/jpeg');
            assert.strictEqual(resultado.extensao, '.jpg');
        });

        it('deve aprovar imagem PNG válida com mime compatível', () => {
            const resultado = validarArquivoImagem(pngValido, 'image/png', limiteMaximo);
            assert.strictEqual(resultado.mimeReal, 'image/png');
            assert.strictEqual(resultado.extensao, '.png');
        });

        it('deve aprovar imagem WEBP válida com mime compatível', () => {
            const resultado = validarArquivoImagem(webpValido, 'image/webp', limiteMaximo);
            assert.strictEqual(resultado.mimeReal, 'image/webp');
            assert.strictEqual(resultado.extensao, '.webp');
        });

        it('deve rejeitar arquivo se o tamanho exceder o limite máximo', () => {
            const bufferEnorme = Buffer.alloc(11 * 1024 * 1024);
            assert.throws(
                () => validarArquivoImagem(bufferEnorme, 'image/jpeg', limiteMaximo),
                (err: any) => {
                    return err instanceof AppError &&
                        err.statusCode === 400 &&
                        err.message.includes('10MB');
                }
            );
        });

        it('deve rejeitar buffer vazio ou menor que o cabeçalho mínimo', () => {
            const bufferVazio = Buffer.alloc(4);
            assert.throws(
                () => validarArquivoImagem(bufferVazio, 'image/jpeg', limiteMaximo),
                (err: any) => {
                    return err instanceof AppError &&
                        err.statusCode === 400 &&
                        err.message.includes('corrompido');
                }
            );
        });

        it('deve rejeitar arquivo malicioso disfarçado (falso JPEG com conteúdo de script)', () => {
            const falsoJpeg = Buffer.from('GIF89a Fake Image Content That Is Not Really Jpeg');
            assert.throws(
                () => validarArquivoImagem(falsoJpeg, 'image/jpeg', limiteMaximo),
                (err: any) => {
                    return err instanceof AppError &&
                        err.statusCode === 400 &&
                        (err.message.includes('não corresponde a uma imagem válida') ||
                         err.message.includes('Assinatura binária incompatível'));
                }
            );
        });

        it('deve rejeitar quando o MIME declarado diverge gravemente do conteúdo binário real', () => {
            // Enviado como image/jpeg, mas o conteúdo binário real é PNG
            assert.throws(
                () => validarArquivoImagem(pngValido, 'image/jpeg', limiteMaximo),
                (err: any) => {
                    return err instanceof AppError &&
                        err.statusCode === 400 &&
                        err.message.includes('diverge do formato declarado');
                }
            );
        });
    });
});
