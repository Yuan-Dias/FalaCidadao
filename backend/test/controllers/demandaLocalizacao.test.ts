import { describe, it } from 'node:test';
import assert from 'node:assert';
import type { Request, Response, NextFunction } from 'express';
import { criarDemanda, sanitizarDemandaParaCidadao, tratarBairro } from '../../src/controllers/demandaController.js';
import { AppError } from '../../src/utils/AppError.js';
import type { Demanda } from '../../src/models/demandaModel.js';

function createMockRes() {
    let statusCode = 200;
    let jsonBody: any = null;
    const headers = new Map<string, string>();
    const res: any = {
        setHeader(name: string, value: string) {
            headers.set(name.toLowerCase(), value);
            return res;
        },
        getHeader: (name: string) => headers.get(name.toLowerCase()),
        status(code: number) {
            statusCode = code;
            return res;
        },
        json(data: any) {
            jsonBody = data;
            return res;
        },
        getStatusCode: () => statusCode,
        getJson: () => jsonBody,
    };
    return res;
}

describe('Controle de Localização e Endereço de Demandas (Backend)', () => {
    describe('Validação de Coordenadas e Precisão em criarDemanda', () => {
        it('deve rejeitar requisição com latitude mas sem longitude', async () => {
            const req = {
                body: {
                    cpf: '529.982.247-25',
                    descricao: 'Bueiro quebrado',
                    latitude: -16.3721
                }
            } as Request;
            const res = createMockRes();
            let erroCapturado: any = null;
            const next: NextFunction = (err) => { erroCapturado = err; };

            await criarDemanda(req, res, next);

            assert.ok(erroCapturado instanceof AppError);
            assert.strictEqual(erroCapturado.statusCode, 400);
            assert.strictEqual(erroCapturado.codigo, 'E_COORDENADAS_INVALIDAS');
            assert.match(erroCapturado.message, /juntas/);
        });

        it('deve rejeitar requisição com longitude mas sem latitude', async () => {
            const req = {
                body: {
                    cpf: '529.982.247-25',
                    descricao: 'Bueiro quebrado',
                    longitude: -39.5756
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

        it('deve rejeitar coordenadas fora dos limites geográficos globais', async () => {
            const req1 = {
                body: {
                    cpf: '529.982.247-25',
                    descricao: 'Poste torto',
                    latitude: 95.0, // > 90
                    longitude: -39.5756
                }
            } as Request;
            const res1 = createMockRes();
            let erro1: any = null;
            await criarDemanda(req1, res1, (err) => { erro1 = err; });

            assert.ok(erro1 instanceof AppError);
            assert.strictEqual(erro1.statusCode, 400);
            assert.strictEqual(erro1.codigo, 'E_COORDENADAS_INVALIDAS');

            const req2 = {
                body: {
                    cpf: '529.982.247-25',
                    descricao: 'Poste torto',
                    latitude: -16.3721,
                    longitude: -195.0 // < -180
                }
            } as Request;
            const res2 = createMockRes();
            let erro2: any = null;
            await criarDemanda(req2, res2, (err) => { erro2 = err; });

            assert.ok(erro2 instanceof AppError);
            assert.strictEqual(erro2.statusCode, 400);
            assert.strictEqual(erro2.codigo, 'E_COORDENADAS_INVALIDAS');
        });

        it('deve rejeitar precisão (accuracy) negativa ou inválida', async () => {
            const req = {
                body: {
                    cpf: '529.982.247-25',
                    descricao: 'Poste torto',
                    latitude: -16.3721,
                    longitude: -39.5756,
                    accuracy: -5
                }
            } as Request;
            const res = createMockRes();
            let erro: any = null;
            await criarDemanda(req, res, (err) => { erro = err; });

            assert.ok(erro instanceof AppError);
            assert.strictEqual(erro.statusCode, 400);
            assert.strictEqual(erro.codigo, 'E_COORDENADAS_INVALIDAS');
        });

        it('deve rejeitar endereço quando o tipo não for string', async () => {
            const req = {
                body: {
                    cpf: '529.982.247-25',
                    descricao: 'Poste torto',
                    endereco: 12345
                }
            } as Request;
            const res = createMockRes();
            let erro: any = null;
            await criarDemanda(req, res, (err) => { erro = err; });

            assert.ok(erro instanceof AppError);
            assert.strictEqual(erro.statusCode, 400);
            assert.strictEqual(erro.codigo, 'E_REQUISICAO_INVALIDA');
        });
    });

    describe('Sanitização e Contratos para o Cidadão', () => {
        it('deve preservar coordenadas, precisão e origem_endereco no retorno sanitizado', () => {
            const demanda: Demanda = {
                id: 'dem-001',
                protocolo: '2026-000001',
                cpf_hash: 'hash123',
                descricao: 'Buraco na rua',
                endereco: 'Rua das Flores, 120',
                origem_endereco: 'geocodificacao',
                fotoUrl: 'https://storage/foto.jpg',
                latitude: -16.3721,
                longitude: -39.5756,
                accuracy: 14.8,
                setor: 'Infraestrutura',
                status: 'PENDENTE',
                data_criacao: '2026-11-20T10:00:00.000Z'
            };

            const sanitizada = sanitizarDemandaParaCidadao(demanda, '529.982.247-25');

            assert.strictEqual(sanitizada.endereco, 'Rua das Flores, 120');
            assert.strictEqual(sanitizada.origem_endereco, 'geocodificacao');
            assert.strictEqual(sanitizada.latitude, -16.3721);
            assert.strictEqual(sanitizada.longitude, -39.5756);
            assert.strictEqual(sanitizada.accuracy, 14.8);
            assert.strictEqual(sanitizada.cpf, '***.***.***-25');
        });

        it('deve retornar null para campos ausentes em demandas legadas sem falhar', () => {
            const demandaLegada: Demanda = {
                id: 'dem-legada',
                protocolo: '2025-999999',
                cpf_hash: 'hash999',
                descricao: 'Demanda antiga sem geolocalização',
                endereco: null,
                fotoUrl: null,
                latitude: null,
                longitude: null,
                setor: null,
                status: 'CONCLUIDA',
                data_criacao: '2025-01-10T08:00:00.000Z'
            };

            const sanitizada = sanitizarDemandaParaCidadao(demandaLegada);

            assert.strictEqual(sanitizada.endereco, null);
            assert.strictEqual(sanitizada.origem_endereco, null);
            assert.strictEqual(sanitizada.latitude, null);
            assert.strictEqual(sanitizada.longitude, null);
            assert.strictEqual(sanitizada.accuracy, null);
        });
    });
});

describe('tratarBairro (bairro da demanda)', () => {
    it('apara, junta espaços e limita a 80 caracteres', () => {
        assert.strictEqual(tratarBairro('  URBIS   II '), 'URBIS II');
        assert.strictEqual(tratarBairro('x'.repeat(100))?.length, 80);
    });
    it('ausente ou vazio vira null', () => {
        assert.strictEqual(tratarBairro(undefined), null);
        assert.strictEqual(tratarBairro(null), null);
        assert.strictEqual(tratarBairro('   '), null);
    });
    it('criarDemanda recusa bairro que não é texto, antes de gravar', async () => {
        const req = { body: { cpf: '529.982.247-25', descricao: 'Poste apagado', bairro: 123 } } as Request;
        let erroCapturado: any = null;
        await criarDemanda(req, createMockRes(), (err) => { erroCapturado = err; });
        assert.ok(erroCapturado instanceof AppError);
        assert.strictEqual(erroCapturado.statusCode, 400);
        assert.strictEqual(erroCapturado.codigo, 'E_REQUISICAO_INVALIDA');
    });
});
