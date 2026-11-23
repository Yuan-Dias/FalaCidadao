import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import logger from '../utils/logger.js';

let customClient: SupabaseClient | null = null;

export const SUPABASE_STORAGE_CONFIG = {
    BUCKET_NAME: process.env.SUPABASE_STORAGE_BUCKET || 'demandas-fotos',
    URL_ASSINADA_TTL_SEGUNDOS: Number(process.env.SUPABASE_SIGNED_URL_TTL) || 3600, // 1 hora
    LIMITE_MAX_BYTES: 10 * 1024 * 1024, // 10MB mantidos integralmente
};

export interface ValidacaoConfigSupabase {
    valido: boolean;
    motivo?: string;
}

/**
 * Retorna a chave de serviço/secreta do Supabase configurada no ambiente.
 * Prioriza SUPABASE_SECRET_KEY (novo padrão do Supabase) e aceita
 * SUPABASE_SERVICE_ROLE_KEY como fallback legado.
 */
export function obterChavePrivadaSupabase(): string | undefined {
    return process.env.SUPABASE_SECRET_KEY?.trim() || process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
}

/**
 * Valida a integridade da configuração do Supabase Storage para ambiente de produção.
 * Em desenvolvimento/testes, o fallback local é tolerado sem impedir a inicialização.
 * Em produção (NODE_ENV=production), valida rigorosamente a presença e formato aceitável
 * das variáveis obrigatórias sem expor seus valores ou credenciais.
 */
export function validarConfiguracaoProducao(): ValidacaoConfigSupabase {
    if (process.env.NODE_ENV !== 'production') {
        return { valido: true };
    }

    const url = process.env.SUPABASE_URL?.trim();
    const key = obterChavePrivadaSupabase();
    const bucket = process.env.SUPABASE_STORAGE_BUCKET?.trim() || 'demandas-fotos';

    if (!url) {
        return {
            valido: false,
            motivo: 'Variável de ambiente SUPABASE_URL não configurada no ambiente de produção.'
        };
    }

    try {
        const parsed = new URL(url);
        if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
            return {
                valido: false,
                motivo: 'Variável SUPABASE_URL com protocolo inválido (esperado https://).'
            };
        }
    } catch {
        return {
            valido: false,
            motivo: 'Variável SUPABASE_URL informada não é uma URL válida.'
        };
    }

    if (!key) {
        return {
            valido: false,
            motivo: 'Variável de ambiente SUPABASE_SECRET_KEY (ou SUPABASE_SERVICE_ROLE_KEY) não configurada no ambiente de produção.'
        };
    }

    if (key.length < 20) {
        return {
            valido: false,
            motivo: 'Chave de serviço do Supabase (SUPABASE_SECRET_KEY / SUPABASE_SERVICE_ROLE_KEY) possui formato inválido ou comprimento insuficiente.'
        };
    }

    if (!bucket) {
        return {
            valido: false,
            motivo: 'Variável SUPABASE_STORAGE_BUCKET vazia no ambiente de produção.'
        };
    }

    return { valido: true };
}

/**
 * Permite injetar um mock do SupabaseClient em testes automatizados.
 */
export function setCustomSupabaseClient(client: SupabaseClient | null): void {
    customClient = client;
}

/**
 * Verifica se as credenciais do Supabase Storage estão presentes no ambiente.
 */
export function isSupabaseStorageConfigured(): boolean {
    if (customClient) return true;
    const url = process.env.SUPABASE_URL?.trim();
    const key = obterChavePrivadaSupabase();
    return Boolean(url && key);
}

/**
 * Retorna a instância administrativa singleton do Supabase Client.
 * O cliente utiliza a secret key / service_role key exclusivamente no backend para gerenciar o bucket privado.
 */
export function getSupabaseAdminClient(): SupabaseClient | null {
    if (customClient) {
        return customClient;
    }

    const url = process.env.SUPABASE_URL?.trim();
    const secretKey = obterChavePrivadaSupabase();

    if (!url || !secretKey) {
        logger.warn(
            '[SUPABASE STORAGE] SUPABASE_URL ou SUPABASE_SECRET_KEY / SUPABASE_SERVICE_ROLE_KEY não configuradas. ' +
            'O serviço de armazenamento operará em modo contingência/local.'
        );
        return null;
    }

    try {
        const client = createClient(url, secretKey, {
            auth: {
                persistSession: false,
                autoRefreshToken: false,
            },
        });
        return client;
    } catch (err: any) {
        logger.error('[SUPABASE STORAGE] Falha ao instanciar cliente Supabase:', err?.message || err);
        return null;
    }
}
