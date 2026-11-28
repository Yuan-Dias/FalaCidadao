import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert';
import crypto from 'node:crypto';
import { db } from '../../src/config/firebase.js';
import { registrarDemanda } from '../../src/services/demandaService.js';
import { classificadorWorker } from '../../src/services/classificadorWorker.js';
import { podeAcessarSetor, atualizarDemandaAdmin, obterDemandaPorIdAdmin } from '../../src/services/adminDemandaService.js';
import { StatusProcessamentoClassificacao, StatusRevisaoClassificacao, DemandaStatus } from '@falacidadao/shared';
import { AppError } from '../../src/utils/AppError.js';

describe('Missão 19: Triagem de Setores sem Caça-Palavras Legado', () => {
    const cpfValido = '52998224725';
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
    let demandasEnfileiradas: Array<{ id: string; descricao: string }> = [];

    beforeEach(() => {
        inMemoryDb.clear();
        demandasEnfileiradas = [];

        originalEnfileirar = classificadorWorker.enfileirarClassificacao;
        classificadorWorker.enfileirarClassificacao = (id: string, descricao: string) => {
            demandasEnfileiradas.push({ id, descricao });
        };

        originalCollection = db.collection.bind(db);
        originalRunTransaction = db.runTransaction.bind(db);
        originalBatch = db.batch.bind(db);

        (db as any).batch = () => {
            const ops: Array<() => void> = [];
            return {
                set: (ref: any, data: any) => {
                    ops.push(() => {
                        const col = ref._colName || 'demandas';
                        const colStore = getStore(col);
                        const cur = colStore.get(ref.id) || {};
                        colStore.set(ref.id, { ...cur, ...JSON.parse(JSON.stringify(data)) });
                    });
                },
                update: (ref: any, data: any) => {
                    ops.push(() => {
                        const col = ref._colName || 'demandas';
                        const colStore = getStore(col);
                        const cur = colStore.get(ref.id) || {};
                        colStore.set(ref.id, { ...cur, ...JSON.parse(JSON.stringify(data)) });
                    });
                },
                commit: async () => {
                    ops.forEach(op => op());
                }
            };
        };

        (db as any).collection = (colName: string) => {
            const store = getStore(colName);

            const docFn = (docId?: string) => {
                const id = docId || crypto.randomUUID();
                const docRef: any = {
                    id,
                    _colName: colName,
                    collection: (subCol: string) => ({
                        doc: (subId?: string) => ({
                            id: subId || crypto.randomUUID(),
                            _colName: `${colName}/${id}/${subCol}`,
                            set: async (data: any) => {
                                const subStore = getStore(`${colName}/${id}/${subCol}`);
                                subStore.set(subId || crypto.randomUUID(), JSON.parse(JSON.stringify(data)));
                            }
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
                        const current = store.get(id) || {};
                        const updated = { ...current, ...JSON.parse(JSON.stringify(data)) };
                        store.set(id, updated);
                    }
                };
                return docRef;
            };

            const queryObj: any = {
                where: () => queryObj,
                orderBy: () => queryObj,
                limit: () => queryObj,
                startAfter: () => queryObj,
                get: async () => {
                    const docs = Array.from(store.entries()).map(([id, data]) => ({
                        id,
                        exists: true,
                        data: () => JSON.parse(JSON.stringify(data))
                    }));
                    return { docs, size: docs.length, empty: docs.length === 0 };
                },
                doc: docFn
            };

            return queryObj;
        };

        (db as any).runTransaction = async (updateFunction: (transaction: any) => Promise<any>) => {
            const transactionFake: any = {
                get: async (ref: any) => {
                    const colName = 'configuracoes';
                    const store = getStore(colName);
                    const current = store.get(ref.id);
                    return {
                        exists: !!current,
                        data: () => current ? JSON.parse(JSON.stringify(current)) : undefined
                    };
                },
                set: (ref: any, data: any) => {
                    const store = getStore('configuracoes');
                    store.set(ref.id, JSON.parse(JSON.stringify(data)));
                },
                update: (ref: any, data: any) => {
                    const store = getStore('configuracoes');
                    const cur = store.get(ref.id) || {};
                    store.set(ref.id, { ...cur, ...JSON.parse(JSON.stringify(data)) });
                }
            };
            return await updateFunction(transactionFake);
        };
    });

    afterEach(() => {
        classificadorWorker.enfileirarClassificacao = originalEnfileirar;
        db.collection = originalCollection;
        db.runTransaction = originalRunTransaction;
        db.batch = originalBatch;
    });

    it('1. registrarDemanda deve SEMPRE criar demanda com setor: null e status_classificacao: PENDENTE', async () => {
        // Frase que no mecanismo legado casava com "Meio Ambiente" (caso concreto 2026000157)
        const resultado = await registrarDemanda(cpfValido, 'Queda de árvore');

        assert.strictEqual(resultado.demanda.setor, null, 'Setor inicial deve ser estritamente null');
        assert.strictEqual(
            resultado.demanda.status_classificacao,
            StatusProcessamentoClassificacao.PENDENTE,
            'Status de processamento deve ser PENDENTE'
        );
        assert.strictEqual(resultado.demanda.status, DemandaStatus.PENDENTE);
    });

    it('2. Frases clássicas de caça-palavras não sofrem pré-atribuição de setor', async () => {
        const casos = [
            'Lâmpada queimada na rua',       // Antigo: Iluminação Pública
            'Buraco enorme no asfalto',       // Antigo: Infraestrutura
            'Lixo acumulado na calçada',      // Antigo: Limpeza Urbana
            'Vazamento de água e esgoto',     // Antigo: Saneamento
            'Semáforo apagado no cruzamento', // Antigo: Mobilidade Urbana
            'Posto de saúde sem remédio',     // Antigo: Saúde
            'Falta de merenda na escola'      // Antigo: Educação
        ];

        for (const texto of casos) {
            const res = await registrarDemanda(cpfValido, texto);
            assert.strictEqual(res.demanda.setor, null, `Demanda com texto "${texto}" não deve ter setor atribuído`);
            assert.strictEqual(res.demanda.status_classificacao, StatusProcessamentoClassificacao.PENDENTE);
        }
    });

    it('3. Demanda sem setor é acessível pelo Gestor Geral mas BLOQUEADA para Secretarias', async () => {
        const gestor = { tipo: 'gestor', setor: null };
        const secMeioAmbiente = { tipo: 'secretaria', setor: 'Meio Ambiente' };
        const secObras = { tipo: 'secretaria', setor: 'Infraestrutura' };

        assert.strictEqual(podeAcessarSetor(gestor, null), true, 'Gestor geral tem acesso a demandas sem setor');
        assert.strictEqual(podeAcessarSetor(secMeioAmbiente, null), false, 'Secretaria não pode acessar demandas sem setor');
        assert.strictEqual(podeAcessarSetor(secObras, null), false, 'Secretaria de Obras não pode acessar demandas sem setor');
    });

    it('4. Simulação de Abstenção da IA: demanda permanece com setor: null', async () => {
        const { demanda } = await registrarDemanda(cpfValido, 'Queda de árvore');
        const store = getStore('demandas');
        const docId = demanda.id!; // Na nossa simulação docId

        // Simula o worker executando o MaxSim e decidindo por ABSTENCAO (score < 0.520)
        const atualizacaoWorker = {
            status_classificacao: StatusProcessamentoClassificacao.ABSTENCAO,
            sugestaoClassificacao: {
                setorSugerido: null,
                score: 0.415,
                margem: 0.012,
                alternativas: [
                    { setor: 'Meio Ambiente', score: 0.415 },
                    { setor: 'Defesa Civil', score: 0.403 }
                ],
                statusRevisao: StatusRevisaoClassificacao.ENCAMINHADA_TRIAGEM_MANUAL,
                modelo: 'sentence-transformers/all-MiniLM-L6-v2',
                dataClassificacao: new Date().toISOString()
            }
        };

        // Worker atualiza APENAS status_classificacao e sugestaoClassificacao; NUNCA altera setor
        const docExistente = store.get(docId);
        assert.ok(docExistente, 'Documento da demanda deve existir no banco');
        store.set(docId, { ...docExistente, ...atualizacaoWorker });

        const demandaAposWorker = store.get(docId);
        assert.strictEqual(demandaAposWorker.setor, null, 'Demanda em abstenção DEVE manter setor como null');
        assert.strictEqual(demandaAposWorker.status_classificacao, StatusProcessamentoClassificacao.ABSTENCAO);
        assert.strictEqual(demandaAposWorker.sugestaoClassificacao.setorSugerido, null);
    });

    it('5. Gestor Geral pode definir setor manualmente após abstenção', async () => {
        const { demanda } = await registrarDemanda(cpfValido, 'Queda de árvore');
        const store = getStore('demandas');
        const docId = demanda.id!;

        const gestor = { uid: 'gestor-1', email: 'gestor@prefeitura.gov.br', tipo: 'gestor', setor: null };

        // Gestor encaminha a demanda para Defesa Civil
        await atualizarDemandaAdmin(docId, { setor: 'Defesa Civil' }, gestor);

        const demandaAtualizada = store.get(docId);
        assert.strictEqual(demandaAtualizada.setor, 'Defesa Civil', 'Setor definitivo deve ser Defesa Civil');

        // Agora a secretaria da Defesa Civil tem acesso, mas Meio Ambiente não
        const secDefesaCivil = { tipo: 'secretaria', setor: 'Defesa Civil' };
        const secMeioAmbiente = { tipo: 'secretaria', setor: 'Meio Ambiente' };
        assert.strictEqual(podeAcessarSetor(secDefesaCivil, demandaAtualizada.setor), true);
        assert.strictEqual(podeAcessarSetor(secMeioAmbiente, demandaAtualizada.setor), false);
    });

    it('6. Secretaria não pode definir nem alterar setor (apenas Gestor tem permissão)', async () => {
        const { demanda } = await registrarDemanda(cpfValido, 'Queda de árvore');
        const docId = demanda.id!;
        const secretaria = { uid: 'sec-1', email: 'sec@prefeitura.gov.br', tipo: 'secretaria', setor: 'Meio Ambiente' };

        await assert.rejects(
            () => atualizarDemandaAdmin(docId, { setor: 'Meio Ambiente' }, secretaria),
            (err: any) => err instanceof AppError && err.statusCode === 403
        );
    });
});
