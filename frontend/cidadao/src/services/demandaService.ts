import { api } from './api.js';
import { cpfValido } from '../utils/cpf.js';

export interface CriarDemandaPayload {
  cpf: string;
  descricao: string;
  endereco?: string;
  uploadToken?: string | null;
  geoToken?: string | null;
  fotoUrl?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  precisao?: number | null;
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

export interface DemandaResumo {
  id: string;
  protocolo: string;
  descricao_resumida: string;
  status: string;
  status_label: string;
  data_criacao: string;
  data_atualizacao: string;
}

export interface HistoricoItem {
  id: string;
  data: string;
  titulo: string;
  descricao: string;
  autor_tipo: 'cidadao' | 'atendente' | 'sistema';
  autor_nome?: string;
}

export interface DemandaDetalhe {
  id: string;
  protocolo: string;
  descricao: string;
  endereco: string;
  fotoUrl: string | null;
  latitude: number | null;
  longitude: number | null;
  setor: string | null;
  status: string;
  status_label: string;
  data_criacao: string;
  data_atualizacao: string;
  historico: HistoricoItem[];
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

    // Salva o CPF no storage local para consultas posteriores
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('fc_cidadao_cpf', cpfLimpo);
    }

    // Gera chave única de idempotência no formato UUIDv4
    const idempotencyKey = typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `idem-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;

    const response = await api.post<DemandaCriadaResponse>('/demandas', {
      cpf: cpfLimpo,
      descricao: payload.descricao.trim(),
      endereco: payload.endereco ? payload.endereco.trim() : undefined,
      uploadToken: payload.uploadToken ?? null,
      geoToken: payload.geoToken ?? null,
      fotoUrl: payload.fotoUrl ?? null,
      latitude: payload.latitude ?? null,
      longitude: payload.longitude ?? null,
      precisao: payload.precisao ?? null,
    }, {
      headers: {
        'Idempotency-Key': idempotencyKey,
      },
    });

    return response.data;
  },

  /**
   * Geocodificação reversa oficial centralizada no backend com emissão de evidência (geoToken).
   */
  async geocodificarReversa(latitude: number, longitude: number): Promise<{ endereco: string; geoToken: string; detalhes?: any }> {
    const response = await api.post<{ sucesso: boolean; endereco: string; geoToken: string; detalhes?: any }>('/geocodificacao/reversa', {
      latitude,
      longitude,
    });
    return {
      endereco: response.data.endereco,
      geoToken: response.data.geoToken,
      detalhes: response.data.detalhes,
    };
  },

  /**
   * Consulta Nível 1: lista resumida de demandas vinculadas ao CPF.
   */
  async consultarPorCpf(cpf: string): Promise<DemandaResumo[]> {
    const cpfLimpo = cpf.replace(/\D/g, '');

    if (!cpfValido(cpfLimpo)) {
      throw new Error('CPF inválido para consulta.');
    }

    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('fc_cidadao_cpf', cpfLimpo);
    }

    const response = await api.post<{ sucesso: boolean; quantidade: number; dados: DemandaResumo[] }>(
      '/cidadao/demandas/consulta',
      { cpf: cpfLimpo }
    );

    return response.data.dados || [];
  },

  /**
   * Consulta Nível 2: detalhe completo da manifestação e histórico.
   */
  async obterDetalhes(
    protocolo: string,
    cpf: string,
    captchaToken?: string
  ): Promise<DemandaDetalhe> {
    const cpfLimpo = cpf.replace(/\D/g, '');

    if (!cpfValido(cpfLimpo)) {
      throw new Error('CPF inválido.');
    }

    if (!protocolo || protocolo.trim() === '') {
      throw new Error('Protocolo é obrigatório.');
    }

    const payload: { protocolo: string; cpf: string; captcha_token?: string } = {
      protocolo: protocolo.trim(),
      cpf: cpfLimpo,
    };

    if (captchaToken) {
      payload.captcha_token = captchaToken;
    }

    const response = await api.post<{ sucesso: boolean; dados: DemandaDetalhe }>(
      '/cidadao/demandas/detalhe',
      payload
    );

    return response.data.dados;
  },

  /**
   * Registra ou recupera cidadão pelo CPF.
   */
  async registrarCidadao(cpf: string, nome?: string): Promise<{ uuid: string; jaCadastrado: boolean }> {
    const cpfLimpo = cpf.replace(/\D/g, '');

    if (!cpfValido(cpfLimpo)) {
      throw new Error('CPF inválido.');
    }

    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('fc_cidadao_cpf', cpfLimpo);
    }

    const response = await api.post<{ sucesso: boolean; mensagem: string; uuid: string; jaCadastrado: boolean }>(
      '/cidadaos/registrar',
      { cpf: cpfLimpo, nome: nome?.trim() }
    );

    return {
      uuid: response.data.uuid,
      jaCadastrado: response.data.jaCadastrado,
    };
  },

  getCpfArmazenado(): string | null {
    if (typeof localStorage === 'undefined') return null;
    return localStorage.getItem('fc_cidadao_cpf');
  },

  limparCpfArmazenado(): void {
    if (typeof localStorage === 'undefined') return;
    localStorage.removeItem('fc_cidadao_cpf');
  }
};
