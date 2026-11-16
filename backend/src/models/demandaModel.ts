import type { DemandaStatus } from '@falacidadao/shared';

export interface Demanda {
    id?: string;
    protocolo: string;
    cpf: string;
    cpf_hash: string;
    descricao: string;
    endereco: string;
    fotoUrl: string | null;
    latitude: number | null;
    longitude: number | null;
    setor: string | null;
    status: DemandaStatus | string;
    data_criacao: string;
    data_atualizacao?: string;
}
