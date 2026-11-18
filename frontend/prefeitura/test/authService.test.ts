import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { autenticarPrefeitura, solicitarRecuperacaoSenha } from '../src/services/authService.ts';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { 'Content-Type': 'application/json' },
});

const criarServidorDeTeste = (...respostas: Array<Response | Error>) => {
  const chamadas: Array<{ url: string; options?: RequestInit }> = [];
  const request: typeof fetch = async (input, options) => {
    chamadas.push({ url: String(input), options });
    const resposta = respostas.shift();
    if (resposta instanceof Error) throw resposta;
    assert.ok(resposta, 'Não deve haver requisição além das respostas previstas.');
    return resposta;
  };
  return { request, chamadas };
};

describe('Login real da prefeitura', () => {
  for (const tipo of ['gestor', 'secretaria']) {
    it(`aceita ${tipo} somente após o backend confirmar o perfil e envia o Bearer`, async () => {
      const servidor = criarServidorDeTeste(
        json({ sucesso: true, token: 'token-do-backend', refreshToken: 'refresh-de-teste', expiresIn: '3600' }),
        json({ sucesso: true, dados: { tipo } }),
      );

      const sessao = await autenticarPrefeitura(' gestor@exemplo.gov.br ', ' senha ', servidor.request);

      assert.equal(sessao.token, 'token-do-backend');
      assert.equal(sessao.refreshToken, 'refresh-de-teste');
      assert.ok(sessao.expiraEm > Date.now());
      assert.deepEqual(servidor.chamadas, [
        {
          url: '/api/auth/login',
          options: {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: 'gestor@exemplo.gov.br', senha: ' senha ' }),
          },
        },
        {
          url: '/api/admin/perfil',
          options: { method: 'GET', headers: { Authorization: 'Bearer token-do-backend' } },
        },
      ]);
    });
  }

  it('rejeita credenciais inválidas e não consulta o perfil', async () => {
    const servidor = criarServidorDeTeste(json({ sucesso: false, erro: 'Credenciais inválidas.' }, 401));
    await assert.rejects(autenticarPrefeitura('gestor@exemplo.gov.br', 'errada', servidor.request), /Credenciais inválidas/);
    assert.equal(servidor.chamadas.length, 1);
  });

  it('informa limite de tentativas (429) em vez de erro genérico', async () => {
    const servidor = criarServidorDeTeste(json({ sucesso: false, erro: 'Muitas tentativas.' }, 429));
    await assert.rejects(autenticarPrefeitura('gestor@exemplo.gov.br', 'x', servidor.request), /Muitas tentativas/);
    assert.equal(servidor.chamadas.length, 1);
  });

  it('não gera token fictício quando a API está indisponível, inclusive com as antigas credenciais de demonstração', async () => {
    const servidor = criarServidorDeTeste(new TypeError('Failed to fetch'));
    await assert.rejects(autenticarPrefeitura('user@example.com', 'string', servidor.request), /Não foi possível conectar/);
    assert.equal(servidor.chamadas.length, 1);
  });

  it('rejeita HTTP 200 que não contenha token e não consulta o perfil', async () => {
    const servidor = criarServidorDeTeste(json({ sucesso: true }));
    await assert.rejects(autenticarPrefeitura('gestor@exemplo.gov.br', 'senha', servidor.request), /não confirmou a autenticação/);
    assert.equal(servidor.chamadas.length, 1);
  });

  it('rejeita HTML recebido no lugar do JSON de autenticação', async () => {
    const servidor = criarServidorDeTeste(new Response('<!doctype html><html></html>'));
    await assert.rejects(autenticarPrefeitura('gestor@exemplo.gov.br', 'senha', servidor.request), /resposta inválida/);
  });

  it('rejeita conta autenticada sem perfil administrativo autorizado', async () => {
    const servidor = criarServidorDeTeste(
      json({ sucesso: true, token: 'token-do-backend', refreshToken: 'refresh-de-teste', expiresIn: '3600' }),
      json({ erro: 'Usuário não autorizado.' }, 403),
    );
    await assert.rejects(autenticarPrefeitura('gestor@exemplo.gov.br', 'senha', servidor.request), /não tem acesso ao painel/);
  });

  it('rejeita token recusado pelo middleware', async () => {
    const servidor = criarServidorDeTeste(
      json({ sucesso: true, token: 'token-do-backend', refreshToken: 'refresh-de-teste', expiresIn: '3600' }),
      json({ erro: 'Token inválido ou expirado.' }, 401),
    );
    await assert.rejects(autenticarPrefeitura('gestor@exemplo.gov.br', 'senha', servidor.request), /validar sua sessão/);
  });

  it('não conclui o login quando a conexão falha ao verificar o perfil', async () => {
    const servidor = criarServidorDeTeste(
      json({ sucesso: true, token: 'token-do-backend', refreshToken: 'refresh-de-teste', expiresIn: '3600' }),
      new TypeError('Failed to fetch'),
    );
    await assert.rejects(autenticarPrefeitura('gestor@exemplo.gov.br', 'senha', servidor.request), /Não foi possível conectar/);
  });

  it('rejeita resposta sem um dos perfis existentes no modelo administrativo', async () => {
    const servidor = criarServidorDeTeste(
      json({ sucesso: true, token: 'token-do-backend', refreshToken: 'refresh-de-teste', expiresIn: '3600' }),
      json({ sucesso: true, dados: { tipo: 'outro' } }),
    );
    await assert.rejects(autenticarPrefeitura('gestor@exemplo.gov.br', 'senha', servidor.request), /perfil administrativo inválido/);
  });

  it('não trata erro interno da API como autenticação bem-sucedida', async () => {
    const servidor = criarServidorDeTeste(json({ sucesso: false, erro: 'Erro interno.' }, 500));
    await assert.rejects(autenticarPrefeitura('gestor@exemplo.gov.br', 'senha', servidor.request), /Não foi possível realizar o login/);
    assert.equal(servidor.chamadas.length, 1);
  });
});

describe('Recuperar senha da prefeitura', () => {
  const GENERICA = 'Se o e-mail estiver cadastrado, as instruções para redefinição de senha foram enviadas.';

  it('200: devolve a frase genérica do backend e envia o e-mail aparado', async () => {
    const servidor = criarServidorDeTeste(json({ sucesso: true, mensagem: GENERICA }));
    assert.equal(await solicitarRecuperacaoSenha('  gestor@exemplo.gov.br ', servidor.request), GENERICA);
    assert.deepEqual(servidor.chamadas, [{
      url: '/api/auth/recuperar-senha',
      options: {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'gestor@exemplo.gov.br' }),
      },
    }]);
  });

  it('400: pede um e-mail válido', async () => {
    const servidor = criarServidorDeTeste(json({ sucesso: false, erro: 'E-mail válido é obrigatório.' }, 400));
    await assert.rejects(solicitarRecuperacaoSenha('x', servidor.request), /Informe um e-mail válido/);
  });

  it('429: pede para aguardar', async () => {
    const servidor = criarServidorDeTeste(json({ sucesso: false, erro: 'Muitas tentativas.' }, 429));
    await assert.rejects(solicitarRecuperacaoSenha('a@x.gov.br', servidor.request), /Aguarde alguns minutos/);
  });

  it('500: mensagem genérica, nunca "não encontrado"', async () => {
    const servidor = criarServidorDeTeste(json({ sucesso: false, erro: 'Erro interno do servidor.' }, 500));
    await assert.rejects(solicitarRecuperacaoSenha('a@x.gov.br', servidor.request), (erro: Error) => {
      assert.match(erro.message, /Não foi possível enviar a solicitação/);
      assert.doesNotMatch(erro.message, /não encontrado/i);
      return true;
    });
  });

  it('rede fora: erro de conexão, nunca sucesso', async () => {
    const servidor = criarServidorDeTeste(new TypeError('Failed to fetch'));
    await assert.rejects(solicitarRecuperacaoSenha('a@x.gov.br', servidor.request), /Não foi possível conectar/);
  });

  it('200 sem sucesso: true (resposta estranha) não vira sucesso', async () => {
    const servidor = criarServidorDeTeste(new Response('<html></html>', { status: 200 }));
    await assert.rejects(solicitarRecuperacaoSenha('a@x.gov.br', servidor.request), /Não foi possível enviar/);
  });
});
