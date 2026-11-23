import { obterUrlApi } from './apiConfig.ts';

export interface Sessao {
  token: string;
  refreshToken: string;
  expiraEm: number; // epoch em ms
}

const CHAVE = 'sessao';
export const EVENTO_SESSAO_ENCERRADA = 'sessao-encerrada';
// Renova um pouco antes de vencer para a requisição não chegar ao backend com token expirado.
const MARGEM_RENOVACAO_MS = 60_000;
const ERRO_CONEXAO = 'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.';

export class SessaoExpiradaError extends Error {
  constructor() {
    super('Sua sessão expirou. Faça o login novamente.');
    this.name = 'SessaoExpiradaError';
  }
}

const armazenamentos = (): Storage[] => [localStorage, sessionStorage];

// Sobe a cada login, troca de sessão ou saída. Renovações iniciadas antes descartam o próprio resultado.
let versaoSessao = 0;

const isSessao = (v: unknown): v is Sessao => {
  const s = v as Sessao;
  return (
    typeof v === 'object' && v !== null &&
    typeof s.token === 'string' && s.token !== '' &&
    typeof s.refreshToken === 'string' && s.refreshToken !== '' &&
    Number.isFinite(s.expiraEm)
  );
};

/** Converte a resposta de /login ou /renovar ({token, refreshToken, expiresIn}) em Sessao, ou null se inválida. */
export const criarSessao = (dados: Record<string, unknown>, agora = Date.now()): Sessao | null => {
  const sessao = {
    token: typeof dados.token === 'string' ? dados.token.trim() : '',
    refreshToken: typeof dados.refreshToken === 'string' ? dados.refreshToken : '',
    expiraEm: agora + Number(dados.expiresIn) * 1000,
  };
  return isSessao(sessao) && Number(dados.expiresIn) > 0 ? sessao : null;
};

export const obterSessao = (): Sessao | null => {
  try {
    for (const storage of armazenamentos()) {
      const bruto = storage.getItem(CHAVE);
      if (!bruto) continue;
      const sessao: unknown = JSON.parse(bruto);
      if (isSessao(sessao)) return sessao;
    }
  } catch {
    // Armazenamento bloqueado ou JSON corrompido: trata como sem sessão.
  }
  return null;
};

/** "Lembrar de mim" marcado → localStorage (sobrevive ao fechar o navegador); senão sessionStorage (só esta aba). */
export const salvarSessao = (sessao: Sessao, lembrar: boolean): void => {
  limparSessao();
  (lembrar ? localStorage : sessionStorage).setItem(CHAVE, JSON.stringify(sessao));
};

/** Troca a sessão mantendo o armazenamento escolhido no login (Lembrar de mim). */
export const atualizarSessao = (sessao: Sessao): void =>
  salvarSessao(sessao, localStorage.getItem(CHAVE) !== null);

/** Lança erro se o navegador bloquear o armazenamento, para a tela não fingir que saiu. */
export const limparSessao = (): void => {
  versaoSessao++;
  for (const storage of armazenamentos()) {
    storage.removeItem(CHAVE);
    storage.removeItem('token'); // chave usada pela versão anterior do login
  }
};

const encerrar = (): never => {
  try {
    limparSessao();
  } catch {
    // Mesmo sem conseguir limpar, avisamos a tela para voltar ao login.
  }
  window.dispatchEvent(new Event(EVENTO_SESSAO_ENCERRADA));
  throw new SessaoExpiradaError();
};

// Várias telas pedem dados ao mesmo tempo; todas aguardam a mesma renovação em vez de gastar o refreshToken em paralelo.
let renovacaoEmAndamento: Promise<Sessao> | null = null;

const renovar = (atual: Sessao, request: typeof fetch): Promise<Sessao> => {
  renovacaoEmAndamento ??= (async () => {
    const versaoInicial = versaoSessao;
    let response: Response;
    try {
      response = await request(obterUrlApi('/api/auth/renovar'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: atual.refreshToken }),
      });
    } catch {
      throw new Error(ERRO_CONEXAO);
    }
    // A sessão mudou enquanto esperávamos (troca de senha, login ou Sair): usa a atual, não esta resposta.
    if (versaoSessao !== versaoInicial) return obterSessao() ?? encerrar();
    // 400/401: credencial recusada → novo login. 429/5xx: problema temporário, mantém a sessão.
    if (response.status === 400 || response.status === 401) return encerrar();
    if (!response.ok) throw new Error('Não foi possível renovar sua sessão. Tente novamente em instantes.');

    const dados: unknown = await response.json().catch(() => null);
    const nova = typeof dados === 'object' && dados !== null ? criarSessao(dados as Record<string, unknown>) : null;
    if (!nova) throw new Error('O servidor retornou uma resposta inválida. Tente novamente mais tarde.');
    atualizarSessao(nova);
    return nova;
  })().finally(() => {
    renovacaoEmAndamento = null;
  });
  return renovacaoEmAndamento;
};

/**
 * fetch para rotas protegidas: envia o Bearer, renova o token perto de vencer
 * e tenta uma vez de novo se o backend responder 401.
 * Sem sessão válida: limpa, avisa as telas (EVENTO_SESSAO_ENCERRADA) e lança SessaoExpiradaError.
 */
export const apiFetch = async (
  url: string,
  init: RequestInit = {},
  request: typeof fetch = fetch,
): Promise<Response> => {
  let sessao = obterSessao();
  if (!sessao) return encerrar();
  if (sessao.expiraEm - MARGEM_RENOVACAO_MS <= Date.now()) {
    sessao = await renovar(sessao, request);
  }

  const enviar = async (token: string) => {
    const headers = new Headers(init.headers);
    headers.set('Authorization', `Bearer ${token}`);
    try {
      return await request(obterUrlApi(url), { ...init, headers });
    } catch {
      throw new Error(ERRO_CONEXAO);
    }
  };

  let response = await enviar(sessao.token);
  if (response.status === 401) {
    // Token pode ter sido revogado antes do prazo: renova uma vez; se ainda 401, sessão acabou.
    sessao = await renovar(sessao, request);
    response = await enviar(sessao.token);
    if (response.status === 401) return encerrar();
  }
  return response;
};
