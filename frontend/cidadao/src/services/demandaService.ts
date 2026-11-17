import { api } from './api.js';
import { cpfValido } from '../utils/cpf.js';

export interface CriarDemandaPayload {
  cpf: string;
  descricao: string;
  endereco: string;
  fotoUrl?: string | null;
  latitude?: number | null;
  longitude?: number | null;
}

export interface DemandaCriadaResponse {
  sucesso: boolean;
  mensagem: string;
  protocolo: string;
  dados: {
    id?: string;
    protocolo: string;
    cpf: string;
    descricao: string;
    endereco: string;
    fotoUrl: string | null;
    latitude: number | null;
    longitude: number | null;
    setor: string | null;
    status: string;
    data_criacao: string;
  };
}

export const demandaService = {
  async criar(payload: CriarDemandaPayload): Promise<DemandaCriadaResponse> {
    const cpfLimpo = payload.cpf.replace(/\D/g, '');

    if (!cpfValido(cpfLimpo)) {
      throw new Error('CPF inválido.');
    }

    if (!payload.descricao || payload.descricao.trim() === '') {
      throw new Error('A descrição da demanda é obrigatória.');
    }

    if (!payload.endereco || payload.endereco.trim() === '') {
      throw new Error('O endereço da demanda é obrigatório.');
    }

    // Gera chave única de idempotência no formato UUIDv4
    const idempotencyKey = typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `idem-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;

    const response = await api.post<DemandaCriadaResponse>('/demandas', {
      cpf: cpfLimpo,
      descricao: payload.descricao.trim(),
      endereco: payload.endereco.trim(),
      fotoUrl: payload.fotoUrl ?? null,
      latitude: payload.latitude ?? null,
      longitude: payload.longitude ?? null,
    }, {
      headers: {
        'Idempotency-Key': idempotencyKey,
      },
    });

    return response.data;
  },
};
