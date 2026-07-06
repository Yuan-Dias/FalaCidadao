import { listarPostagens } from '../repositories/postagemRepository.js';

export const obterPostagens = async (
    limite?: number,
    ultimoId?: string
): Promise<{ postagens: any[]; proximoUltimoId: string | null }> => {
    return listarPostagens(limite, ultimoId);
};