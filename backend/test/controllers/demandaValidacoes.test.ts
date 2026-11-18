import { describe, it } from 'node:test';
import assert from 'node:assert';
import type { Request, NextFunction } from 'express';
import { criarDemanda } from '../../src/controllers/demandaController.js';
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

describe('demandaController - Validações Estritas de Foto, Coordenadas e Endereço', () => {
    it('deve rejeitar demanda com endereço fictício ("Localização GPS...")', async () => {
        const req = {
            body: {
                cpf: '529.982.247-25',
                descricao: 'Buraco perigoso no asfalto',
                endereco: 'Localização GPS (-23.55050, -46.63330)',
                latitude: -23.5505,
                longitude: -46.6333,
                uploadToken: 'upl_fake-token-123',
            }
        } as Request;
        const res = createMockRes();
        let erroCapturado: any = null;
        const next: NextFunction = (err) => { erroCapturado = err; };

        await criarDemanda(req, res, next);

        assert.ok(erroCapturado instanceof AppError);
        assert.strictEqual(erroCapturado.statusCode, 400);
        assert.strictEqual(erroCapturado.codigo, 'E_GEOCODIFICACAO_FALHOU');
    });

    it('deve rejeitar demanda sem coordenadas geográficas (latitude/longitude ausentes ou nulas)', async () => {
        const req = {
            body: {
                cpf: '529.982.247-25',
                descricao: 'Lâmpada queimada no poste',
                endereco: 'Avenida Brasil, 1500, Centro',
                latitude: null,
                longitude: null,
                uploadToken: 'upl_fake-token-123',
            }
        } as Request;
        const res = createMockRes();
        let erroCapturado: any = null;
        const next: NextFunction = (err) => { erroCapturado = err; };

        await criarDemanda(req, res, next);

        assert.ok(erroCapturado instanceof AppError);
        assert.strictEqual(erroCapturado.statusCode, 400);
        assert.strictEqual(erroCapturado.codigo, 'E_COORDENADAS_OBRIGATORIAS');
    });

    it('deve rejeitar demanda com coordenadas fora dos limites globais', async () => {
        const req = {
            body: {
                cpf: '529.982.247-25',
                descricao: 'Vazamento de água na calçada',
                endereco: 'Rua das Flores, 123',
                latitude: 105.0, // Inválido (> 90)
                longitude: -46.6333,
                uploadToken: 'upl_fake-token-123',
            }
        } as Request;
        const res = createMockRes();
        let erroCapturado: any = null;
        const next: NextFunction = (err) => { erroCapturado = err; };

        await criarDemanda(req, res, next);

        assert.ok(erroCapturado instanceof AppError);
        assert.strictEqual(erroCapturado.statusCode, 400);
        assert.strictEqual(erroCapturado.codigo, 'E_COORDENADAS_INVALIDAS');
    });

    it('deve rejeitar demanda sem fotografia (sem uploadToken e sem fotoUrl)', async () => {
        const req = {
            body: {
                cpf: '529.982.247-25',
                descricao: 'Lixo acumulado em terreno baldio',
                endereco: 'Rua Principal, 45, Bairro Novo',
                latitude: -23.5505,
                longitude: -46.6333,
            }
        } as Request;
        const res = createMockRes();
        let erroCapturado: any = null;
        const next: NextFunction = (err) => { erroCapturado = err; };

        await criarDemanda(req, res, next);

        assert.ok(erroCapturado instanceof AppError);
        assert.strictEqual(erroCapturado.statusCode, 400);
        assert.strictEqual(erroCapturado.codigo, 'E_FOTO_OBRIGATORIA');
    });

    it('deve rejeitar demanda com URL externa não autorizada em fotoUrl', async () => {
        const req = {
            body: {
                cpf: '529.982.247-25',
                descricao: 'Fio caído de poste',
                endereco: 'Rua Nova, 100',
                latitude: -23.5505,
                longitude: -46.6333,
                fotoUrl: 'http://malicious-external-site.com/exploit.jpg',
            }
        } as Request;
        const res = createMockRes();
        let erroCapturado: any = null;
        const next: NextFunction = (err) => { erroCapturado = err; };

        await criarDemanda(req, res, next);

        assert.ok(erroCapturado instanceof AppError);
        assert.strictEqual(erroCapturado.statusCode, 400);
        assert.strictEqual(erroCapturado.codigo, 'E_ARQUIVO_INVALIDO');
    });

    it('deve rejeitar demanda com descrição muito curta (< 5 caracteres)', async () => {
        const req = {
            body: {
                cpf: '529.982.247-25',
                descricao: 'rua',
                endereco: 'Rua das Palmeiras, 200',
                latitude: -23.5505,
                longitude: -46.6333,
                uploadToken: 'upl_fake-token-123',
            }
        } as Request;
        const res = createMockRes();
        let erroCapturado: any = null;
        const next: NextFunction = (err) => { erroCapturado = err; };

        await criarDemanda(req, res, next);

        assert.ok(erroCapturado instanceof AppError);
        assert.strictEqual(erroCapturado.statusCode, 400);
        assert.strictEqual(erroCapturado.codigo, 'E_DESCRICAO_OBRIGATORIA');
    });

    it('deve rejeitar demanda com descrição excedendo 500 caracteres (limite contratual NC-08)', async () => {
        const req = {
            body: {
                cpf: '529.982.247-25',
                descricao: 'A'.repeat(501),
                endereco: 'Rua das Palmeiras, 200',
                latitude: -23.5505,
                longitude: -46.6333,
                uploadToken: 'upl_fake-token-123',
            }
        } as Request;
        const res = createMockRes();
        let erroCapturado: any = null;
        const next: NextFunction = (err) => { erroCapturado = err; };

        await criarDemanda(req, res, next);

        assert.ok(erroCapturado instanceof AppError);
        assert.strictEqual(erroCapturado.statusCode, 400);
        assert.strictEqual(erroCapturado.codigo, 'E_DESCRICAO_OBRIGATORIA');
    });

    it('deve rejeitar demanda quando precisão do GPS for superior a 200m (NC-01 / Seção 7)', async () => {
        const req = {
            body: {
                cpf: '529.982.247-25',
                descricao: 'Buraco no meio da via pública',
                endereco: 'Rua das Palmeiras, 200',
                latitude: -23.5505,
                longitude: -46.6333,
                precisao: 250, // Inválido (> 200m)
                uploadToken: 'upl_fake-token-123',
            }
        } as Request;
        const res = createMockRes();
        let erroCapturado: any = null;
        const next: NextFunction = (err) => { erroCapturado = err; };

        await criarDemanda(req, res, next);

        assert.ok(erroCapturado instanceof AppError);
        assert.strictEqual(erroCapturado.statusCode, 400);
        assert.strictEqual(erroCapturado.codigo, 'E_PRECISAO_INSUFICIENTE');
    });

    it('deve rejeitar valor de precisão GPS inválido (negativo, NaN ou não numérico)', async () => {
        const req = {
            body: {
                cpf: '529.982.247-25',
                descricao: 'Vazamento de esgoto a céu aberto',
                endereco: 'Rua das Palmeiras, 200',
                latitude: -23.5505,
                longitude: -46.6333,
                precisao: -15, // Inválido
                uploadToken: 'upl_fake-token-123',
            }
        } as Request;
        const res = createMockRes();
        let erroCapturado: any = null;
        const next: NextFunction = (err) => { erroCapturado = err; };

        await criarDemanda(req, res, next);

        assert.ok(erroCapturado instanceof AppError);
        assert.strictEqual(erroCapturado.statusCode, 400);
        assert.strictEqual(erroCapturado.codigo, 'E_COORDENADAS_INVALIDAS');
    });

    describe('NC-01 - Validação de geoToken no Controller', () => {
        it('deve rejeitar demanda sem geoToken no body HTTP', async () => {
            const req = {
                body: {
                    cpf: '529.982.247-25',
                    descricao: 'Falta de iluminação na praça',
                    latitude: -23.5505,
                    longitude: -46.6333,
                    uploadToken: 'upl_fake-token-123',
                }
            } as Request;
            const res = createMockRes();
            let erroCapturado: any = null;
            const next: NextFunction = (err) => { erroCapturado = err; };

            await criarDemanda(req, res, next);

            assert.ok(erroCapturado instanceof AppError);
            assert.strictEqual(erroCapturado.statusCode, 400);
            assert.strictEqual(erroCapturado.codigo, 'E_GEOCODIFICACAO_FALHOU');
        });

        it('deve rejeitar demanda com geoToken null no body HTTP', async () => {
            const req = {
                body: {
                    cpf: '529.982.247-25',
                    descricao: 'Falta de iluminação na praça',
                    latitude: -23.5505,
                    longitude: -46.6333,
                    uploadToken: 'upl_fake-token-123',
                    geoToken: null,
                }
            } as Request;
            const res = createMockRes();
            let erroCapturado: any = null;
            const next: NextFunction = (err) => { erroCapturado = err; };

            await criarDemanda(req, res, next);

            assert.ok(erroCapturado instanceof AppError);
            assert.strictEqual(erroCapturado.statusCode, 400);
            assert.strictEqual(erroCapturado.codigo, 'E_GEOCODIFICACAO_FALHOU');
        });

        it('deve rejeitar demanda com geoToken vazio ou contendo apenas espaços', async () => {
            const req = {
                body: {
                    cpf: '529.982.247-25',
                    descricao: 'Falta de iluminação na praça',
                    latitude: -23.5505,
                    longitude: -46.6333,
                    uploadToken: 'upl_fake-token-123',
                    geoToken: '    ',
                }
            } as Request;
            const res = createMockRes();
            let erroCapturado: any = null;
            const next: NextFunction = (err) => { erroCapturado = err; };

            await criarDemanda(req, res, next);

            assert.ok(erroCapturado instanceof AppError);
            assert.strictEqual(erroCapturado.statusCode, 400);
            assert.strictEqual(erroCapturado.codigo, 'E_GEOCODIFICACAO_FALHOU');
        });

        it('deve rejeitar demanda com endereço digitado/forjado no body mas sem geoToken', async () => {
            const req = {
                body: {
                    cpf: '529.982.247-25',
                    descricao: 'Falta de iluminação na praça',
                    endereco: 'Avenida Forjada Pelo Cliente, 500',
                    latitude: -23.5505,
                    longitude: -46.6333,
                    uploadToken: 'upl_fake-token-123',
                }
            } as Request;
            const res = createMockRes();
            let erroCapturado: any = null;
            const next: NextFunction = (err) => { erroCapturado = err; };

            await criarDemanda(req, res, next);

            assert.ok(erroCapturado instanceof AppError);
            assert.strictEqual(erroCapturado.statusCode, 400);
            assert.strictEqual(erroCapturado.codigo, 'E_GEOCODIFICACAO_FALHOU');
        });
    });
});
