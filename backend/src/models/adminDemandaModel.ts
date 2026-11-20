import type { DemandaStatus, SugestaoClassificacao, StatusProcessamentoClassificacao } from '@falacidadao/shared';

export interface AdminDemanda {
    id: string;
    protocolo: string;
    descricao: string;
    endereco: string | null;
    fotoUrl: string | null;
    latitude: number | null;
    longitude: number | null;
    setor: string | null; // Setor definitivo
    status: DemandaStatus | string;
    data_criacao: string;
    data_atualizacao: string | null;

    // Metadados da classificação inteligente
    status_classificacao?: StatusProcessamentoClassificacao;
    sugestaoClassificacao?: SugestaoClassificacao;
}
