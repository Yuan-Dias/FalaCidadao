import { api } from './api.js';

export interface Postagem {
  id: string;
  titulo: string;
  conteudo: string;
  protocolo?: string | null;
  data_publicacao?: string;
  autor?: string;
  setor?: string;
  fotoUrl?: string | null;
}

export interface PostagensPaginadas {
  postagens: Postagem[];
  quantidade: number;
  proximoUltimoId: string | null;
}

export const postagemService = {
  async listar(limite: number = 20, ultimoId?: string): Promise<PostagensPaginadas> {
    const params: Record<string, any> = { limite };
    if (ultimoId) {
      params.ultimoId = ultimoId;
    }

    const response = await api.get<{
      sucesso: boolean;
      quantidade: number;
      proximoUltimoId: string | null;
      dados: Postagem[];
    }>('/postagens', { params });

    return {
      postagens: response.data.dados || [],
      quantidade: response.data.quantidade || (response.data.dados ? response.data.dados.length : 0),
      proximoUltimoId: response.data.proximoUltimoId || null,
    };
  },

  async obterPorId(id: string): Promise<Postagem> {
    if (!id || id.trim() === '') {
      throw new Error('ID da postagem é obrigatório.');
    }

    const response = await api.get<{
      sucesso: boolean;
      dados: Postagem;
    }>(`/postagens/${id.trim()}`);

    return response.data.dados;
  },
};
