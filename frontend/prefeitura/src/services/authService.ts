import { criarSessao, type Sessao } from './sessao.ts';
import { obterUrlApi } from './apiConfig.ts';

type JsonObject = Record<string, unknown>;

const isObject = (value: unknown): value is JsonObject =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const lerJson = async (response: Response): Promise<JsonObject> => {
  const data: unknown = await response.json().catch(() => null);
  if (!isObject(data)) {
    throw new Error('O servidor retornou uma resposta inválida. Tente novamente mais tarde.');
  }
  return data;
};

const ERRO_CONEXAO = 'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.';

const enviar = async (request: typeof fetch, url: string, options: RequestInit): Promise<Response> => {
  try {
    return await request(obterUrlApi(url), options);
  } catch {
    throw new Error(ERRO_CONEXAO);
  }
};

export const autenticarPrefeitura = async (
  email: string,
  senha: string,
  request: typeof fetch = fetch,
): Promise<Sessao> => {
  const loginResponse = await enviar(request, '/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: email.trim(), senha }),
  });

  if (!loginResponse.ok) {
    if (loginResponse.status === 401) {
      throw new Error('Credenciais inválidas. Verifique seu e-mail e senha.');
    }
    if (loginResponse.status === 400) {
      throw new Error('Verifique o preenchimento do e-mail e da senha.');
    }
    if (loginResponse.status === 429) {
      throw new Error('Muitas tentativas. Aguarde alguns minutos e tente novamente.');
    }
    throw new Error('Não foi possível realizar o login. Tente novamente mais tarde.');
  }

  const login = await lerJson(loginResponse);
  const sessao = login.sucesso === true ? criarSessao(login) : null;
  if (!sessao) {
    throw new Error('O servidor não confirmou a autenticação. Tente novamente mais tarde.');
  }

  const perfilResponse = await enviar(request, '/api/admin/perfil', {
    method: 'GET',
    headers: { Authorization: `Bearer ${sessao.token}` },
  });

  if (!perfilResponse.ok) {
    if (perfilResponse.status === 403) {
      throw new Error('Sua conta não tem acesso ao painel da prefeitura.');
    }
    if (perfilResponse.status === 401) {
      throw new Error('Não foi possível validar sua sessão. Faça o login novamente.');
    }
    throw new Error('Não foi possível verificar seu acesso ao painel. Tente novamente mais tarde.');
  }

  const perfil = await lerJson(perfilResponse);
  if (
    perfil.sucesso !== true ||
    !isObject(perfil.dados) ||
    (perfil.dados.tipo !== 'gestor' && perfil.dados.tipo !== 'secretaria')
  ) {
    throw new Error('O servidor retornou um perfil administrativo inválido.');
  }

  return sessao;
};

/** Pede o e-mail de redefinição. Devolve a mensagem genérica do backend (não revela se a conta existe). */
export const solicitarRecuperacaoSenha = async (
  email: string,
  request: typeof fetch = fetch,
): Promise<string> => {
  const response = await enviar(request, '/api/auth/recuperar-senha', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: email.trim() }),
  });
  const corpo = await lerJson(response).catch((): JsonObject => ({}));

  if (response.ok && corpo.sucesso === true && typeof corpo.mensagem === 'string') return corpo.mensagem;
  if (response.status === 400) throw new Error('Informe um e-mail válido.');
  if (response.status === 429) throw new Error('Muitas tentativas. Aguarde alguns minutos e tente novamente.');
  throw new Error('Não foi possível enviar a solicitação. Tente novamente mais tarde.');
};
