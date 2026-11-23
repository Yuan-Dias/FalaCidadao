export type StatusReservaUpload = 'pendente' | 'consumido' | 'expirado' | 'orfao';

export interface ReservaUpload {
    id?: string;
    token_hash: string;
    storagePath: string;
    nomeOriginal: string;
    mimeType: string;
    tamanhoBytes: number;
    provedor: 'supabase' | 'local';
    criado_em: string;
    expira_em: string;
    status: StatusReservaUpload;
    demanda_id: string | null;
    consumido_em: string | null;
    atualizado_em?: string;
}
