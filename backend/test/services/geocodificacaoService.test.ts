import { describe, it } from 'node:test';
import assert from 'node:assert';
import { obterChaveCache, geocodificarCoordenadas } from '../../src/services/geocodificacaoService.js';
import { AppError } from '../../src/utils/AppError.js';

describe('geocodificacaoService - Validação e Normalização de Coordenadas', () => {
    describe('obterChaveCache', () => {
        it('deve gerar chave formatada com 4 casas decimais para ~11m de precisão', () => {
            const chave = obterChaveCache(-23.550520, -46.633308);
            assert.strictEqual(chave, '-23.5505,-46.6333');
        });
    });

    describe('validação de limites geográficos em geocodificarCoordenadas', () => {
        it('deve rejeitar latitude fora do limite [-90, 90]', async () => {
            await assert.rejects(async () => {
                await geocodificarCoordenadas(95.123, -46.6333);
            }, (err: any) => {
                return err instanceof AppError && err.statusCode === 400 && err.codigo === 'E_COORDENADAS_INVALIDAS';
            });
        });

        it('deve rejeitar longitude fora do limite [-180, 180]', async () => {
            await assert.rejects(async () => {
                await geocodificarCoordenadas(-23.5505, 185.0);
            }, (err: any) => {
                return err instanceof AppError && err.statusCode === 400 && err.codigo === 'E_COORDENADAS_INVALIDAS';
            });
        });

        it('deve rejeitar coordenadas que não sejam números (NaN ou undefined)', async () => {
            await assert.rejects(async () => {
                await geocodificarCoordenadas(NaN, -46.6333);
            }, (err: any) => {
                return err instanceof AppError && err.statusCode === 400 && err.codigo === 'E_COORDENADAS_INVALIDAS';
            });
        });
    });
});
