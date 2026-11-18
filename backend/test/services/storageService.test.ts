import { describe, it } from 'node:test';
import assert from 'node:assert';
import { validarMagicBytes, reprocessarESanitizarImagem } from '../../src/services/storageService.js';
import { AppError } from '../../src/utils/AppError.js';

describe('storageService - Validação de Magic Bytes e Reprocessamento', () => {
    describe('validarMagicBytes', () => {
        it('deve aceitar cabeçalho binário JPEG válido (FF D8 FF)', () => {
            const bufferJpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);
            const tipo = validarMagicBytes(bufferJpeg);
            assert.strictEqual(tipo, 'jpeg');
        });

        it('deve aceitar cabeçalho binário PNG válido (89 50 4E 47)', () => {
            const bufferPng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
            const tipo = validarMagicBytes(bufferPng);
            assert.strictEqual(tipo, 'png');
        });

        it('deve aceitar cabeçalho binário WebP válido (RIFF...WEBP)', () => {
            const bufferWebp = Buffer.concat([
                Buffer.from('RIFF', 'ascii'),
                Buffer.from([0x20, 0x00, 0x00, 0x00]),
                Buffer.from('WEBP', 'ascii')
            ]);
            const tipo = validarMagicBytes(bufferWebp);
            assert.strictEqual(tipo, 'webp');
        });

        it('deve rejeitar payload HTML disfarçado mesmo com extensão ou mime falso', () => {
            const fakeHtml = Buffer.from('<!DOCTYPE html><html><body><script>alert(1)</script></body></html>');
            assert.throws(() => {
                validarMagicBytes(fakeHtml);
            }, (err: any) => {
                return err instanceof AppError && err.statusCode === 400 && err.codigo === 'E_ARQUIVO_INVALIDO';
            });
        });

        it('deve rejeitar payload SVG com script', () => {
            const fakeSvg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
            assert.throws(() => {
                validarMagicBytes(fakeSvg);
            }, (err: any) => {
                return err instanceof AppError && err.statusCode === 400 && err.codigo === 'E_ARQUIVO_INVALIDO';
            });
        });

        it('deve rejeitar buffer vazio ou com menos de 12 bytes', () => {
            const bufferCurto = Buffer.from([0x01, 0x02]);
            assert.throws(() => {
                validarMagicBytes(bufferCurto);
            }, (err: any) => {
                return err instanceof AppError && err.statusCode === 400;
            });
        });

        it('deve rejeitar executáveis ou binários arbitrários (ex: MZ/PE do Windows)', () => {
            const fakeExe = Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00, 0x04, 0x00, 0x00, 0x00]);
            assert.throws(() => {
                validarMagicBytes(fakeExe);
            }, (err: any) => {
                return err instanceof AppError && err.statusCode === 400;
            });
        });
    });

    describe('reprocessarESanitizarImagem com Sharp', () => {
        it('deve reprocessar um PNG sintético e convertê-lo para formato WebP canônico', async () => {
            // Cria um buffer PNG mínimo de 1x1 pixel via Sharp
            const sharp = (await import('sharp')).default;
            const pngBuffer = await sharp({
                create: {
                    width: 10,
                    height: 10,
                    channels: 3,
                    background: { r: 255, g: 0, b: 0 }
                }
            }).png().toBuffer();

            const resultado = await reprocessarESanitizarImagem(pngBuffer);
            assert.ok(resultado.length > 0);

            // Verifica se o resultado é um WebP válido
            const riff = resultado.subarray(0, 4).toString('ascii');
            const webp = resultado.subarray(8, 12).toString('ascii');
            assert.strictEqual(riff, 'RIFF');
            assert.strictEqual(webp, 'WEBP');
        });

        it('deve rejeitar buffer corrompido que não possa ser decodificado', async () => {
            const bufferLixo = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00]);
            await assert.rejects(async () => {
                await reprocessarESanitizarImagem(bufferLixo);
            }, (err: any) => {
                return err instanceof AppError && err.statusCode === 400 && err.codigo === 'E_ARQUIVO_INVALIDO';
            });
        });
    });
});
