export interface AdminDemanda {
    id: string;
    protocolo: string;
    descricao: string;
    fotoUrl: string | null;
    latitude: number | null;
    longitude: number | null;
    setor: string | null;
    status: string;
    data_criacao: string;
}