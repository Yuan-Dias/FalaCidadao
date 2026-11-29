import { describe, it } from 'node:test';
import assert from 'node:assert';
import type { Request, Response, NextFunction } from 'express';
import { criarDemanda, buscarDemanda, listarDemandas } from '../../src/controllers/demandaController.js';
import { registrarCidadao } from '../../src/controllers/cidadaoController.js';
import { login, recuperarSenha } from '../../src/controllers/authController.js';
import {
    editarDemanda,
    obterDemanda,
    obterHistoricoDemandaAdmin
} from '../../src/controllers/adminDemandaController.js';
import { normalizarStatus, VARIACOES_STATUS } from '../../src/utils/statusDemanda.js';
import {
    obterPostagemPorId,
    criarPostagem,
    atualizarPostagem
} from '../../src/controllers/postagemController.js';
import { authMiddleware } from '../../src/middleware/authMiddleware.js';
import { errorHandler } from '../../src/middleware/errorHandler.js';
import { AppError } from '../../src/utils/AppError.js';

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

describe('Controllers & Middlewares - Contratos de Validação e Segurança', () => {
    describe('demandaController', () => {
        it('criarDemanda deve rejeitar requisição sem CPF ou Descrição', async () => {
            const req = { body: {} } as Request;
            const res = createMockRes();
            let erroCapturado: any = null;
            const next: NextFunction = (err) => { erroCapturado = err; };

            await criarDemanda(req, res, next);

            assert.ok(erroCapturado instanceof AppError);
            assert.strictEqual(erroCapturado.statusCode, 400);
            assert.strictEqual(erroCapturado.message, 'CPF e Descrição são obrigatórios.');
        });

        it('criarDemanda deve rejeitar requisição com CPF inválido', async () => {
            const req = {
                body: { cpf: '12345678900', descricao: 'Poste com lâmpada apagada' }
            } as Request;
            const res = createMockRes();
            let erroCapturado: any = null;
            const next: NextFunction = (err) => { erroCapturado = err; };

            await criarDemanda(req, res, next);

            assert.ok(erroCapturado instanceof AppError);
            assert.strictEqual(erroCapturado.statusCode, 400);
            assert.strictEqual(erroCapturado.message, 'CPF inválido.');
        });

        it('buscarDemanda deve exigir protocolo válido e CPF/UUID', async () => {
            const req = { params: { protocolo: '' }, query: {} } as unknown as Request;
            const res = createMockRes();
            let erroCapturado: any = null;
            const next: NextFunction = (err) => { erroCapturado = err; };

            await buscarDemanda(req, res, next);

            assert.ok(erroCapturado instanceof AppError);
            assert.strictEqual(erroCapturado.statusCode, 400);
            assert.strictEqual(erroCapturado.message, 'Protocolo é obrigatório e deve ser uma string.');
        });

        it('listarDemandas deve exigir CPF ou UUID na query', async () => {
            const req = { query: {} } as Request;
            const res = createMockRes();
            let erroCapturado: any = null;
            const next: NextFunction = (err) => { erroCapturado = err; };

            await listarDemandas(req, res, next);

            assert.ok(erroCapturado instanceof AppError);
            assert.strictEqual(erroCapturado.statusCode, 400);
            assert.strictEqual(erroCapturado.message, 'CPF ou UUID são obrigatórios.');
        });
    });

    describe('cidadaoController', () => {
        it('registrarCidadao deve rejeitar requisição sem CPF', async () => {
            const req = { body: {} } as Request;
            const res = createMockRes();
            let erroCapturado: any = null;
            const next: NextFunction = (err) => { erroCapturado = err; };

            await registrarCidadao(req, res, next);

            assert.ok(erroCapturado instanceof AppError);
            assert.strictEqual(erroCapturado.statusCode, 400);
            assert.strictEqual(erroCapturado.message, 'CPF é obrigatório.');
        });

        it('registrarCidadao deve rejeitar CPF com formato ou dígitos inválidos', async () => {
            const req = { body: { cpf: '000.000.000-00' } } as Request;
            const res = createMockRes();
            let erroCapturado: any = null;
            const next: NextFunction = (err) => { erroCapturado = err; };

            await registrarCidadao(req, res, next);

            assert.ok(erroCapturado instanceof AppError);
            assert.strictEqual(erroCapturado.statusCode, 400);
            assert.strictEqual(erroCapturado.message, 'CPF inválido.');
        });
    });

    describe('authController', () => {
        it('login deve rejeitar requisição sem email ou senha', async () => {
            const req = { body: {} } as Request;
            const res = createMockRes();
            let erroCapturado: any = null;
            const next: NextFunction = (err) => { erroCapturado = err; };

            await login(req, res, next);

            assert.ok(erroCapturado instanceof AppError);
            assert.strictEqual(erroCapturado.statusCode, 400);
            assert.strictEqual(erroCapturado.message, 'E-mail e senha são obrigatórios.');
        });

        it('login com credenciais válidas deve retornar 200 e token JWT', async () => {
            const originalFetch = globalThis.fetch;
            globalThis.fetch = async () => ({
                json: async () => ({
                    idToken: 'token-jwt-valido-123',
                    refreshToken: 'refresh-de-teste',
                    expiresIn: '3600'
                })
            }) as any;

            try {
                const req = { body: { email: 'gestor@prefeitura.ba.gov.br', senha: '123' } } as Request;
                const res = createMockRes();
                let erroCapturado: any = null;
                const next: NextFunction = (err) => { erroCapturado = err; };

                await login(req, res, next);

                assert.strictEqual(erroCapturado, null);
                assert.strictEqual(res.getStatusCode(), 200);
                assert.deepStrictEqual(res.getJson(), {
                    sucesso: true,
                    token: 'token-jwt-valido-123',
                    refreshToken: 'refresh-de-teste',
                    expiresIn: 3600
                });
                assert.strictEqual(res.getHeader('Cache-Control'), 'no-store');
            } finally {
                globalThis.fetch = originalFetch;
            }
        });

        it('login com credenciais inválidas deve retornar 401', async () => {
            const originalFetch = globalThis.fetch;
            globalThis.fetch = async () => ({
                json: async () => ({ error: { message: 'INVALID_PASSWORD' } })
            }) as any;

            try {
                const req = { body: { email: 'gestor@prefeitura.ba.gov.br', senha: 'errada' } } as Request;
                const res = createMockRes();
                let erroCapturado: any = null;
                const next: NextFunction = (err) => { erroCapturado = err; };

                await login(req, res, next);

                assert.ok(erroCapturado instanceof AppError);
                assert.strictEqual(erroCapturado.statusCode, 401);
                assert.strictEqual(erroCapturado.message, 'Credenciais inválidas.');
            } finally {
                globalThis.fetch = originalFetch;
            }
        });

        it('recuperarSenha deve rejeitar requisição sem email', async () => {
            const req = { body: {} } as Request;
            const res = createMockRes();
            let erroCapturado: any = null;
            const next: NextFunction = (err) => { erroCapturado = err; };

            await recuperarSenha(req, res, next);

            assert.ok(erroCapturado instanceof AppError);
            assert.strictEqual(erroCapturado.statusCode, 400);
            assert.strictEqual(erroCapturado.message, 'E-mail válido é obrigatório.');
        });

        it('recuperarSenha deve rejeitar email inválido sem arroba', async () => {
            const req = { body: { email: 'emailinvalido.gov.br' } } as Request;
            const res = createMockRes();
            let erroCapturado: any = null;
            const next: NextFunction = (err) => { erroCapturado = err; };

            await recuperarSenha(req, res, next);

            assert.ok(erroCapturado instanceof AppError);
            assert.strictEqual(erroCapturado.statusCode, 400);
            assert.strictEqual(erroCapturado.message, 'E-mail válido é obrigatório.');
        });

        it('recuperarSenha com sucesso deve retornar 200 e mensagem amigável', async () => {
            const originalFetch = globalThis.fetch;
            globalThis.fetch = async () => ({
                json: async () => ({ email: 'gestor@prefeitura.ba.gov.br' })
            }) as any;

            try {
                const req = { body: { email: 'gestor@prefeitura.ba.gov.br' } } as Request;
                const res = createMockRes();
                let erroCapturado: any = null;
                const next: NextFunction = (err) => { erroCapturado = err; };

                await recuperarSenha(req, res, next);

                assert.strictEqual(erroCapturado, null);
                assert.strictEqual(res.getStatusCode(), 200);
                assert.strictEqual(res.getJson()?.sucesso, true);
            } finally {
                globalThis.fetch = originalFetch;
            }
        });

        it('recuperarSenha com EMAIL_NOT_FOUND deve retornar 200 para prevenir enumeração de contas', async () => {
            const originalFetch = globalThis.fetch;
            globalThis.fetch = async () => ({
                json: async () => ({ error: { message: 'EMAIL_NOT_FOUND' } })
            }) as any;

            try {
                const req = { body: { email: 'naoexiste@prefeitura.ba.gov.br' } } as Request;
                const res = createMockRes();
                let erroCapturado: any = null;
                const next: NextFunction = (err) => { erroCapturado = err; };

                await recuperarSenha(req, res, next);

                assert.strictEqual(erroCapturado, null);
                assert.strictEqual(res.getStatusCode(), 200);
                assert.strictEqual(res.getJson()?.sucesso, true);
            } finally {
                globalThis.fetch = originalFetch;
            }
        });

        it('recuperarSenha com TOO_MANY_ATTEMPTS_TRY_LATER deve retornar erro 429', async () => {
            const originalFetch = globalThis.fetch;
            globalThis.fetch = async () => ({
                json: async () => ({ error: { message: 'TOO_MANY_ATTEMPTS_TRY_LATER' } })
            }) as any;

            try {
                const req = { body: { email: 'spam@prefeitura.ba.gov.br' } } as Request;
                const res = createMockRes();
                let erroCapturado: any = null;
                const next: NextFunction = (err) => { erroCapturado = err; };

                await recuperarSenha(req, res, next);

                assert.ok(erroCapturado instanceof AppError);
                assert.strictEqual(erroCapturado.statusCode, 429);
            } finally {
                globalThis.fetch = originalFetch;
            }
        });

        // Chama recuperarSenha com um fetch simulado e devolve o erro (ou null) e o corpo enviado ao Firebase.
        const recuperarComFirebase = async (email: string, respostaFirebase: object) => {
            const originalFetch = globalThis.fetch;
            let corpoEnviado: any = null;
            globalThis.fetch = (async (_url: string, init: RequestInit) => {
                corpoEnviado = JSON.parse(String(init.body));
                return { json: async () => respostaFirebase };
            }) as any;
            try {
                const res = createMockRes();
                let erroCapturado: any = null;
                await recuperarSenha({ body: { email } } as Request, res, (err) => { erroCapturado = err; });
                return { erroCapturado, corpoEnviado, res };
            } finally {
                globalThis.fetch = originalFetch;
            }
        };

        it('recuperarSenha com erro desconhecido do Firebase deve retornar 502, não sucesso falso', async () => {
            const { erroCapturado, res } = await recuperarComFirebase('gestor@prefeitura.ba.gov.br', { error: { message: 'OPERATION_NOT_ALLOWED' } });
            assert.ok(erroCapturado instanceof AppError);
            assert.strictEqual(erroCapturado.statusCode, 502);
            assert.strictEqual(res.getJson(), null); // nada de "enviado" para a tela
        });

        it('recuperarSenha com INVALID_EMAIL do Firebase deve retornar 400', async () => {
            const { erroCapturado } = await recuperarComFirebase('gestor@prefeitura.ba.gov.br', { error: { message: 'INVALID_EMAIL' } });
            assert.ok(erroCapturado instanceof AppError);
            assert.strictEqual(erroCapturado.statusCode, 400);
        });

        it('recuperarSenha deve rejeitar formatos quebrados sem chamar o Firebase', async () => {
            for (const email of ['a@', 'a@@b.com', '@b.com', 'a b@c.com']) {
                const { erroCapturado, corpoEnviado } = await recuperarComFirebase(email, {});
                assert.strictEqual(erroCapturado?.statusCode, 400, email);
                assert.strictEqual(corpoEnviado, null, email);
            }
        });

        it('recuperarSenha deve enviar o e-mail sem espaços e em minúsculas', async () => {
            const { erroCapturado, corpoEnviado } = await recuperarComFirebase('  Admin@Prefeitura.GOV.br ', { email: 'admin@prefeitura.gov.br' });
            assert.strictEqual(erroCapturado, null);
            assert.strictEqual(corpoEnviado.email, 'admin@prefeitura.gov.br');
            assert.strictEqual(corpoEnviado.requestType, 'PASSWORD_RESET');
        });
    });

    describe('adminDemandaController', () => {
        it('normalizarStatus converte grafias antigas e novas para o status do contrato', () => {
            assert.strictEqual(normalizarStatus('Em andamento'), 'EM_ANDAMENTO');
            assert.strictEqual(normalizarStatus(' em execucao '), 'EM_ANDAMENTO');
            assert.strictEqual(normalizarStatus('Resolvida'), 'CONCLUIDA');
            assert.strictEqual(normalizarStatus('concluida'), 'CONCLUIDA');
            assert.strictEqual(normalizarStatus('Pendente'), 'PENDENTE');
            assert.strictEqual(normalizarStatus('PENDENTE'), 'PENDENTE');
            assert.strictEqual(normalizarStatus('registrada'), 'PENDENTE');
            assert.strictEqual(normalizarStatus('Em análise'), 'EM_ANALISE');
            assert.strictEqual(normalizarStatus('cancelado'), 'CANCELADA');
            assert.strictEqual(normalizarStatus('OutroStatus'), null);
        });

        it('VARIACOES_STATUS contém o formato novo e os antigos gravados (contagem do dashboard e filtro)', () => {
            for (const [canonico, grafias] of Object.entries(VARIACOES_STATUS)) {
                assert.ok(grafias.includes(canonico), `${canonico} deve estar na própria lista`);
                assert.ok(grafias.length <= 30, 'Firestore aceita no máximo 30 valores em "in"');
            }
            assert.ok(VARIACOES_STATUS.PENDENTE.includes('Pendente'));
            assert.ok(VARIACOES_STATUS.EM_ANDAMENTO.includes('Em execução'));
            assert.ok(VARIACOES_STATUS.CONCLUIDA.includes('Resolvido'));
        });

        for (const [nome, body] of [
            ['sem corpo', undefined],
            ['status desconhecido', { status: 'abc' }],
            ['status numérico', { status: 123 }],
            ['setor vazio', { setor: '   ' }],
            ['só descrição (não editável pelo painel)', { descricao: 'texto novo' }],
        ] as const) {
            it(`editarDemanda recusa com 400 sem gravar: ${nome}`, async () => {
                const req = { params: { id: 'abc' }, body, user: { tipo: 'gestor', setor: null } } as unknown as Request;
                let erro: any = null;
                await editarDemanda(req, createMockRes(), (e) => { erro = e; });
                assert.ok(erro instanceof AppError);
                assert.strictEqual(erro.statusCode, 400);
            });
        }

        it('editarDemanda deve rejeitar requisição com ID inválido ou ausente', async () => {
            const req = { params: { id: '   ' }, body: { status: 'Pendente' } } as unknown as Request;
            const res = createMockRes();
            let erroCapturado: any = null;
            const next: NextFunction = (err) => { erroCapturado = err; };

            await editarDemanda(req, res, next);

            assert.ok(erroCapturado instanceof AppError);
            assert.strictEqual(erroCapturado.statusCode, 400);
            assert.strictEqual(erroCapturado.message, 'ID inválido.');
        });

        it('editarDemanda deve rejeitar requisição sem nenhum campo para atualizar', async () => {
            const req = { params: { id: 'demanda-123' }, body: {} } as unknown as Request;
            const res = createMockRes();
            let erroCapturado: any = null;
            const next: NextFunction = (err) => { erroCapturado = err; };

            await editarDemanda(req, res, next);

            assert.ok(erroCapturado instanceof AppError);
            assert.strictEqual(erroCapturado.statusCode, 400);
            assert.strictEqual(erroCapturado.message, 'Informe o status ou o setor.');
        });

        it('obterDemanda deve rejeitar ID vazio', async () => {
            const req = { params: { id: '' } } as unknown as Request;
            const res = createMockRes();
            let erroCapturado: any = null;
            const next: NextFunction = (err) => { erroCapturado = err; };

            await obterDemanda(req, res, next);

            assert.ok(erroCapturado instanceof AppError);
            assert.strictEqual(erroCapturado.statusCode, 400);
            assert.strictEqual(erroCapturado.message, 'ID inválido.');
        });

        it('obterHistoricoDemandaAdmin deve rejeitar ID vazio', async () => {
            const req = { params: { id: '  ' } } as unknown as Request;
            const res = createMockRes();
            let erroCapturado: any = null;
            const next: NextFunction = (err) => { erroCapturado = err; };

            await obterHistoricoDemandaAdmin(req, res, next);

            assert.ok(erroCapturado instanceof AppError);
            assert.strictEqual(erroCapturado.statusCode, 400);
            assert.strictEqual(erroCapturado.message, 'ID inválido.');
        });
    });

    describe('postagemController', () => {
        it('obterPostagemPorId deve rejeitar requisição com ID vazio', async () => {
            const req = { params: { id: ' ' } } as unknown as Request;
            const res = createMockRes();
            let erroCapturado: any = null;
            const next: NextFunction = (err) => { erroCapturado = err; };

            await obterPostagemPorId(req, res, next);

            assert.ok(erroCapturado instanceof AppError);
            assert.strictEqual(erroCapturado.statusCode, 400);
            assert.strictEqual(erroCapturado.message, 'ID inválido ou ausente.');
        });

        it('criarPostagem deve exigir titulo e conteudo', async () => {
            const req = { body: { titulo: '' } } as Request;
            const res = createMockRes();
            let erroCapturado: any = null;
            const next: NextFunction = (err) => { erroCapturado = err; };

            await criarPostagem(req, res, next);

            assert.ok(erroCapturado instanceof AppError);
            assert.strictEqual(erroCapturado.statusCode, 400);
            assert.strictEqual(erroCapturado.message, 'Título e conteúdo são obrigatórios.');
        });

        it('atualizarPostagem deve rejeitar ID vazio', async () => {
            const req = { params: { id: '' }, body: { titulo: 'Novo' } } as unknown as Request;
            const res = createMockRes();
            let erroCapturado: any = null;
            const next: NextFunction = (err) => { erroCapturado = err; };

            await atualizarPostagem(req, res, next);

            assert.ok(erroCapturado instanceof AppError);
            assert.strictEqual(erroCapturado.statusCode, 400);
            assert.strictEqual(erroCapturado.message, 'ID inválido ou ausente.');
        });

        it('atualizarPostagem deve rejeitar requisição sem alterações', async () => {
            const req = { params: { id: 'post-1' }, body: {} } as unknown as Request;
            const res = createMockRes();
            let erroCapturado: any = null;
            const next: NextFunction = (err) => { erroCapturado = err; };

            await atualizarPostagem(req, res, next);

            assert.ok(erroCapturado instanceof AppError);
            assert.strictEqual(erroCapturado.statusCode, 400);
            assert.strictEqual(erroCapturado.message, 'Nenhum campo para atualizar.');
        });
    });

    describe('authMiddleware', () => {
        it('deve retornar 401 se cabeçalho Authorization não for informado', async () => {
            const req = { headers: {} } as Request;
            const res = createMockRes();
            let nextChamado = false;
            const next: NextFunction = () => { nextChamado = true; };

            await authMiddleware(req, res, next);

            assert.strictEqual(nextChamado, false);
            assert.strictEqual(res.getStatusCode(), 401);
            assert.deepStrictEqual(res.getJson(), {
                sucesso: false,
                codigo: 'E_NAO_AUTORIZADO',
                mensagem: 'Token de autenticação não fornecido.',
                erro: 'Token de autenticação não fornecido.'
            });
        });

        it('deve retornar 401 se token Bearer for vazio ou malformado', async () => {
            const req = { headers: { authorization: 'Bearer ' } } as Request;
            const res = createMockRes();
            let nextChamado = false;
            const next: NextFunction = () => { nextChamado = true; };

            await authMiddleware(req, res, next);

            assert.strictEqual(nextChamado, false);
            assert.strictEqual(res.getStatusCode(), 401);
            assert.deepStrictEqual(res.getJson(), {
                sucesso: false,
                codigo: 'E_NAO_AUTORIZADO',
                mensagem: 'Token malformado.',
                erro: 'Token malformado.'
            });
        });
    });

    describe('errorHandler', () => {
        it('deve padronizar resposta JSON com statusCode do AppError', () => {
            const erro = new AppError('Dados inconsistentes.', 422);
            const req = { method: 'POST', originalUrl: '/api/teste' } as Request;
            const res = createMockRes();
            const next: NextFunction = () => {};

            errorHandler(erro, req, res, next);

            assert.strictEqual(res.getStatusCode(), 422);
            assert.deepStrictEqual(res.getJson(), {
                sucesso: false,
                codigo: 'E_REQUISICAO_INVALIDA',
                mensagem: 'Dados inconsistentes.',
                erro: 'Dados inconsistentes.'
            });
        });

        it('deve usar 500 e mensagem genérica para erros não tratados (sem vazar detalhes internos)', () => {
            const erro = new Error('9 FAILED_PRECONDITION: The query requires an index. https://console.firebase.google.com/...');
            const req = { method: 'GET', originalUrl: '/api/teste' } as Request;
            const res = createMockRes();
            const next: NextFunction = () => {};

            errorHandler(erro, req, res, next);

            assert.strictEqual(res.getStatusCode(), 500);
            assert.deepStrictEqual(res.getJson(), {
                sucesso: false,
                codigo: 'E_INTERNO',
                mensagem: 'Erro interno do servidor.',
                erro: 'Erro interno do servidor.'
            });
        });

        it('erro 4xx não tratado (ex.: JSON malformado) responde "Requisição inválida." e não repassa detalhes', () => {
            const erro: any = new SyntaxError('Unexpected end of JSON input');
            erro.statusCode = 400;
            erro.detalhes = { interno: true };
            const req = { method: 'POST', originalUrl: '/api/teste' } as Request;
            const res = createMockRes();

            errorHandler(erro, req, res, () => {});

            assert.strictEqual(res.getStatusCode(), 400);
            assert.deepStrictEqual(res.getJson(), {
                sucesso: false,
                codigo: 'E_REQUISICAO_INVALIDA',
                mensagem: 'Requisição inválida.',
                erro: 'Requisição inválida.'
            });
        });
    });
});
