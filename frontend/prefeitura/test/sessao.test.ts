import { beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';

// Ambiente mínimo de navegador para o Node: dois Storages e window com eventos.
class StorageMemoria {
  private dados = new Map<string, string>();
  getItem(k: string) { return this.dados.get(k) ?? null; }
  setItem(k: string, v: string) { this.dados.set(k, v); }
  removeItem(k: string) { this.dados.delete(k); }
  clear() { this.dados.clear(); }
}
const g = globalThis as Record<string, unknown>;
g.localStorage = new StorageMemoria();
g.sessionStorage = new StorageMemoria();
g.window = new EventTarget();

const { apiFetch, criarSessao, obterSessao, salvarSessao, limparSessao, SessaoExpiradaError, EVENTO_SESSAO_ENCERRADA } =
  await import('../src/services/sessao.ts');

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { 'Content-Type': 'application/json' },
});

const servidor = (...respostas: Response[]) => {
  const chamadas: Array<{ url: string; auth: string | null; body?: string }> = [];
  const request: typeof fetch = async (input, options) => {
    chamadas.push({
      url: String(input),
      auth: new Headers(options?.headers).get('Authorization'),
      body: options?.body as string | undefined,
    });
    const r = respostas.shift();
    assert.ok(r, 'requisição inesperada');
    return r;
  };
  return { request, chamadas };
};

const sessaoValida = (expiraEm = Date.now() + 3_600_000) => ({ token: 'tk-1', refreshToken: 'rf-1', expiraEm });
const renovada = () => json({ sucesso: true, token: 'tk-2', refreshToken: 'rf-2', expiresIn: '3600' });

describe('Sessão da prefeitura', () => {
  beforeEach(() => {
    (localStorage as unknown as StorageMemoria).clear();
    (sessionStorage as unknown as StorageMemoria).clear();
  });

  it('criarSessao recusa resposta sem refreshToken ou com validade inválida', () => {
    assert.equal(criarSessao({ token: 't', expiresIn: '3600' }), null);
    assert.equal(criarSessao({ token: 't', refreshToken: 'r', expiresIn: 'abc' }), null);
    assert.equal(criarSessao({ token: 't', refreshToken: 'r', expiresIn: '0' }), null);
    assert.deepEqual(criarSessao({ token: ' t ', refreshToken: 'r', expiresIn: '10' }, 1000), {
      token: 't', refreshToken: 'r', expiraEm: 11_000,
    });
  });

  it('Lembrar de mim decide o armazenamento e limparSessao apaga ambos', () => {
    salvarSessao(sessaoValida(), true);
    assert.ok(localStorage.getItem('sessao'));
    salvarSessao(sessaoValida(), false);
    assert.equal(localStorage.getItem('sessao'), null, 'não deixa sessão antiga persistida');
    assert.ok(sessionStorage.getItem('sessao'));
    localStorage.setItem('token', 'legado');
    limparSessao();
    assert.equal(obterSessao(), null);
    assert.equal(localStorage.getItem('token'), null);
  });

  it('envia o Bearer e preserva os headers da chamada', async () => {
    salvarSessao(sessaoValida(), false);
    const s = servidor(json({ ok: 1 }));
    const r = await apiFetch('/api/admin/dashboard', { headers: { 'Content-Type': 'application/json' } }, s.request);
    assert.equal(r.status, 200);
    assert.deepEqual(s.chamadas.map((c) => [c.url, c.auth]), [['/api/admin/dashboard', 'Bearer tk-1']]);
  });

  it('sem sessão: não chama o backend, avisa as telas e lança SessaoExpiradaError', async () => {
    let avisado = false;
    window.addEventListener(EVENTO_SESSAO_ENCERRADA, () => { avisado = true; }, { once: true });
    const s = servidor();
    await assert.rejects(apiFetch('/api/admin/perfil', {}, s.request), SessaoExpiradaError);
    assert.equal(s.chamadas.length, 0);
    assert.ok(avisado);
  });

  it('token perto de vencer: renova antes e mantém o armazenamento escolhido', async () => {
    salvarSessao(sessaoValida(Date.now() + 10_000), true);
    const s = servidor(renovada(), json({ ok: 1 }));
    await apiFetch('/api/admin/perfil', {}, s.request);
    assert.equal(s.chamadas[0].url, '/api/auth/renovar');
    assert.equal(s.chamadas[0].body, JSON.stringify({ refreshToken: 'rf-1' }));
    assert.equal(s.chamadas[1].auth, 'Bearer tk-2');
    assert.equal(JSON.parse(localStorage.getItem('sessao')!).token, 'tk-2');
  });

  it('401 do backend: renova uma vez e repete a chamada', async () => {
    salvarSessao(sessaoValida(), false);
    const s = servidor(json({}, 401), renovada(), json({ ok: 1 }));
    const r = await apiFetch('/api/admin/perfil', {}, s.request);
    assert.equal(r.status, 200);
    assert.deepEqual(s.chamadas.map((c) => c.auth), ['Bearer tk-1', null, 'Bearer tk-2']);
  });

  it('refreshToken recusado: encerra a sessão', async () => {
    salvarSessao(sessaoValida(Date.now()), true);
    const s = servidor(json({ sucesso: false }, 401));
    await assert.rejects(apiFetch('/api/admin/perfil', {}, s.request), SessaoExpiradaError);
    assert.equal(obterSessao(), null);
  });

  it('falha temporária na renovação (503) não apaga a sessão', async () => {
    salvarSessao(sessaoValida(Date.now()), true);
    const s = servidor(json({}, 503));
    await assert.rejects(apiFetch('/api/admin/perfil', {}, s.request), /renovar sua sessão/);
    assert.ok(obterSessao());
  });

  it('chamadas simultâneas compartilham uma única renovação', async () => {
    salvarSessao(sessaoValida(Date.now()), false);
    const s = servidor(renovada(), json({ a: 1 }), json({ b: 2 }));
    await Promise.all([
      apiFetch('/api/admin/dashboard', {}, s.request),
      apiFetch('/api/admin/demandas', {}, s.request),
    ]);
    assert.equal(s.chamadas.filter((c) => c.url === '/api/auth/renovar').length, 1);
  });
});
