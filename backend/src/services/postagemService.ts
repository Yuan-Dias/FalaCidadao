import { listarPostagens } from '../repositories/postagemRepository.js';

export const obterPostagens = async (limite?: number, ultimoId?: string) => listarPostagens(limite, ultimoId);
