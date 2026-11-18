/**
 * Constantes de limites e regras de negócio para demandas do cidadão
 */
export const REGRAS_DEMANDA = {
    DESCRICAO_MIN_CHARS: 5,
    DESCRICAO_MAX_CHARS: 500,
    GPS_PRECISAO_MAXIMA_METROS: 200,
    GPS_FRESCO_MAX_IDADE_MS: 15000,
    DELTA_TEMPORAL_FOTO_GPS_MAX_MS: 15000,
    UPLOAD_MAX_BYTES: 10 * 1024 * 1024, // 10MB
    TOKEN_TTL_MS: 30 * 60 * 1000, // 30 minutos
} as const;
