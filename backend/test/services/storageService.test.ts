import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert';
import {
    extrairReferenciaEstavel,
    gerarUrlAssinada,
    resolverUrlFotoParaLeitura,
    resolverUrlsFotoParaLeitura,
    salvarFoto,
    excluirFotoStorage,
    verificarExistenciaObjetoStorage
} from '../../src/services/storageService.js';
import {
    setCustomSupabaseClient,
    validarConfiguracaoProducao,
    obterChavePrivadaSupabase,
    isSupabaseStorageConfigured
} from '../../src/config/supabase.js';
import { AppError } from '../../src/utils/AppError.js';

describe('StorageService (Supabase Storage & Fallback Local)', () => {
    const jpegValido = Buffer.concat([
        Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]),
        Buffer.alloc(64)
    ]);

    beforeEach(() => {
        // Limpa mock antes de cada teste
        setCustomSupabaseClient(null);
    });

    afterEach(() => {
        setCustomSupabaseClient(null);
    });

    describe('extrairReferenciaEstavel', () => {
        it('deve retornar null para valores vazios ou não-strings', () => {
            assert.strictEqual(extrairReferenciaEstavel(null), null);
            assert.strictEqual(extrairReferenciaEstavel(undefined), null);
            assert.strictEqual(extrairReferenciaEstavel(''), null);
            assert.strictEqual(extrairReferenciaEstavel('   '), null);
        });

        it('deve preservar caminho canônico puro (demandas/AAAA/MM/foto.ext)', () => {
            const caminho = 'demandas/2026/11/foto-12345-uuid.jpg';
            assert.strictEqual(extrairReferenciaEstavel(caminho), caminho);
        });

        it('deve remover protocolo interno supabase://', () => {
            const comProtocolo = 'supabase://demandas/2026/11/foto-abc-123.png';
            assert.strictEqual(
                extrairReferenciaEstavel(comProtocolo),
                'demandas/2026/11/foto-abc-123.png'
            );
        });

        it('deve extrair o caminho canônico a partir de uma Signed URL do Supabase', () => {
            const signedUrl = 'https://meuprojeto.supabase.co/storage/v1/object/sign/demandas-fotos/demandas/2026/11/foto-uuid-999.jpg?token=eyJhbGciOi...';
            assert.strictEqual(
                extrairReferenciaEstavel(signedUrl),
                'demandas/2026/11/foto-uuid-999.jpg'
            );
        });

        it('deve extrair o caminho canônico a partir de uma URL pública do Supabase', () => {
            const publicUrl = 'https://meuprojeto.supabase.co/storage/v1/object/public/demandas-fotos/demandas/2026/11/foto-uuid-888.webp';
            assert.strictEqual(
                extrairReferenciaEstavel(publicUrl),
                'demandas/2026/11/foto-uuid-888.webp'
            );
        });

        it('deve preservar URLs legadas locais intactas sem alteração', () => {
            const urlLegadaCompleta = 'http://localhost:3000/uploads/foto-legada-123.jpg';
            assert.strictEqual(extrairReferenciaEstavel(urlLegadaCompleta), urlLegadaCompleta);

            const urlLegadaRelativa = '/uploads/foto-legada-123.jpg';
            assert.strictEqual(extrairReferenciaEstavel(urlLegadaRelativa), urlLegadaRelativa);
        });
    });

    describe('gerarUrlAssinada', () => {
        it('deve retornar null se o Supabase não estiver configurado', async () => {
            setCustomSupabaseClient(null);
            const resultado = await gerarUrlAssinada('demandas/2026/11/foto.jpg');
            assert.strictEqual(resultado, null);
        });

        it('deve gerar Signed URL quando o client do Supabase responder com sucesso', async () => {
            let bucketConsultado = '';
            let pathConsultado = '';
            let ttlConsultado = 0;

            const mockClient: any = {
                storage: {
                    from: (bucket: string) => {
                        bucketConsultado = bucket;
                        return {
                            createSignedUrl: async (caminho: string, ttl: number) => {
                                pathConsultado = caminho;
                                ttlConsultado = ttl;
                                return {
                                    data: { signedUrl: `https://supabase.mock/storage/v1/object/sign/${bucket}/${caminho}?token=mockToken` },
                                    error: null
                                };
                            }
                        };
                    }
                }
            };

            setCustomSupabaseClient(mockClient);

            const url = await gerarUrlAssinada('demandas/2026/11/foto-teste.jpg', 3600);

            assert.strictEqual(bucketConsultado, 'demandas-fotos');
            assert.strictEqual(pathConsultado, 'demandas/2026/11/foto-teste.jpg');
            assert.strictEqual(ttlConsultado, 3600);
            assert.ok(url?.includes('signedUrl') || url?.includes('token=mockToken'));
        });
    });

    describe('resolverUrlFotoParaLeitura', () => {
        it('deve retornar null se a referência for nula ou vazia', async () => {
            assert.strictEqual(await resolverUrlFotoParaLeitura(null), null);
            assert.strictEqual(await resolverUrlFotoParaLeitura(undefined), null);
            assert.strictEqual(await resolverUrlFotoParaLeitura(''), null);
        });

        it('deve retornar a URL local inalterada para registros legados (/uploads/)', async () => {
            const urlLegada = 'http://localhost:3000/uploads/foto-legada.jpg';
            const resolvida = await resolverUrlFotoParaLeitura(urlLegada);
            assert.strictEqual(resolvida, urlLegada);
        });

        it('deve gerar Signed URL fresca para caminho do Supabase quando configurado', async () => {
            const mockClient: any = {
                storage: {
                    from: () => ({
                        createSignedUrl: async (caminho: string) => ({
                            data: { signedUrl: `https://signed.supabase/${caminho}?token=abc` },
                            error: null
                        })
                    })
                }
            };
            setCustomSupabaseClient(mockClient);

            const resolvida = await resolverUrlFotoParaLeitura('demandas/2026/11/foto-nova.jpg');
            assert.strictEqual(resolvida, 'https://signed.supabase/demandas/2026/11/foto-nova.jpg?token=abc');
        });

        it('deve retornar null (sem foto) se o Supabase falhar na assinatura, sem expor o caminho interno', async () => {
            const mockClient: any = {
                storage: {
                    from: () => ({
                        createSignedUrl: async () => ({
                            data: null,
                            error: { message: 'Bucket not found' }
                        })
                    })
                }
            };
            setCustomSupabaseClient(mockClient);

            const caminho = 'demandas/2026/11/foto-inexistente.jpg';
            const resolvida = await resolverUrlFotoParaLeitura(caminho);
            assert.strictEqual(resolvida, null);
        });

        it('local:// vira link do disco local, e a lista assina várias fotos numa chamada só', async () => {
            assert.match(String(await resolverUrlFotoParaLeitura('local://uploads/foto-abc.png')), /^http:\/\/[^/]+\/uploads\/foto-abc\.png$/);

            let chamadas = 0;
            setCustomSupabaseClient({
                storage: {
                    from: () => ({
                        createSignedUrls: async (paths: string[]) => {
                            chamadas++;
                            return { data: paths.map((p) => ({ path: p, signedUrl: `https://assinado/${p}` })), error: null };
                        },
                    }),
                },
            } as any);
            const urls = await resolverUrlsFotoParaLeitura([
                'postagens/2026/11/foto-a.jpg',
                null,
                'http://localhost:3000/uploads/foto-b.png',
                'demandas/2026/11/foto-c.jpg',
            ]);
            assert.deepStrictEqual(urls, [
                'https://assinado/postagens/2026/11/foto-a.jpg',
                null,
                'http://localhost:3000/uploads/foto-b.png',
                'https://assinado/demandas/2026/11/foto-c.jpg',
            ]);
            assert.strictEqual(chamadas, 1);
        });
    });

    describe('salvarFoto', () => {
        it('deve fazer upload no Supabase com bucket privado e gerar URL assinada temporária', async () => {
            let arquivoEnviado: any = null;
            let bucketUtilizado = '';
            let pathGravado = '';

            const mockClient: any = {
                storage: {
                    from: (bucket: string) => {
                        bucketUtilizado = bucket;
                        return {
                            upload: async (caminho: string, body: Buffer, options: any) => {
                                pathGravado = caminho;
                                arquivoEnviado = { body, options };
                                return { data: { path: caminho }, error: null };
                            },
                            createSignedUrl: async (caminho: string) => {
                                return {
                                    data: { signedUrl: `https://supabase.mock/signed/${caminho}?token=xyz` },
                                    error: null
                                };
                            }
                        };
                    }
                }
            };

            setCustomSupabaseClient(mockClient);

            const fakeFile = {
                name: 'foto_evidencia.jpg',
                type: 'image/jpeg',
                size: jpegValido.length,
                arrayBuffer: async () => jpegValido.buffer.slice(
                    jpegValido.byteOffset,
                    jpegValido.byteOffset + jpegValido.byteLength
                )
            };

            const resultado = await salvarFoto(fakeFile);

            assert.strictEqual(resultado.provedor, 'supabase');
            assert.strictEqual(bucketUtilizado, 'demandas-fotos');
            assert.ok(pathGravado.startsWith('demandas/'));
            assert.ok(pathGravado.endsWith('.jpg'));
            assert.strictEqual(resultado.storagePath, pathGravado);
            assert.ok(resultado.url.includes('https://supabase.mock/signed/'));
            assert.strictEqual(resultado.tipo, 'image/jpeg');
            assert.strictEqual(resultado.nomeOriginal, 'foto_evidencia.jpg');
            assert.strictEqual(arquivoEnviado.options.contentType, 'image/jpeg');
            assert.strictEqual(arquivoEnviado.options.upsert, false);
        });

        it('deve fazer fallback para armazenamento local no disco quando Supabase não estiver configurado', async () => {
            setCustomSupabaseClient(null);
            // Assegura que variáveis de ambiente do Supabase não estão ativas
            const oldUrl = process.env.SUPABASE_URL;
            const oldKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
            const oldSecretKey = process.env.SUPABASE_SECRET_KEY;
            delete process.env.SUPABASE_URL;
            delete process.env.SUPABASE_SERVICE_ROLE_KEY;
            delete process.env.SUPABASE_SECRET_KEY;

            try {
                const fakeFile = {
                    name: 'teste_local.jpg',
                    type: 'image/jpeg',
                    size: jpegValido.length,
                    arrayBuffer: async () => jpegValido.buffer.slice(
                        jpegValido.byteOffset,
                        jpegValido.byteOffset + jpegValido.byteLength
                    )
                };

                const resultado = await salvarFoto(fakeFile);

                assert.strictEqual(resultado.provedor, 'local');
                assert.ok(
                    resultado.storagePath === null || resultado.storagePath.startsWith('local://uploads/foto-'),
                    'storagePath deve ser null ou local://'
                );
                assert.ok(resultado.url.includes('/uploads/foto-'));
                assert.ok(resultado.url.endsWith('.jpg'));
            } finally {
                if (oldUrl) process.env.SUPABASE_URL = oldUrl; else delete process.env.SUPABASE_URL;
                if (oldKey) process.env.SUPABASE_SERVICE_ROLE_KEY = oldKey; else delete process.env.SUPABASE_SERVICE_ROLE_KEY;
                if (oldSecretKey) process.env.SUPABASE_SECRET_KEY = oldSecretKey; else delete process.env.SUPABASE_SECRET_KEY;
            }
        });

        it('deve bloquear fallback local e lançar erro 500 se o ambiente for de produção e Supabase não estiver configurado', async () => {
            setCustomSupabaseClient(null);
            const oldNodeEnv = process.env.NODE_ENV;
            const oldUrl = process.env.SUPABASE_URL;
            const oldKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
            const oldSecretKey = process.env.SUPABASE_SECRET_KEY;

            process.env.NODE_ENV = 'production';
            delete process.env.SUPABASE_URL;
            delete process.env.SUPABASE_SERVICE_ROLE_KEY;
            delete process.env.SUPABASE_SECRET_KEY;

            try {
                const fakeFile = {
                    name: 'teste_prod.jpg',
                    type: 'image/jpeg',
                    size: jpegValido.length,
                    arrayBuffer: async () => jpegValido.buffer.slice(
                        jpegValido.byteOffset,
                        jpegValido.byteOffset + jpegValido.byteLength
                    )
                };

                await assert.rejects(
                    () => salvarFoto(fakeFile),
                    (err: any) => {
                        return err instanceof AppError &&
                            err.statusCode === 500 &&
                            err.codigo === 'E_STORAGE_PRODUCAO_NAO_CONFIGURADO';
                    }
                );
            } finally {
                process.env.NODE_ENV = oldNodeEnv;
                if (oldUrl) process.env.SUPABASE_URL = oldUrl; else delete process.env.SUPABASE_URL;
                if (oldKey) process.env.SUPABASE_SERVICE_ROLE_KEY = oldKey; else delete process.env.SUPABASE_SERVICE_ROLE_KEY;
                if (oldSecretKey) process.env.SUPABASE_SECRET_KEY = oldSecretKey; else delete process.env.SUPABASE_SECRET_KEY;
            }
        });
    });

    describe('excluirFotoStorage', () => {
        it('deve invocar remoção de objeto no Supabase Storage para caminho canônico', async () => {
            let caminhosRemovidos: string[] = [];

            const mockClient: any = {
                storage: {
                    from: () => ({
                        remove: async (paths: string[]) => {
                            caminhosRemovidos = paths;
                            return { data: [{ name: paths[0] }], error: null };
                        }
                    })
                }
            };
            setCustomSupabaseClient(mockClient);

            const sucesso = await excluirFotoStorage('demandas/2026/11/foto-deletar.jpg');
            assert.strictEqual(sucesso, true);
            assert.deepStrictEqual(caminhosRemovidos, ['demandas/2026/11/foto-deletar.jpg']);
        });

        it('deve ignorar com segurança remoção de URLs locais legadas sem erros', async () => {
            const sucesso = await excluirFotoStorage('http://localhost:3000/uploads/foto-antiga.jpg');
            assert.strictEqual(sucesso, true);
        });
    });

    describe('verificarExistenciaObjetoStorage', () => {
        it('deve retornar false se o caminho for nulo ou vazio', async () => {
            assert.strictEqual(await verificarExistenciaObjetoStorage(''), false);
            assert.strictEqual(await verificarExistenciaObjetoStorage(null as any), false);
        });

        it('deve retornar true quando o objeto for encontrado no bucket do Supabase', async () => {
            const mockClient: any = {
                storage: {
                    from: () => ({
                        list: async (_pasta: string, opts: any) => ({
                            data: [{ name: opts.search }],
                            error: null
                        })
                    })
                }
            };
            setCustomSupabaseClient(mockClient);

            const existe = await verificarExistenciaObjetoStorage('demandas/2026/11/foto-existe.jpg');
            assert.strictEqual(existe, true);
        });

        it('deve retornar false quando o objeto não for encontrado no bucket do Supabase', async () => {
            const mockClient: any = {
                storage: {
                    from: () => ({
                        list: async () => ({
                            data: [],
                            error: null
                        })
                    })
                }
            };
            setCustomSupabaseClient(mockClient);

            const existe = await verificarExistenciaObjetoStorage('demandas/2026/11/foto-nao-existe.jpg');
            assert.strictEqual(existe, false);
        });
    });

    describe('validarConfiguracaoProducao (Boot Fail-Fast)', () => {
        const oldNodeEnv = process.env.NODE_ENV;
        const oldUrl = process.env.SUPABASE_URL;
        const oldKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
        const oldSecretKey = process.env.SUPABASE_SECRET_KEY;
        const oldBucket = process.env.SUPABASE_STORAGE_BUCKET;

        afterEach(() => {
            process.env.NODE_ENV = oldNodeEnv;
            if (oldUrl) process.env.SUPABASE_URL = oldUrl; else delete process.env.SUPABASE_URL;
            if (oldKey) process.env.SUPABASE_SERVICE_ROLE_KEY = oldKey; else delete process.env.SUPABASE_SERVICE_ROLE_KEY;
            if (oldSecretKey) process.env.SUPABASE_SECRET_KEY = oldSecretKey; else delete process.env.SUPABASE_SECRET_KEY;
            if (oldBucket) process.env.SUPABASE_STORAGE_BUCKET = oldBucket; else delete process.env.SUPABASE_STORAGE_BUCKET;
        });

        it('deve retornar valido: true em desenvolvimento mesmo sem credenciais do Supabase', () => {
            process.env.NODE_ENV = 'development';
            delete process.env.SUPABASE_URL;
            delete process.env.SUPABASE_SERVICE_ROLE_KEY;
            delete process.env.SUPABASE_SECRET_KEY;

            const res = validarConfiguracaoProducao();
            assert.strictEqual(res.valido, true);
        });

        it('deve retornar valido: false em produção quando SUPABASE_URL não estiver configurada', () => {
            process.env.NODE_ENV = 'production';
            delete process.env.SUPABASE_URL;
            delete process.env.SUPABASE_SECRET_KEY;
            process.env.SUPABASE_SERVICE_ROLE_KEY = 'super-secret-key-com-tamanho-longo-12345';

            const res = validarConfiguracaoProducao();
            assert.strictEqual(res.valido, false);
            assert.ok(res.motivo?.includes('SUPABASE_URL'));
        });

        it('deve retornar valido: false em produção quando SUPABASE_URL possuir formato inválido', () => {
            process.env.NODE_ENV = 'production';
            process.env.SUPABASE_URL = 'not-a-valid-url';
            delete process.env.SUPABASE_SECRET_KEY;
            process.env.SUPABASE_SERVICE_ROLE_KEY = 'super-secret-key-com-tamanho-longo-12345';

            const res = validarConfiguracaoProducao();
            assert.strictEqual(res.valido, false);
            assert.ok(res.motivo?.includes('não é uma URL válida'));
        });

        it('deve retornar valido: false em produção quando nenhuma chave de serviço estiver configurada ou for muito curta', () => {
            process.env.NODE_ENV = 'production';
            process.env.SUPABASE_URL = 'https://meuprojeto.supabase.co';
            delete process.env.SUPABASE_SERVICE_ROLE_KEY;
            delete process.env.SUPABASE_SECRET_KEY;

            const resSemKey = validarConfiguracaoProducao();
            assert.strictEqual(resSemKey.valido, false);
            assert.ok(resSemKey.motivo?.includes('SUPABASE_SERVICE_ROLE_KEY'));

            process.env.SUPABASE_SERVICE_ROLE_KEY = 'curta';
            delete process.env.SUPABASE_SECRET_KEY;
            const resKeyCurta = validarConfiguracaoProducao();
            assert.strictEqual(resKeyCurta.valido, false);
            assert.ok(resKeyCurta.motivo?.includes('comprimento insuficiente'));
        });

        it('deve retornar valido: true em produção configurado somente com SUPABASE_SERVICE_ROLE_KEY legada', () => {
            process.env.NODE_ENV = 'production';
            process.env.SUPABASE_URL = 'https://meuprojeto.supabase.co';
            delete process.env.SUPABASE_SECRET_KEY;
            process.env.SUPABASE_SERVICE_ROLE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.super-long-service-role-key-test';
            process.env.SUPABASE_STORAGE_BUCKET = 'demandas-fotos';

            const res = validarConfiguracaoProducao();
            assert.strictEqual(res.valido, true);
        });

        it('deve retornar valido: true em produção configurado somente com nova SUPABASE_SECRET_KEY', () => {
            process.env.NODE_ENV = 'production';
            process.env.SUPABASE_URL = 'https://meuprojeto.supabase.co';
            delete process.env.SUPABASE_SERVICE_ROLE_KEY;
            process.env.SUPABASE_SECRET_KEY = 'sb_secret_novachave_1234567890abcdef1234567890abcdef';
            process.env.SUPABASE_STORAGE_BUCKET = 'demandas-fotos';

            const res = validarConfiguracaoProducao();
            assert.strictEqual(res.valido, true);
        });

        it('deve retornar valido: true em produção com ambas configuradas, priorizando SUPABASE_SECRET_KEY', () => {
            process.env.NODE_ENV = 'production';
            process.env.SUPABASE_URL = 'https://meuprojeto.supabase.co';
            process.env.SUPABASE_SECRET_KEY = 'sb_secret_prioritaria_1234567890abcdef12345';
            process.env.SUPABASE_SERVICE_ROLE_KEY = 'curta'; // Legada inválida proposital para comprovar priorização
            process.env.SUPABASE_STORAGE_BUCKET = 'demandas-fotos';

            const res = validarConfiguracaoProducao();
            assert.strictEqual(res.valido, true);
        });
    });

    describe('obterChavePrivadaSupabase (Resolução de Chave Dual)', () => {
        const oldSecretKey = process.env.SUPABASE_SECRET_KEY;
        const oldServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

        afterEach(() => {
            if (oldSecretKey) process.env.SUPABASE_SECRET_KEY = oldSecretKey; else delete process.env.SUPABASE_SECRET_KEY;
            if (oldServiceRoleKey) process.env.SUPABASE_SERVICE_ROLE_KEY = oldServiceRoleKey; else delete process.env.SUPABASE_SERVICE_ROLE_KEY;
        });

        it('deve resolver chave corretamente quando apenas SUPABASE_SECRET_KEY estiver configurada', () => {
            process.env.SUPABASE_SECRET_KEY = 'sb_secret_chave_exclusiva_1234567890';
            delete process.env.SUPABASE_SERVICE_ROLE_KEY;

            assert.strictEqual(obterChavePrivadaSupabase(), 'sb_secret_chave_exclusiva_1234567890');
        });

        it('deve resolver chave corretamente quando apenas SUPABASE_SERVICE_ROLE_KEY legada estiver configurada', () => {
            delete process.env.SUPABASE_SECRET_KEY;
            process.env.SUPABASE_SERVICE_ROLE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.legacy';

            assert.strictEqual(obterChavePrivadaSupabase(), 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.legacy');
        });

        it('deve priorizar SUPABASE_SECRET_KEY quando ambas estiverem configuradas', () => {
            process.env.SUPABASE_SECRET_KEY = 'sb_secret_prioritaria';
            process.env.SUPABASE_SERVICE_ROLE_KEY = 'eyJ_legada_secundaria';

            assert.strictEqual(obterChavePrivadaSupabase(), 'sb_secret_prioritaria');
        });

        it('deve retornar undefined quando nenhuma das duas variáveis estiver configurada', () => {
            delete process.env.SUPABASE_SECRET_KEY;
            delete process.env.SUPABASE_SERVICE_ROLE_KEY;

            assert.strictEqual(obterChavePrivadaSupabase(), undefined);
        });

        it('isSupabaseStorageConfigured deve refletir adequadamente suporte dual', () => {
            const oldUrl = process.env.SUPABASE_URL;
            try {
                process.env.SUPABASE_URL = 'https://test.supabase.co';

                // Caso 1: somente secret key
                process.env.SUPABASE_SECRET_KEY = 'sb_secret_12345678901234567890';
                delete process.env.SUPABASE_SERVICE_ROLE_KEY;
                assert.strictEqual(isSupabaseStorageConfigured(), true);

                // Caso 2: somente service role key
                delete process.env.SUPABASE_SECRET_KEY;
                process.env.SUPABASE_SERVICE_ROLE_KEY = 'eyJ_12345678901234567890';
                assert.strictEqual(isSupabaseStorageConfigured(), true);

                // Caso 3: nenhuma key
                delete process.env.SUPABASE_SECRET_KEY;
                delete process.env.SUPABASE_SERVICE_ROLE_KEY;
                assert.strictEqual(isSupabaseStorageConfigured(), false);
            } finally {
                if (oldUrl) process.env.SUPABASE_URL = oldUrl; else delete process.env.SUPABASE_URL;
            }
        });
    });
});
