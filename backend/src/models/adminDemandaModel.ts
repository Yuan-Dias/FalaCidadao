import type { DemandaStatus } from '@falacidadao/shared';

export interface AdminDemanda {
    id: string;
    protocolo: string;
    descricao: string;
    endereco: string | null;
    fotoUrl: string | null;
    latitude: number | null;
    longitude: number | null;
    setor: string | null;
    status: DemandaStatus | string;
    data_criacao: string;
    data_atualizacao: string | null;
}