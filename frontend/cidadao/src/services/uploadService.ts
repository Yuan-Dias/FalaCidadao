import { api } from './api.js';

const TAMANHO_MAXIMO_BYTES = 10 * 1024 * 1024; // 10MB
const FORMATOS_PERMITIDOS = ['image/jpeg', 'image/png', 'image/webp'];

export interface UploadResponse {
  sucesso: boolean;
  mensagem: string;
  uploadToken: string;
  url: string;
  detalhes?: {
    nomeArquivo: string;
    tamanho: number;
  };
}

export const uploadService = {
  validarArquivo(arquivo: Blob | File): void {
    if (!arquivo) {
      throw new Error('Nenhum arquivo selecionado.');
    }

    if (arquivo.type && !FORMATOS_PERMITIDOS.includes(arquivo.type.toLowerCase())) {
      throw new Error('Formato inválido. Selecione uma imagem nos formatos JPG, PNG ou WEBP.');
    }

    if (arquivo.size > TAMANHO_MAXIMO_BYTES) {
      throw new Error('O arquivo excede o tamanho máximo permitido de 10MB.');
    }
  },

  async uploadFoto(arquivo: Blob | File): Promise<{ uploadToken: string; url: string }> {
    this.validarArquivo(arquivo);

    const formData = new FormData();
    const nomeArquivo = (arquivo as File).name || 'captura-camera.jpg';
    formData.append('foto', arquivo, nomeArquivo);

    const response = await api.post<UploadResponse>('/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });

    return {
      uploadToken: response.data.uploadToken,
      url: response.data.url,
    };
  },
};
