import axios, { type AxiosResponse } from 'axios';
import { ERROS } from '@falacidadao/shared';
import type { CodigoErro } from '@falacidadao/shared';
import { toastService } from './toast.js';

const resolverBaseUrl = (): string => {
  const envUrl = (typeof import.meta !== 'undefined' && (import.meta as any).env?.VITE_API_URL)?.trim();
  if (!envUrl) return '/api';
  const limpo = envUrl.replace(/\/+$/, '');
  // Garante que, caso informada a URL base do backend sem /api, o prefixo seja adicionado
  return limpo.endsWith('/api') ? limpo : `${limpo}/api`;
};

export const api = axios.create({
  baseURL: resolverBaseUrl(),
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.response.use(
  (response: AxiosResponse) => response,
  (error: any) => {
    let mensagemAmigavel = 'Ocorreu um erro inesperado. Tente novamente.';
    let codigo: string | undefined = undefined;

    if (error.response?.data) {
      const { codigo: cod, erro, mensagem } = error.response.data;
      codigo = cod;

      if (cod && cod in ERROS) {
        mensagemAmigavel = ERROS[cod as CodigoErro].mensagem;
      } else if (mensagem) {
        mensagemAmigavel = mensagem;
      } else if (erro) {
        mensagemAmigavel = erro;
      }
    } else if (error.code === 'ECONNABORTED') {
      mensagemAmigavel = 'A requisição demorou muito para responder (timeout). Verifique sua conexão.';
    } else if (!error.response) {
      mensagemAmigavel = 'Não foi possível conectar ao servidor. Verifique sua conexão com a internet.';
    }

    toastService.error(mensagemAmigavel, codigo);
    return Promise.reject(error);
  }
);
