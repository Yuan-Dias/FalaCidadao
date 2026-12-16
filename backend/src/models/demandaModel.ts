import type { DemandaStatus, SugestaoClassificacao, StatusProcessamentoClassificacao } from '@falacidadao/shared';

export interface Demanda {
    id?: string;
    protocolo: string;
    cpf?: string; // Opcional: mantido apenas em memória durante criação; persistido cifrado
    cpf_hash: string;
    cpf_cifrado?: string;
    descricao: string;
    endereco: string | null;
    origem_endereco?: 'manual' | 'geocodificacao' | null;
    bairro?: string | null; // vem da geocodificação; demandas antigas não têm
    fotoUrl: string | null;
    latitude: number | null;
    longitude: number | null;
    accuracy?: number | null;
    setor: string | null; // Setor definitivo (mantido conforme fluxo administrativo existente)
    status: DemandaStatus | string;
    data_criacao: string;
    data_atualizacao?: string;

    // Campos da Classificação Inteligente de Setores
    status_classificacao?: StatusProcessamentoClassificacao;
    sugestaoClassificacao?: SugestaoClassificacao;
    tentativas_classificacao?: number;
    erro_classificacao?: string | null;
    data_inicio_processamento?: string | null;
    execution_id?: string | null;
    lease_expira_em?: string | null;
}
