import type { DemandaStatus } from '@falacidadao/shared';

export interface Demanda {
    id?: string;
    protocolo: string;
    cpf?: string; // Opcional: mantido apenas em memória durante criação; persistido cifrado
    cpf_hash: string;
    cpf_cifrado?: string;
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
