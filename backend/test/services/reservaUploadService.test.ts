import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert';
import {
    gerarTokenReserva,
    calcularHashToken,
    extrairTokenDeEntrada,
    validarEConsumirReservaNaTransacao
} from '../../src/services/reservaUploadService.js';
import { setCustomSupabaseClient } from '../../src/config/supabase.js';
import { AppError } from '../../src/utils/AppError.js';
import type { ReservaUpload } from '../../src/models/reservaUploadModel.js';

describe('ReservaUploadService (Vínculo Seguro Upload-Demanda)', () => {
    beforeEach(() => {
        setCustomSupabaseClient(null);
    });

    afterEach(() => {
        setCustomSupabaseClient(null);
    });

    describe('gerarTokenReserva e calcularHashToken', () => {
        it('deve gerar token criptográfico único iniciando com prefixo seguro upl_tok_', () => {
            const { token, hash } = gerarTokenReserva();
            assert.ok(token.startsWith('upl_tok_'));
            assert.strictEqual(token.length, 8 + 64); // 'upl_tok_' (8) + 64 hex chars (32 bytes)
            assert.strictEqual(hash.length, 64); // SHA-256 hex digest
        });

        it('deve produzir o mesmo hash SHA-256 de forma determinística para o mesmo token', () => {
            const { token, hash } = gerarTokenReserva();
            const recalculado = calcularHashToken(token);
            assert.strictEqual(recalculado, hash);
        });

        it('deve gerar hashes completamente distintos para tokens diferentes', () => {
            const t1 = gerarTokenReserva();
            const t2 = gerarTokenReserva();
            assert.notStrictEqual(t1.token, t2.token);
            assert.notStrictEqual(t1.hash, t2.hash);
        });
    });

    describe('extrairTokenDeEntrada', () => {
        it('deve retornar null para valores nulos, vazios ou indefinidos', () => {
            assert.strictEqual(extrairTokenDeEntrada(null), null);
            assert.strictEqual(extrairTokenDeEntrada(undefined), null);
            assert.strictEqual(extrairTokenDeEntrada(''), null);
            assert.strictEqual(extrairTokenDeEntrada('   '), null);
        });

        it('deve extrair o token quando passado como valor direto', () => {
            const { token } = gerarTokenReserva();
            assert.strictEqual(extrairTokenDeEntrada(token), token);
            assert.strictEqual(extrairTokenDeEntrada(`  ${token}  `), token);
        });

        it('não deve extrair token quando embutido em query param de URL (token deve trafegar em campo próprio)', () => {
            const { token } = gerarTokenReserva();
            const urlAssinada = `https://meuprojeto.supabase.co/storage/v1/object/sign/demandas-fotos/demandas/2026/11/foto-uuid.jpg?token=abc123xyz&upl_tok=${token}`;
            assert.strictEqual(extrairTokenDeEntrada(urlAssinada), null);

            const urlLocal = `http://localhost:3000/uploads/foto-uuid.jpg?upl_tok=${token}`;
            assert.strictEqual(extrairTokenDeEntrada(urlLocal), null);
        });

        it('deve retornar null para caminhos arbitrários ou URLs sem token válido', () => {
            assert.strictEqual(extrairTokenDeEntrada('demandas/2026/11/foto-arbitraria.jpg'), null);
            assert.strictEqual(extrairTokenDeEntrada('https://malicious.com/exploit.jpg'), null);
            assert.strictEqual(extrairTokenDeEntrada('http://localhost:3000/uploads/foto-antiga.jpg'), null);
            assert.strictEqual(extrairTokenDeEntrada('upl_tok_token_invalido_curto'), null);
        });
    });

    describe('validarEConsumirReservaNaTransacao (Controle Transacional e Concorrência)', () => {
        const tokenValido = 'upl_tok_' + 'a'.repeat(64);
        const hashValido = calcularHashToken(tokenValido);

        function criarMockTransaction(dadosReserva: ReservaUpload | null) {
            let dadosAtualizados: any = null;
            const tx: any = {
                get: async () => ({
                    exists: dadosReserva !== null,
                    data: () => dadosReserva
                }),
                update: (_ref: any, data: any) => {
                    dadosAtualizados = data;
                },
                getDadosAtualizados: () => dadosAtualizados
            };
            return tx;
        }

        it('deve rejeitar e lançar erro 400 se o token de reserva não existir no Firestore', async () => {
            const mockTx = criarMockTransaction(null);
            await assert.rejects(
                () => validarEConsumirReservaNaTransacao(mockTx, tokenValido, 'dem-123'),
                (err: any) => {
                    return err instanceof AppError &&
                        err.statusCode === 400 &&
                        err.codigo === 'E_UPLOAD_RESERVA_INVALIDA';
                }
            );
        });

        it('deve rejeitar com erro 409 se a reserva já tiver sido consumida anteriormente (Prevenção de Reutilização)', async () => {
            const reservaConsumida: ReservaUpload = {
                token_hash: hashValido,
                storagePath: 'demandas/2026/11/foto-ja-usada.jpg',
                nomeOriginal: 'foto.jpg',
                mimeType: 'image/jpeg',
                tamanhoBytes: 1024,
                provedor: 'supabase',
                criado_em: new Date().toISOString(),
                expira_em: new Date(Date.now() + 600000).toISOString(),
                status: 'consumido',
                demanda_id: 'dem-anterior-999',
                consumido_em: new Date().toISOString()
            };

            const mockTx = criarMockTransaction(reservaConsumida);
            await assert.rejects(
                () => validarEConsumirReservaNaTransacao(mockTx, tokenValido, 'dem-nova-123'),
                (err: any) => {
                    return err instanceof AppError &&
                        err.statusCode === 409 &&
                        err.codigo === 'E_UPLOAD_RESERVA_CONSUMIDA';
                }
            );
        });

        it('deve rejeitar com erro 400 se a reserva estiver em estado inválido ou órfão', async () => {
            const reservaOrfa: ReservaUpload = {
                token_hash: hashValido,
                storagePath: 'demandas/2026/11/foto-orfa.jpg',
                nomeOriginal: 'foto.jpg',
                mimeType: 'image/jpeg',
                tamanhoBytes: 1024,
                provedor: 'supabase',
                criado_em: new Date().toISOString(),
                expira_em: new Date(Date.now() + 600000).toISOString(),
                status: 'orfao',
                demanda_id: null,
                consumido_em: null
            };

            const mockTx = criarMockTransaction(reservaOrfa);
            await assert.rejects(
                () => validarEConsumirReservaNaTransacao(mockTx, tokenValido, 'dem-123'),
                (err: any) => {
                    return err instanceof AppError &&
                        err.statusCode === 400 &&
                        err.codigo === 'E_UPLOAD_RESERVA_INVALIDA';
                }
            );
        });

        it('deve retornar resultado discriminado "expirado" e atualizar status no Firestore se o prazo de validade expirou', async () => {
            const reservaExpirada: ReservaUpload = {
                token_hash: hashValido,
                storagePath: 'demandas/2026/11/foto-expirada.jpg',
                nomeOriginal: 'foto.jpg',
                mimeType: 'image/jpeg',
                tamanhoBytes: 1024,
                provedor: 'supabase',
                criado_em: new Date(Date.now() - 3600000).toISOString(),
                expira_em: new Date(Date.now() - 1800000).toISOString(), // expirou há 30 min
                status: 'pendente',
                demanda_id: null,
                consumido_em: null
            };

            const mockTx = criarMockTransaction(reservaExpirada);
            const resultado = await validarEConsumirReservaNaTransacao(mockTx, tokenValido, 'dem-123');

            assert.strictEqual(resultado.tipo, 'expirado');
            assert.strictEqual(resultado.reserva.status, 'expirado');
            assert.strictEqual(mockTx.getDadosAtualizados().status, 'expirado');
            assert.ok(mockTx.getDadosAtualizados().atualizado_em);
        });

        it('deve permitir commit da transação quando expirada e converter para erro 400 externamente sem descartar a escrita', async () => {
            const reservaExpirada: ReservaUpload = {
                token_hash: hashValido,
                storagePath: 'demandas/2026/11/foto-expirada-2.jpg',
                nomeOriginal: 'foto.jpg',
                mimeType: 'image/jpeg',
                tamanhoBytes: 1024,
                provedor: 'supabase',
                criado_em: new Date(Date.now() - 3600000).toISOString(),
                expira_em: new Date(Date.now() - 1800000).toISOString(),
                status: 'pendente',
                demanda_id: null,
                consumido_em: null
            };

            const mockTx = criarMockTransaction(reservaExpirada);

            // Simula o runner de transação consumindo a função auxiliar
            let transacaoCommitada = false;
            let erroCapturadoExterno: any = null;

            try {
                const resultado = await validarEConsumirReservaNaTransacao(mockTx, tokenValido, 'dem-123');
                if (resultado.tipo === 'expirado') {
                    // Transação encerra com sucesso (permitindo o commit do status no Firestore)
                    transacaoCommitada = true;
                    // Camada externa converte o resultado em AppError HTTP 400
                    throw new AppError(
                        'A reserva de upload expirou. Envie a foto novamente antes de submeter.',
                        400,
                        'E_UPLOAD_RESERVA_EXPIRADA'
                    );
                }
            } catch (err) {
                erroCapturadoExterno = err;
            }

            assert.strictEqual(transacaoCommitada, true);
            assert.ok(erroCapturadoExterno instanceof AppError);
            assert.strictEqual(erroCapturadoExterno.statusCode, 400);
            assert.strictEqual(erroCapturadoExterno.codigo, 'E_UPLOAD_RESERVA_EXPIRADA');
            assert.strictEqual(mockTx.getDadosAtualizados().status, 'expirado');
        });

        it('deve rejeitar com erro 404 se o objeto do Supabase não existir fisicamente no bucket', async () => {
            const reservaPendente: ReservaUpload = {
                token_hash: hashValido,
                storagePath: 'demandas/2026/11/foto-fantasma.jpg',
                nomeOriginal: 'foto.jpg',
                mimeType: 'image/jpeg',
                tamanhoBytes: 1024,
                provedor: 'supabase',
                criado_em: new Date().toISOString(),
                expira_em: new Date(Date.now() + 600000).toISOString(),
                status: 'pendente',
                demanda_id: null,
                consumido_em: null
            };

            // Simula Supabase client respondendo lista vazia (arquivo inexistente)
            const mockClient: any = {
                storage: {
                    from: () => ({
                        list: async () => ({ data: [], error: null })
                    })
                }
            };
            setCustomSupabaseClient(mockClient);

            const mockTx = criarMockTransaction(reservaPendente);
            await assert.rejects(
                () => validarEConsumirReservaNaTransacao(mockTx, tokenValido, 'dem-123'),
                (err: any) => {
                    return err instanceof AppError &&
                        err.statusCode === 404 &&
                        err.codigo === 'E_STORAGE_OBJETO_NAO_ENCONTRADO';
                }
            );

            assert.strictEqual(mockTx.getDadosAtualizados().status, 'orfao');
        });

        it('deve consumir com sucesso quando a reserva estiver pendente, dentro do prazo e objeto confirmado', async () => {
            const reservaValida: ReservaUpload = {
                token_hash: hashValido,
                storagePath: 'demandas/2026/11/foto-autentica.jpg',
                nomeOriginal: 'evidencia.jpg',
                mimeType: 'image/jpeg',
                tamanhoBytes: 2048,
                provedor: 'supabase',
                criado_em: new Date().toISOString(),
                expira_em: new Date(Date.now() + 600000).toISOString(),
                status: 'pendente',
                demanda_id: null,
                consumido_em: null
            };

            // Simula Supabase confirmando que o arquivo existe no bucket
            const mockClient: any = {
                storage: {
                    from: () => ({
                        list: async () => ({
                            data: [{ name: 'foto-autentica.jpg' }],
                            error: null
                        })
                    })
                }
            };
            setCustomSupabaseClient(mockClient);

            const mockTx = criarMockTransaction(reservaValida);
            const resultado = await validarEConsumirReservaNaTransacao(mockTx, tokenValido, 'dem-sucesso-777');

            assert.strictEqual(resultado.tipo, 'sucesso');
            assert.strictEqual(resultado.storagePath, 'demandas/2026/11/foto-autentica.jpg');
            const atualizacao = mockTx.getDadosAtualizados();
            assert.strictEqual(atualizacao.status, 'consumido');
            assert.strictEqual(atualizacao.demanda_id, 'dem-sucesso-777');
            assert.ok(atualizacao.consumido_em);
        });
    });
});
