import { beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';

const dados = new Map<string, string>();
const g = globalThis as Record<string, unknown>;
g.localStorage = {
  getItem: (k: string) => dados.get(k) ?? null,
  setItem: (k: string, v: string) => void dados.set(k, v),
  removeItem: (k: string) => void dados.delete(k),
};

// Gerenciador de senhas falso do navegador.
let cofre: { id: string; password: string; type: 'password' } | null = null;
const credentials = {
  store: async (c: { id: string; password: string }) => { cofre = { ...c, type: 'password' }; },
  get: async () => cofre,
};
Object.defineProperty(globalThis, 'navigator', { value: { credentials }, configurable: true });
class PasswordCredentialFalso {
  id: string; password: string;
  constructor(d: { id: string; password: string }) { this.id = d.id; this.password = d.password; }
}

const { guardarLogin, lerLoginLembrado } = await import('../src/services/lembrarLogin.ts');

describe('Lembrar de mim', () => {
  beforeEach(() => {
    dados.clear();
    cofre = null;
    g.PasswordCredential = PasswordCredentialFalso;
  });

  it('sem marcar: não lembra nada e apaga o e-mail lembrado antes', async () => {
    dados.set('lembrarEmail', 'antigo@x.gov.br');
    await guardarLogin('gestor@x.gov.br', 's3nha', false);
    assert.equal(await lerLoginLembrado(), null);
    assert.equal(cofre, null);
  });

  it('marcado: e-mail no localStorage, senha só no gerenciador do navegador', async () => {
    await guardarLogin(' gestor@x.gov.br ', 's3nha', true);
    assert.equal(dados.get('lembrarEmail'), 'gestor@x.gov.br');
    assert.ok(![...dados.values()].some((v) => v.includes('s3nha')), 'senha não pode ir para o localStorage');
    assert.deepEqual(await lerLoginLembrado(), { email: 'gestor@x.gov.br', senha: 's3nha' });
  });

  it('navegador sem PasswordCredential (Firefox/Safari): preenche só o e-mail', async () => {
    delete g.PasswordCredential;
    await guardarLogin('gestor@x.gov.br', 's3nha', true);
    assert.deepEqual(await lerLoginLembrado(), { email: 'gestor@x.gov.br', senha: '' });
  });

  it('senha salva de outra conta não é usada', async () => {
    cofre = { id: 'outro@x.gov.br', password: 'outra', type: 'password' };
    dados.set('lembrarEmail', 'gestor@x.gov.br');
    assert.deepEqual(await lerLoginLembrado(), { email: 'gestor@x.gov.br', senha: '' });
  });
});
