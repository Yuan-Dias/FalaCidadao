import { describe, it } from 'node:test';
import assert from 'node:assert';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { db } from '../../src/config/firebase.js';
import { registrarDemanda } from '../../src/services/demandaService.js';
import { AppError } from '../../src/utils/AppError.js';
import { REGRAS_DEMANDA } from '@falacidadao/shared';

const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');

describe('demandaService - Atomicidade Transacional de Tokens, Concorrência e Idempotência (NC-01, NC-02, NC-03)', () => {
    const cpfValido = '529.982.247-25';

    // Cria um arquivo físico e documentos temporários de teste
    async function criarCenarioTeste(lat = -23.5505, lon = -46.6333, endereco = 'Av. Paulista, 1000, Bela Vista, São Paulo') {
        await fs.mkdir(UPLOADS_DIR, { recursive: true });

        const uploadToken = `upl_test_${crypto.randomUUID()}`;
        const nomeArquivo = `foto-${uploadToken}.webp`;
        const caminhoDestino = path.join(UPLOADS_DIR, nomeArquivo);

        // Cria arquivo dummy no disco para passar pela verificação
        await fs.writeFile(caminhoDestino, Buffer.from('RIFF....WEBPVP8X'));

        const uploadDocRef = db.collection('uploads_temporarios').doc(uploadToken);
        await uploadDocRef.set({
            token: uploadToken,
            nomeArquivo,
            url: `http://localhost:3000/api/upload/foto/${nomeArquivo}`,
            tamanho: 16,
            criado_em: new Date().toISOString(),
            expira_em: Date.now() + REGRAS_DEMANDA.TOKEN_TTL_MS,
            consumido: false,
            demanda_protocolo: null,
        });

        const geoToken = `geo_test_${crypto.randomUUID()}`;
        const geoDocRef = db.collection('geocodificacoes_temporarias').doc(geoToken);
        await geoDocRef.set({
            token: geoToken,
            latitude: lat,
            longitude: lon,
            endereco,
            detalhes: { road: 'Av. Paulista' },
            criado_em: new Date().toISOString(),
            expira_em: Date.now() + REGRAS_DEMANDA.TOKEN_TTL_MS,
            consumido: false,
            demanda_protocolo: null,
        });

        return { uploadToken, geoToken, caminhoDestino, nomeArquivo, endereco, lat, lon };
    }

    it('deve registrar demanda consumindo atomicamente uploadToken e geoToken na mesma transação', async () => {
        const { uploadToken, geoToken, caminhoDestino, endereco, lat, lon } = await criarCenarioTeste();

        try {
            const res = await registrarDemanda({
                cpf: cpfValido,
                descricao: 'Problema de asfalto verificado no local',
                latitude: lat,
                longitude: lon,
                uploadToken,
                geoToken,
            });

            assert.ok(res.protocolo);
            assert.strictEqual(res.demanda.endereco, endereco);

            // Verifica se os tokens foram marcados como consumidos e vinculados ao protocolo
            const uploadSnap = await db.collection('uploads_temporarios').doc(uploadToken).get();
            const geoSnap = await db.collection('geocodificacoes_temporarias').doc(geoToken).get();

            assert.strictEqual(uploadSnap.data()?.consumido, true);
            assert.strictEqual(uploadSnap.data()?.demanda_protocolo, res.protocolo);
            assert.strictEqual(geoSnap.data()?.consumido, true);
            assert.strictEqual(geoSnap.data()?.demanda_protocolo, res.protocolo);
        } finally {
            await fs.unlink(caminhoDestino).catch(() => {});
        }
    });

    it('deve rejeitar demanda quando coordenadas divergirem da evidência de geocodificação (NC-01)', async () => {
        const { uploadToken, geoToken, caminhoDestino, lat, lon } = await criarCenarioTeste();

        try {
            await assert.rejects(async () => {
                await registrarDemanda({
                    cpf: cpfValido,
                    descricao: 'Relato com coordenadas forjadas',
                    latitude: lat + 0.05, // Coordenada divergente (> ~5km)
                    longitude: lon,
                    uploadToken,
                    geoToken,
                });
            }, (err: any) => {
                return err instanceof AppError && err.statusCode === 400 && err.codigo === 'E_COORDENADAS_INVALIDAS';
            });

            // Garante que os tokens NÃO foram consumidos (rollback transacional)
            const uploadSnap = await db.collection('uploads_temporarios').doc(uploadToken).get();
            const geoSnap = await db.collection('geocodificacoes_temporarias').doc(geoToken).get();
            assert.strictEqual(uploadSnap.data()?.consumido, false);
            assert.strictEqual(geoSnap.data()?.consumido, false);
        } finally {
            await fs.unlink(caminhoDestino).catch(() => {});
        }
    });

    it('deve rejeitar evidência geográfica expirada (> 30 min)', async () => {
        const { uploadToken, geoToken, caminhoDestino, lat, lon } = await criarCenarioTeste();

        // Força expiração do geoToken
        await db.collection('geocodificacoes_temporarias').doc(geoToken).update({
            expira_em: Date.now() - 5000,
        });

        try {
            await assert.rejects(async () => {
                await registrarDemanda({
                    cpf: cpfValido,
                    descricao: 'Relato com geoToken expirado',
                    latitude: lat,
                    longitude: lon,
                    uploadToken,
                    geoToken,
                });
            }, (err: any) => {
                return err instanceof AppError && err.statusCode === 400 && err.codigo === 'E_GEOCODIFICACAO_FALHOU';
            });
        } finally {
            await fs.unlink(caminhoDestino).catch(() => {});
        }
    });

    it('deve rejeitar uploadToken expirado (> 30 min)', async () => {
        const { uploadToken, geoToken, caminhoDestino, lat, lon } = await criarCenarioTeste();

        // Força expiração do uploadToken
        await db.collection('uploads_temporarios').doc(uploadToken).update({
            expira_em: Date.now() - 5000,
        });

        try {
            await assert.rejects(async () => {
                await registrarDemanda({
                    cpf: cpfValido,
                    descricao: 'Relato com uploadToken expirado',
                    latitude: lat,
                    longitude: lon,
                    uploadToken,
                    geoToken,
                });
            }, (err: any) => {
                return err instanceof AppError && err.statusCode === 400 && err.codigo === 'E_UPLOAD_EXPIRADO';
            });
        } finally {
            await fs.unlink(caminhoDestino).catch(() => {});
        }
    });

    it('deve realizar replay idempotente se o mesmo uploadToken for reenviado pelo mesmo cidadão', async () => {
        const { uploadToken, geoToken, caminhoDestino, lat, lon } = await criarCenarioTeste();

        try {
            // Primeira submissão com sucesso
            const res1 = await registrarDemanda({
                cpf: cpfValido,
                descricao: 'Problema registrado na primeira chamada',
                latitude: lat,
                longitude: lon,
                uploadToken,
                geoToken,
            });

            // Segunda submissão com o mesmo uploadToken
            const res2 = await registrarDemanda({
                cpf: cpfValido,
                descricao: 'Repetição acidental da mesma submissão',
                latitude: lat,
                longitude: lon,
                uploadToken,
                geoToken,
            });

            // Resposta idempotente: mesmo protocolo retornado sem criar demanda duplicada
            assert.strictEqual(res1.protocolo, res2.protocolo);
        } finally {
            await fs.unlink(caminhoDestino).catch(() => {});
        }
    });

    it('deve bloquear corrida concorrente onde duas requisições tentam consumir o mesmo token simultaneamente', async () => {
        const { uploadToken, geoToken, caminhoDestino, lat, lon } = await criarCenarioTeste();

        try {
            // Disparo concorrente imediato com Promise.all
            const promises = [
                registrarDemanda({
                    cpf: cpfValido,
                    descricao: 'Chamada concorrente A',
                    latitude: lat,
                    longitude: lon,
                    uploadToken,
                    geoToken,
                }),
                registrarDemanda({
                    cpf: cpfValido,
                    descricao: 'Chamada concorrente B',
                    latitude: lat,
                    longitude: lon,
                    uploadToken,
                    geoToken,
                }),
            ];

            const resultados = await Promise.allSettled(promises);
            const sucessos = resultados.filter((r) => r.status === 'fulfilled');

            // Ambas devem apontar para o mesmo protocolo único (graças à idempotência/atomicidade), ou uma ter sucesso e outra ser rejeitada
            assert.ok(sucessos.length >= 1);
            if (sucessos.length === 2) {
                const p1 = (sucessos[0] as PromiseFulfilledResult<any>).value.protocolo;
                const p2 = (sucessos[1] as PromiseFulfilledResult<any>).value.protocolo;
                assert.strictEqual(p1, p2, 'Concorrência deve convergir para o mesmo protocolo via idempotência');
            }
        } finally {
            await fs.unlink(caminhoDestino).catch(() => {});
        }
    });

    describe('NC-01 - Blindagem Estrita de geoToken no Backend', () => {
        it('deve rejeitar demanda criada sem geoToken (undefined/ausente)', async () => {
            const { uploadToken, caminhoDestino, lat, lon } = await criarCenarioTeste();
            try {
                await assert.rejects(async () => {
                    await registrarDemanda({
                        cpf: cpfValido,
                        descricao: 'Tentativa de criar demanda sem geoToken',
                        latitude: lat,
                        longitude: lon,
                        uploadToken,
                    } as any);
                }, (err: any) => {
                    return err instanceof AppError && err.statusCode === 400 && err.codigo === 'E_GEOCODIFICACAO_FALHOU';
                });
            } finally {
                await fs.unlink(caminhoDestino).catch(() => {});
            }
        });

        it('deve rejeitar demanda criada com geoToken: null', async () => {
            const { uploadToken, caminhoDestino, lat, lon } = await criarCenarioTeste();
            try {
                await assert.rejects(async () => {
                    await registrarDemanda({
                        cpf: cpfValido,
                        descricao: 'Tentativa com geoToken null',
                        latitude: lat,
                        longitude: lon,
                        uploadToken,
                        geoToken: null as any,
                    });
                }, (err: any) => {
                    return err instanceof AppError && err.statusCode === 400 && err.codigo === 'E_GEOCODIFICACAO_FALHOU';
                });
            } finally {
                await fs.unlink(caminhoDestino).catch(() => {});
            }
        });

        it('deve rejeitar demanda com geoToken sendo string vazia', async () => {
            const { uploadToken, caminhoDestino, lat, lon } = await criarCenarioTeste();
            try {
                await assert.rejects(async () => {
                    await registrarDemanda({
                        cpf: cpfValido,
                        descricao: 'Tentativa com geoToken string vazia',
                        latitude: lat,
                        longitude: lon,
                        uploadToken,
                        geoToken: '',
                    });
                }, (err: any) => {
                    return err instanceof AppError && err.statusCode === 400 && err.codigo === 'E_GEOCODIFICACAO_FALHOU';
                });
            } finally {
                await fs.unlink(caminhoDestino).catch(() => {});
            }
        });

        it('deve rejeitar demanda com geoToken contendo apenas espaços em branco', async () => {
            const { uploadToken, caminhoDestino, lat, lon } = await criarCenarioTeste();
            try {
                await assert.rejects(async () => {
                    await registrarDemanda({
                        cpf: cpfValido,
                        descricao: 'Tentativa com geoToken em branco',
                        latitude: lat,
                        longitude: lon,
                        uploadToken,
                        geoToken: '     ',
                    });
                }, (err: any) => {
                    return err instanceof AppError && err.statusCode === 400 && err.codigo === 'E_GEOCODIFICACAO_FALHOU';
                });
            } finally {
                await fs.unlink(caminhoDestino).catch(() => {});
            }
        });

        it('deve rejeitar demanda com geoToken inexistente', async () => {
            const { uploadToken, caminhoDestino, lat, lon } = await criarCenarioTeste();
            try {
                await assert.rejects(async () => {
                    await registrarDemanda({
                        cpf: cpfValido,
                        descricao: 'Tentativa com geoToken que não existe no Firestore',
                        latitude: lat,
                        longitude: lon,
                        uploadToken,
                        geoToken: 'geo_token_fantasma_inexistente_9999',
                    });
                }, (err: any) => {
                    return err instanceof AppError && err.statusCode === 400 && err.codigo === 'E_GEOCODIFICACAO_FALHOU';
                });
            } finally {
                await fs.unlink(caminhoDestino).catch(() => {});
            }
        });

        it('deve rejeitar demanda com geoToken já consumido', async () => {
            const { uploadToken, geoToken, caminhoDestino, lat, lon } = await criarCenarioTeste();

            // Marca o geoToken como consumido previamente
            await db.collection('geocodificacoes_temporarias').doc(geoToken).update({
                consumido: true,
                demanda_protocolo: '2026.11.000001',
            });

            try {
                await assert.rejects(async () => {
                    await registrarDemanda({
                        cpf: cpfValido,
                        descricao: 'Tentativa de reutilização de geoToken já consumido',
                        latitude: lat,
                        longitude: lon,
                        uploadToken,
                        geoToken,
                    });
                }, (err: any) => {
                    return err instanceof AppError && err.statusCode === 400 && err.codigo === 'E_GEOCODIFICACAO_FALHOU';
                });
            } finally {
                await fs.unlink(caminhoDestino).catch(() => {});
            }
        });

        it('deve persistir exclusivamente o endereço da evidência quando o cliente tentar forjar endereço no body com geoToken válido', async () => {
            const { uploadToken, geoToken, caminhoDestino, endereco: enderecoOficial, lat, lon } = await criarCenarioTeste();

            try {
                const res = await registrarDemanda({
                    cpf: cpfValido,
                    descricao: 'Tentativa de sobrepor endereço oficial por endereço digitado/forjado',
                    latitude: lat,
                    longitude: lon,
                    uploadToken,
                    geoToken,
                    enderecoInformado: 'Rua Falsa Forjada Pelo Invasor, 9999',
                });

                assert.ok(res.protocolo);
                // Endereço gravado DEVE ser o oficial da evidência geográfica, NUNCA o informado
                assert.strictEqual(res.demanda.endereco, enderecoOficial);
                assert.notStrictEqual(res.demanda.endereco, 'Rua Falsa Forjada Pelo Invasor, 9999');
            } finally {
                await fs.unlink(caminhoDestino).catch(() => {});
            }
        });

        it('deve rejeitar demanda quando endereço forjado for fornecido no body sem geoToken', async () => {
            const { uploadToken, caminhoDestino, lat, lon } = await criarCenarioTeste();

            try {
                await assert.rejects(async () => {
                    await registrarDemanda({
                        cpf: cpfValido,
                        descricao: 'Tentativa de enviar endereço digitado sem geoToken',
                        latitude: lat,
                        longitude: lon,
                        uploadToken,
                        geoToken: undefined as any,
                        enderecoInformado: 'Avenida Qualquer Sem Evidencia, 1234',
                    });
                }, (err: any) => {
                    return err instanceof AppError && err.statusCode === 400 && err.codigo === 'E_GEOCODIFICACAO_FALHOU';
                });
            } finally {
                await fs.unlink(caminhoDestino).catch(() => {});
            }
        });
    });
});
