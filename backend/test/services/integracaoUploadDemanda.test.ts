import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert';
import crypto from 'node:crypto';
import { db } from '../../src/config/firebase.js';
import { registrarDemanda } from '../../src/services/demandaService.js';
import { formatarDemandaParaCidadao } from '../../src/controllers/demandaController.js';
import { criarReservaUpload } from '../../src/services/reservaUploadService.js';
import { setCustomSupabaseClient } from '../../src/config/supabase.js';
import { AppError } from '../../src/utils/AppError.js';
import type { ReservaUpload } from '../../src/models/reservaUploadModel.js';
import { classificadorWorker } from '../../src/services/classificadorWorker.js';

describe('Integração com Dependências Simuladas: Upload -> Reserva -> Demanda -> Consulta Autorizada', () => {
    const cpfValido = '52998224725';
    const storagePathCanonico = 'demandas/2026/11/foto-integracao-123.jpg';

    // Banco de dados em memória para simulação de Firestore sem depender de processo Java externo
    const inMemoryDb = new Map<string, Map<string, any>>();

    function getStore(col: string) {
        if (!inMemoryDb.has(col)) {
            inMemoryDb.set(col, new Map<string, any>());
        }
        return inMemoryDb.get(col)!;
    }

    let originalCollection: any;
    let originalRunTransaction: any;
    let originalBatch: any;
    let originalEnfileirar: any;

    beforeEach(() => {
        setCustomSupabaseClient(null);
        inMemoryDb.clear();

        originalEnfileirar = classificadorWorker.enfileirarClassificacao;
        classificadorWorker.enfileirarClassificacao = () => {};

        originalCollection = db.collection.bind(db);
        originalRunTransaction = db.runTransaction.bind(db);
        originalBatch = db.batch.bind(db);

        // Intercepta chamadas do Firestore para o banco em memória simulado
        (db as any).collection = (colName: string) => {
            const store = getStore(colName);

            const docFn = (docId?: string) => {
                const id = docId || crypto.randomUUID();
                const docRef: any = {
                    id,
                    collection: (subCol: string) => ({
                        doc: (subId?: string) => ({
                            id: subId || crypto.randomUUID()
                        })
                    }),
                    set: async (data: any) => {
                        store.set(id, JSON.parse(JSON.stringify(data)));
                    },
                    get: async () => ({
                        id,
                        exists: store.has(id),
                        data: () => store.get(id) ? JSON.parse(JSON.stringify(store.get(id))) : undefined
                    }),
                    update: async (data: any) => {
                        const existing = store.get(id) || {};
                        store.set(id, { ...existing, ...JSON.parse(JSON.stringify(data)) });
                    }
                };
                return docRef;
            };

            return {
                doc: docFn,
                where: () => ({
                    where: () => ({
                        limit: () => ({
                            get: async () => ({ empty: true, docs: [] })
                        })
                    })
                })
            };
        };

        (db as any).batch = () => {
            const ops: Array<() => void> = [];
            return {
                set: (ref: any, data: any) => {
                    ops.push(() => {
                        const parts = ref.id;
                        getStore('demandas').set(parts, JSON.parse(JSON.stringify(data)));
                    });
                },
                commit: async () => {
                    ops.forEach(op => op());
                }
            };
        };

        (db as any).runTransaction = async (fn: any) => {
            const txOps: Array<() => void> = [];
            const tx: any = {
                get: async (ref: any) => {
                    let colName = 'demandas';
                    if (ref.id.length === 64) colName = 'uploads_pendentes';
                    else if (ref.id === 'demandas') colName = 'contadores';
                    const store = getStore(colName);
                    return {
                        id: ref.id,
                        exists: store.has(ref.id),
                        data: () => store.get(ref.id) ? JSON.parse(JSON.stringify(store.get(ref.id))) : undefined
                    };
                },
                set: (ref: any, data: any) => {
                    txOps.push(() => {
                        const colName = (ref.id === 'demandas' && data?.proximoNumero) ? 'contadores' : 'demandas';
                        getStore(colName).set(ref.id, JSON.parse(JSON.stringify(data)));
                    });
                },
                update: (ref: any, data: any) => {
                    txOps.push(() => {
                        const colName = ref.id.length === 64 ? 'uploads_pendentes' : 'demandas';
                        const store = getStore(colName);
                        const existing = store.get(ref.id) || {};
                        store.set(ref.id, { ...existing, ...JSON.parse(JSON.stringify(data)) });
                    });
                }
            };

            const result = await fn(tx);
            txOps.forEach(op => op());
            return result;
        };
    });

    afterEach(() => {
        setCustomSupabaseClient(null);
        if (originalEnfileirar) {
            classificadorWorker.enfileirarClassificacao = originalEnfileirar;
        }
        (db as any).collection = originalCollection;
        (db as any).runTransaction = originalRunTransaction;
        (db as any).batch = originalBatch;
    });

    it('Fluxo 1: Demanda sem foto deve ser registrada diretamente com fotoUrl nulo', async () => {
        const resultado = await registrarDemanda(
            cpfValido,
            'Buraco na calçada sem imagem anexa',
            'Rua das Palmeiras, 100',
            null
        );

        assert.ok(resultado.protocolo);
        assert.ok(resultado.demanda.id);
        assert.strictEqual(resultado.demanda.fotoUrl, null);

        const formatada = await formatarDemandaParaCidadao(resultado.demanda, cpfValido);
        assert.strictEqual(formatada.fotoUrl, null);
    });

    it('Fluxo 2: Deve rejeitar criação de demanda com caminho arbitrário ou URL externa sem token de reserva', async () => {
        // Tentativa de spoofing: enviando caminho arbitrário direto no campo fotoUrl
        await assert.rejects(
            () => registrarDemanda(
                cpfValido,
                'Tentativa de associação arbitrária de caminho',
                'Av Central, 50',
                'demandas/2026/11/foto-de-outra-demanda.jpg'
            ),
            (err: any) => {
                return err instanceof AppError &&
                    err.statusCode === 400 &&
                    err.codigo === 'E_UPLOAD_TOKEN_OBRIGATORIO';
            }
        );

        // Tentativa de enviar URL externa
        await assert.rejects(
            () => registrarDemanda(
                cpfValido,
                'Tentativa com URL externa',
                'Av Central, 50',
                'https://externo.com/imagem-maliciosa.png'
            ),
            (err: any) => {
                return err instanceof AppError &&
                    err.statusCode === 400 &&
                    err.codigo === 'E_UPLOAD_TOKEN_OBRIGATORIO';
            }
        );
    });

    it('Fluxo 3: Ciclo Completo com Reserva Ativa (Upload -> Reserva -> Criação Demanda -> Leitura com Signed URL)', async () => {
        // 1. Simula cliente administrativo do Supabase com o arquivo existente no bucket
        const mockSupabase: any = {
            storage: {
                from: () => ({
                    list: async (_pasta: string, opts: any) => ({
                        data: [{ name: opts.search }],
                        error: null
                    }),
                    createSignedUrl: async (caminho: string, ttl: number) => ({
                        data: { signedUrl: `https://mock.supabase.co/signed/${caminho}?token=freshToken&ttl=${ttl}` },
                        error: null
                    })
                })
            }
        };
        setCustomSupabaseClient(mockSupabase);

        // 2. Registra a reserva de upload temporária (como faria o POST /api/upload)
        const reservaCriada = await criarReservaUpload({
            storagePath: storagePathCanonico,
            nomeOriginal: 'evidencia_buraco.jpg',
            mimeType: 'image/jpeg',
            tamanhoBytes: 50000,
            provedor: 'supabase'
        });

        assert.ok(reservaCriada.uploadToken.startsWith('upl_tok_'));

        // 3. O frontend do cidadão submete a criação da demanda informando a URL limpa de preview e o token em campo próprio
        const previewUrlLimpa = `https://mock.supabase.co/preview/${storagePathCanonico}`;

        const resultadoDemanda = await registrarDemanda(
            cpfValido,
            'Demanda completa com imagem vinculada via token seguro em campo próprio',
            'Rua das Flores, 200',
            previewUrlLimpa,
            null,
            null,
            null,
            null,
            reservaCriada.uploadToken
        );

        assert.ok(resultadoDemanda.demanda.id);
        assert.strictEqual(resultadoDemanda.demanda.fotoUrl, storagePathCanonico);

        // 4. Verifica que no Firestore a reserva foi marcada atomicamente como consumida
        const reservaSnapshot = await db.collection('uploads_pendentes').doc(reservaCriada.tokenHash).get();
        assert.ok(reservaSnapshot.exists);
        const dadosReserva = reservaSnapshot.data() as ReservaUpload;
        assert.strictEqual(dadosReserva.status, 'consumido');
        assert.strictEqual(dadosReserva.demanda_id, resultadoDemanda.demanda.id);
        assert.ok(dadosReserva.consumido_em);

        // 5. Consulta autorizada pelo cidadão: o backend gera uma Signed URL fresca temporária
        const retornoCidadao = await formatarDemandaParaCidadao(resultadoDemanda.demanda, cpfValido);
        assert.ok(retornoCidadao.fotoUrl?.startsWith('https://mock.supabase.co/signed/'));
        assert.ok(retornoCidadao.fotoUrl?.includes('freshToken'));

        // 6. Prevenção de reutilização: se tentar criar outra demanda com o mesmo token, é rejeitado com 409
        await assert.rejects(
            () => registrarDemanda(
                cpfValido,
                'Segunda tentativa com o mesmo token',
                'Rua Secundária, 10',
                previewUrlLimpa,
                null,
                null,
                null,
                null,
                reservaCriada.uploadToken
            ),
            (err: any) => {
                return err instanceof AppError &&
                    err.statusCode === 409 &&
                    err.codigo === 'E_UPLOAD_RESERVA_CONSUMIDA';
            }
        );
    });

    it('Fluxo 4: Deve falhar e não criar demanda se o objeto do Supabase tiver sido removido do bucket', async () => {
        // Simula Supabase respondendo que o arquivo não existe mais no bucket
        const mockSupabaseVazio: any = {
            storage: {
                from: () => ({
                    list: async () => ({ data: [], error: null })
                })
            }
        };
        setCustomSupabaseClient(mockSupabaseVazio);

        // Cria reserva
        const reservaOrfa = await criarReservaUpload({
            storagePath: 'demandas/2026/11/foto-deletada-antes-de-salvar.jpg',
            nomeOriginal: 'foto_removida.jpg',
            mimeType: 'image/jpeg',
            tamanhoBytes: 15000,
            provedor: 'supabase'
        });

        await assert.rejects(
            () => registrarDemanda(
                cpfValido,
                'Demanda com objeto ausente no bucket',
                'Rua 1, 2',
                null,
                null,
                null,
                null,
                null,
                reservaOrfa.uploadToken
            ),
            (err: any) => {
                return err instanceof AppError &&
                    err.statusCode === 404 &&
                    err.codigo === 'E_STORAGE_OBJETO_NAO_ENCONTRADO';
            }
        );

        // A reserva deve ter sido marcada como 'orfao'
        const snapshot = await db.collection('uploads_pendentes').doc(reservaOrfa.tokenHash).get();
        assert.strictEqual(snapshot.data()?.status, 'orfao');
    });

    it('Fluxo 5 (Cenário A): Reserva vencida antes da submissão deve ser persistida como expirada no Firestore sem criar demanda', async () => {
        // 1. Simula arquivo existente no bucket
        const mockSupabase: any = {
            storage: {
                from: () => ({
                    list: async (_pasta: string, opts: any) => ({
                        data: [{ name: opts.search }],
                        error: null
                    })
                })
            }
        };
        setCustomSupabaseClient(mockSupabase);

        // 2. Cria a reserva de upload temporária
        const reserva = await criarReservaUpload({
            storagePath: 'demandas/2026/11/foto-vencida-antes.jpg',
            nomeOriginal: 'foto_antiga.jpg',
            mimeType: 'image/jpeg',
            tamanhoBytes: 25000,
            provedor: 'supabase'
        });

        // 3. Força a data de expiração para o passado (expirou há 10 minutos)
        const storeReservas = inMemoryDb.get('uploads_pendentes')!;
        const dadosArmazenados = storeReservas.get(reserva.tokenHash);
        dadosArmazenados.expira_em = new Date(Date.now() - 10 * 60 * 1000).toISOString();
        storeReservas.set(reserva.tokenHash, dadosArmazenados);

        // Limpa store de demandas para garantir verificação estrita
        inMemoryDb.get('demandas')?.clear();

        // 4. Submete a criação da demanda informando a reserva vencida
        await assert.rejects(
            () => registrarDemanda(
                cpfValido,
                'Tentativa de submissão com foto vencida antes',
                'Av Principal, 100',
                null,
                null,
                null,
                null,
                null,
                reserva.uploadToken
            ),
            (err: any) => {
                return err instanceof AppError &&
                    err.statusCode === 400 &&
                    err.codigo === 'E_UPLOAD_RESERVA_EXPIRADA';
            }
        );

        // 5. Verifica que o status foi persistido como 'expirado' no Firestore
        const snapshotReserva = await db.collection('uploads_pendentes').doc(reserva.tokenHash).get();
        assert.ok(snapshotReserva.exists);
        const dadosFinais = snapshotReserva.data() as ReservaUpload;
        assert.strictEqual(dadosFinais.status, 'expirado');
        assert.strictEqual(dadosFinais.demanda_id, null);
        assert.strictEqual(dadosFinais.consumido_em, null);

        // 6. Confirma que NENHUMA demanda ou histórico foi persistido
        const storeDemandas = inMemoryDb.get('demandas');
        assert.strictEqual(storeDemandas?.size || 0, 0);
    });

    it('Fluxo 6 (Cenário B): Reserva que expira na transação deve comitar status expirado sem sofrer rollback', async () => {
        // 1. Simula arquivo existente no bucket
        const mockSupabase: any = {
            storage: {
                from: () => ({
                    list: async (_pasta: string, opts: any) => ({
                        data: [{ name: opts.search }],
                        error: null
                    })
                })
            }
        };
        setCustomSupabaseClient(mockSupabase);

        // 2. Cria reserva
        const reserva = await criarReservaUpload({
            storagePath: 'demandas/2026/11/foto-vencida-na-tx.jpg',
            nomeOriginal: 'foto_tx.jpg',
            mimeType: 'image/jpeg',
            tamanhoBytes: 25000,
            provedor: 'supabase'
        });

        // 3. Simula cenário onde passa pela pré-checagem fora da transação,
        // mas vence imediatamente antes/durante a execução da transação do Firestore
        const storeReservas = inMemoryDb.get('uploads_pendentes')!;

        // Na pré-checagem fora da transação (chamada get direta), simula que faltavam 5 segundos
        // Mas interceptamos o momento antes do runTransaction para expirar o documento
        const origRunTransaction = (db as any).runTransaction;
        (db as any).runTransaction = async (fn: any) => {
            // Documento vence agora antes do callback da transação
            const atual = storeReservas.get(reserva.tokenHash);
            atual.expira_em = new Date(Date.now() - 5000).toISOString();
            storeReservas.set(reserva.tokenHash, atual);

            return origRunTransaction(fn);
        };

        // Limpa store de demandas
        inMemoryDb.get('demandas')?.clear();

        // 4. Submete a demanda
        await assert.rejects(
            () => registrarDemanda(
                cpfValido,
                'Tentativa de submissão vencendo durante a transação',
                'Av Brasil, 500',
                null,
                null,
                null,
                null,
                null,
                reserva.uploadToken
            ),
            (err: any) => {
                return err instanceof AppError &&
                    err.statusCode === 400 &&
                    err.codigo === 'E_UPLOAD_RESERVA_EXPIRADA';
            }
        );

        // 5. Confirma que a atualização para 'expirado' FOI COMMITADA pela transação (sem rollback)
        const snapshotReserva = await db.collection('uploads_pendentes').doc(reserva.tokenHash).get();
        assert.ok(snapshotReserva.exists);
        const dadosFinais = snapshotReserva.data() as ReservaUpload;
        assert.strictEqual(dadosFinais.status, 'expirado');
        assert.strictEqual(dadosFinais.demanda_id, null);

        // 6. Confirma que nenhuma demanda foi criada
        const storeDemandas = inMemoryDb.get('demandas');
        assert.strictEqual(storeDemandas?.size || 0, 0);
    });

    it('Fluxo 7 (Cenário C): Reserva já consumida não deve ser sobrescrita para expirada e rejeita com conflito 409', async () => {
        // 1. Simula arquivo existente no bucket
        const mockSupabase: any = {
            storage: {
                from: () => ({
                    list: async (_pasta: string, opts: any) => ({
                        data: [{ name: opts.search }],
                        error: null
                    }),
                    createSignedUrl: async () => ({
                        data: { signedUrl: 'https://mock.supabase.co/signed/foto.jpg' },
                        error: null
                    })
                })
            }
        };
        setCustomSupabaseClient(mockSupabase);

        // 2. Cria reserva e consome registrando primeira demanda válida
        const reserva = await criarReservaUpload({
            storagePath: 'demandas/2026/11/foto-concorrente.jpg',
            nomeOriginal: 'foto_concorrente.jpg',
            mimeType: 'image/jpeg',
            tamanhoBytes: 25000,
            provedor: 'supabase'
        });

        const dem1 = await registrarDemanda(
            cpfValido,
            'Primeira demanda que consome a reserva',
            'Rua A, 1',
            null,
            null,
            null,
            null,
            null,
            reserva.uploadToken
        );

        assert.ok(dem1.demanda.id);

        // 3. Força a data de expiração no documento para o passado, mas o status já é 'consumido'
        const storeReservas = inMemoryDb.get('uploads_pendentes')!;
        const dadosConsumidos = storeReservas.get(reserva.tokenHash);
        assert.strictEqual(dadosConsumidos.status, 'consumido');
        dadosConsumidos.expira_em = new Date(Date.now() - 10000).toISOString();
        storeReservas.set(reserva.tokenHash, dadosConsumidos);

        // 4. Tentativa concorrente ou posterior de reutilizar o token vencido mas já consumido
        await assert.rejects(
            () => registrarDemanda(
                cpfValido,
                'Segunda demanda tentando usar token já consumido',
                'Rua B, 2',
                null,
                null,
                null,
                null,
                null,
                reserva.uploadToken
            ),
            (err: any) => {
                return err instanceof AppError &&
                    err.statusCode === 409 &&
                    err.codigo === 'E_UPLOAD_RESERVA_CONSUMIDA';
            }
        );

        // 5. O status no Firestore DEVE permanecer 'consumido', preservando o vínculo com a primeira demanda
        const snapshotReserva = await db.collection('uploads_pendentes').doc(reserva.tokenHash).get();
        const dadosFinais = snapshotReserva.data() as ReservaUpload;
        assert.strictEqual(dadosFinais.status, 'consumido');
        assert.strictEqual(dadosFinais.demanda_id, dem1.demanda.id);
    });
});
