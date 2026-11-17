import { api } from './api.js';

const TAMANHO_MAXIMO_BYTES = 10 * 1024 * 1024; // 10MB
const FORMATOS_PERMITIDOS = ['image/jpeg', 'image/png', 'image/webp'];

export interface UploadResponse {
  sucesso: boolean;
  mensagem: string;
  url: string;
  detalhes?: {
    nomeOriginal: string;
    tipo: string;
    tamanho: number;
  };
}

export const uploadService = {
  validarArquivo(arquivo: File): void {
    if (!arquivo) {
      throw new Error('Nenhum arquivo selecionado.');
    }

    if (!FORMATOS_PERMITIDOS.includes(arquivo.type.toLowerCase())) {
      throw new Error('Formato inválido. Selecione uma imagem nos formatos JPG, PNG ou WEBP.');
    }

    if (arquivo.size > TAMANHO_MAXIMO_BYTES) {
      throw new Error('O arquivo excede o tamanho máximo permitido de 10MB.');
    }
  },

  async uploadFoto(arquivo: File): Promise<string> {
    this.validarArquivo(arquivo);

    const formData = new FormData();
    formData.append('foto', arquivo);

    const response = await api.post<UploadResponse>('/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });

    return response.data.url;
  },
};
