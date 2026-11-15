import { afterEach, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { renovarSessaoFirebase, validarCredenciaisSessao } from '../../src/services/sessaoService.js';
import { AppError } from '../../src/utils/AppError.js';

const apiKeyAnterior = process.env.FIREBASE_API_KEY;
beforeEach(() => { process.env.FIREBASE_API_KEY = 'chave-de-teste'; });
afterEach(() => {
    if (apiKeyAnterior === undefined) delete process.env.FIREBASE_API_KEY;
    else process.env.FIREBASE_API_KEY = apiKeyAnterior;
});

const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' }
});

const erroComStatus = (status: number) => (error: unknown): boolean =>
    error instanceof AppError && error.statusCode === status;

describe('Credenciais da sessão', () => {
    it('preserva as credenciais e converte a duração recebida do Firebase para segundos numéricos', () => {
        for (const expiresIn of ['3600', 3600]) {
            assert.deepEqual(validarCredenciaisSessao('id-de-teste', 'refresh-de-teste', expiresIn), {
                token: 'id-de-teste', refreshToken: 'refresh-de-teste', expiresIn: 3600
            });
        }
    });

    it('não aceita sucesso sem tokens completos nem duração válida', () => {
        for (const token of [undefined, null, '', ' ', 123, {}]) {
            assert.throws(() => validarCredenciaisSessao(token, 'refresh', '3600'), erroComStatus(502));
            assert.throws(() => validarCredenciaisSessao('id', token, '3600'), erroComStatus(502));
        }
        for (const expiresIn of [undefined, null, '', ' ', 'inválido', 0, -1, Infinity, true, {}]) {
            assert.throws(() => validarCredenciaisSessao('id', 'refresh', expiresIn), erroComStatus(502));
        }
    });
});

describe('Renovação pelo Firebase', () => {
    for (const refreshRecebido of ['refresh-original', 'refresh-substituto']) {
        it(`envia o formulário correto, não envia senha e preserva ${refreshRecebido}`, async (t) => {
            const fetchMock = t.mock.method(globalThis, 'fetch', async (url, options) => {
                assert.equal(String(url), 'https://securetoken.googleapis.com/v1/token?key=chave-de-teste');
                assert.equal(options?.method, 'POST');
                assert.deepEqual(options?.headers, { 'Content-Type': 'application/x-www-form-urlencoded' });
                assert.deepEqual(Object.fromEntries(new URLSearchParams(String(options?.body))), {
                    grant_type: 'refresh_token', refresh_token: 'refresh-original'
                });
                assert.ok(options?.signal instanceof AbortSignal);
                return json({ id_token: 'id-renovado', refresh_token: refreshRecebido, expires_in: '3600' });
            });

            assert.deepEqual(await renovarSessaoFirebase('refresh-original'), {
                token: 'id-renovado', refreshToken: refreshRecebido, expiresIn: 3600
            });
            assert.equal(fetchMock.mock.callCount(), 1);
        });
    }

    for (const codigo of ['TOKEN_EXPIRED', 'USER_DISABLED', 'USER_NOT_FOUND', 'INVALID_REFRESH_TOKEN', 'PROJECT_NUMBER_MISMATCH']) {
        it(`exige novo login quando o provedor retorna ${codigo}`, async (t) => {
            t.mock.method(globalThis, 'fetch', async () => json({ error: { message: codigo } }, 400));
            await assert.rejects(renovarSessaoFirebase('refresh-de-teste'), erroComStatus(401));
        });
    }

    it('preserva 429 tanto pelo status quanto pelo código de limite do provedor', async (t) => {
        const fetchMock = t.mock.method(globalThis, 'fetch', async () => json({ error: {} }, 429));
        await assert.rejects(renovarSessaoFirebase('refresh-de-teste'), erroComStatus(429));
        fetchMock.mock.mockImplementation(async () => json({ error: { message: 'TOO_MANY_ATTEMPTS_TRY_LATER' } }, 400));
        await assert.rejects(renovarSessaoFirebase('refresh-de-teste'), erroComStatus(429));
    });

    it('não transforma falha de conexão ou timeout em credencial inválida nem expõe o erro bruto', async (t) => {
        const fetchMock = t.mock.method(globalThis, 'fetch', async () => { throw new TypeError('detalhe-privado'); });
        for (const falha of [new TypeError('detalhe-privado'), new DOMException('detalhe-privado', 'TimeoutError')]) {
            fetchMock.mock.mockImplementation(async () => { throw falha; });
            await assert.rejects(renovarSessaoFirebase('refresh-de-teste'), (error: unknown) => {
                assert.ok(error instanceof AppError);
                assert.equal(error.statusCode, 503);
                assert.ok(!error.message.includes('detalhe-privado'));
                return true;
            });
        }
    });

    it('recusa HTML, JSON nulo e arrays em vez de simular uma sessão', async (t) => {
        const fetchMock = t.mock.method(globalThis, 'fetch', async () => new Response('<html>Erro</html>'));
        for (const response of [new Response('<html>Erro</html>'), json(null), json([])]) {
            fetchMock.mock.mockImplementation(async () => response);
            await assert.rejects(renovarSessaoFirebase('refresh-de-teste'), erroComStatus(502));
        }
    });

    it('recusa HTTP 200 sem as três credenciais esperadas', async (t) => {
        t.mock.method(globalThis, 'fetch', async () => json({ id_token: 'id-incompleto' }));
        await assert.rejects(renovarSessaoFirebase('refresh-de-teste'), erroComStatus(502));
    });

    it('trata erro desconhecido como problema do provedor, sem expor a mensagem externa', async (t) => {
        t.mock.method(globalThis, 'fetch', async () => json({ error: { message: 'detalhe-privado' } }, 500));
        await assert.rejects(renovarSessaoFirebase('refresh-de-teste'), (error: unknown) => {
            assert.ok(error instanceof AppError);
            assert.equal(error.statusCode, 502);
            assert.ok(!error.message.includes('detalhe-privado'));
            return true;
        });
    });

    it('não chama o provedor se falta configuração da API key', async (t) => {
        delete process.env.FIREBASE_API_KEY;
        const fetchMock = t.mock.method(globalThis, 'fetch', async () => json({}));
        await assert.rejects(renovarSessaoFirebase('refresh-de-teste'), erroComStatus(500));
        assert.equal(fetchMock.mock.callCount(), 0);
    });
});
