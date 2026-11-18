import crypto from 'node:crypto';
import { db } from '../config/firebase.js';
import { AppError } from '../utils/AppError.js';
import logger from '../utils/logger.js';
import { ERROS, REGRAS_DEMANDA } from '@falacidadao/shared';

export interface GeocodificacaoTemporariaDoc {
    token: string;
    latitude: number;
    longitude: number;
    endereco: string;
    detalhes: any;
    criado_em: string;
    expira_em: number;
    consumido: boolean;
    demanda_protocolo: string | null;
    consumido_em?: string;
}

interface CacheItem {
    endereco: string;
    detalhes: any;
    timestamp: number;
}

const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 horas
const cacheGeocodificacao = new Map<string, CacheItem>();

// Fila sequencial assíncrona para garantir exatamente 1 req/s ao Nominatim (sem estouros por rajadas)
let filaNominatim: Promise<any> = Promise.resolve();
const INTERVALO_MINIMO_MS = 1000; // Máximo 1 req/s conforme a Nominatim Usage Policy

const escalonarRequisicaoNominatim = <T>(fn: () => Promise<T>): Promise<T> => {
    const proxima = filaNominatim.then(async () => {
        await new Promise((resolve) => setTimeout(resolve, INTERVALO_MINIMO_MS));
        return fn();
    });
    filaNominatim = proxima.catch(() => {});
    return proxima;
};

/**
 * Normaliza e gera chave de cache geográfica com granularidade de ~11 metros (4 casas decimais).
 */
export const obterChaveCache = (lat: number, lon: number): string => {
    return `${lat.toFixed(4)},${lon.toFixed(4)}`;
};

export const limparCacheExpirado = (): void => {
    const agora = Date.now();
    for (const [chave, item] of cacheGeocodificacao.entries()) {
        if (agora - item.timestamp > CACHE_TTL_MS) {
            cacheGeocodificacao.delete(chave);
        }
    }
};

/**
 * Transforma coordenadas GPS em endereço legível através do serviço Nominatim OpenStreetMap,
 * aplicando conformidade de cabeçalhos, rate-limiting estrito em fila e persistindo evidência temporária.
 */
export const geocodificarCoordenadas = async (
    lat: number,
    lon: number
): Promise<{ endereco: string; detalhes: any; geoToken: string }> => {
    if (typeof lat !== 'number' || typeof lon !== 'number' || Number.isNaN(lat) || Number.isNaN(lon)) {
        throw new AppError(ERROS.E_COORDENADAS_INVALIDAS.mensagem, 400, ERROS.E_COORDENADAS_INVALIDAS.codigo);
    }

    if (lat < -90 || lat > 90 || lon < -180 || lon > 180) {
        throw new AppError(ERROS.E_COORDENADAS_INVALIDAS.mensagem, 400, ERROS.E_COORDENADAS_INVALIDAS.codigo);
    }

    let enderecoFinal = '';
    let detalhesFinais: any = {};

    const chave = obterChaveCache(lat, lon);
    const itemEmCache = cacheGeocodificacao.get(chave);
    if (itemEmCache && Date.now() - itemEmCache.timestamp < CACHE_TTL_MS) {
        enderecoFinal = itemEmCache.endereco;
        detalhesFinais = itemEmCache.detalhes;
    } else {
        const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${encodeURIComponent(
            lat
        )}&lon=${encodeURIComponent(lon)}&zoom=18&addressdetails=1`;

        try {
            const data: any = await escalonarRequisicaoNominatim(async () => {
                const response = await fetch(url, {
                    method: 'GET',
                    headers: {
                        'User-Agent': 'FalaCidadao-Prefeitura/1.0 (ouvidoria@municipio.gov.br)',
                        'Accept-Language': 'pt-BR',
                        Accept: 'application/json',
                    },
                    signal: AbortSignal.timeout(6000),
                });

                if (!response.ok) {
                    logger.warn(`Nominatim retornou status ${response.status} para lat=${lat}, lon=${lon}`);
                    throw new AppError(ERROS.E_GEOCODIFICACAO_FALHOU.mensagem, 400, ERROS.E_GEOCODIFICACAO_FALHOU.codigo);
                }

                return await response.json();
            });

            if (!data || (!data.display_name && !data.address)) {
                throw new AppError(ERROS.E_GEOCODIFICACAO_FALHOU.mensagem, 400, ERROS.E_GEOCODIFICACAO_FALHOU.codigo);
            }

            const road = data.address?.road || data.address?.pedestrian || data.address?.suburb || '';
            const city = data.address?.city || data.address?.town || data.address?.municipality || '';
            const shortAddress = road && city ? `${road}, ${city}` : data.display_name;

            if (!shortAddress || shortAddress.trim().length < 5) {
                throw new AppError(ERROS.E_GEOCODIFICACAO_FALHOU.mensagem, 400, ERROS.E_GEOCODIFICACAO_FALHOU.codigo);
            }

            enderecoFinal = shortAddress.trim();
            detalhesFinais = data.address || {};

            cacheGeocodificacao.set(chave, {
                endereco: enderecoFinal,
                detalhes: detalhesFinais,
                timestamp: Date.now(),
            });

            if (cacheGeocodificacao.size > 2000) {
                limparCacheExpirado();
            }
        } catch (err: any) {
            if (err instanceof AppError) throw err;
            logger.error('Erro na chamada de geocodificação reversa:', err);
            throw new AppError(ERROS.E_GEOCODIFICACAO_FALHOU.mensagem, 400, ERROS.E_GEOCODIFICACAO_FALHOU.codigo);
        }
    }

    // Geração da evidência temporária imprevisível no Firestore
    const geoToken = `geo_${crypto.randomUUID()}`;
    const expiraEm = Date.now() + REGRAS_DEMANDA.TOKEN_TTL_MS;

    const docEvidencia: GeocodificacaoTemporariaDoc = {
        token: geoToken,
        latitude: lat,
        longitude: lon,
        endereco: enderecoFinal,
        detalhes: detalhesFinais,
        criado_em: new Date().toISOString(),
        expira_em: expiraEm,
        consumido: false,
        demanda_protocolo: null,
    };

    await db.collection('geocodificacoes_temporarias').doc(geoToken).set(docEvidencia);
    logger.info(`Evidência de geocodificação emitida: ${geoToken} (${enderecoFinal})`);

    return { endereco: enderecoFinal, detalhes: detalhesFinais, geoToken };
};

/**
 * Fase de Leitura na Transação: Valida a existência e integridade das coordenadas antes de qualquer escrita.
 */
export const obterEValidarGeoDocTx = async (
    t: FirebaseFirestore.Transaction,
    geoToken: string,
    latitude: number,
    longitude: number
): Promise<{ docRef: FirebaseFirestore.DocumentReference; data: GeocodificacaoTemporariaDoc }> => {
    const docRef = db.collection('geocodificacoes_temporarias').doc(geoToken);
    const docSnap = await t.get(docRef);

    if (!docSnap.exists) {
        throw new AppError('Evidência de geocodificação não encontrada ou inválida.', 400, ERROS.E_GEOCODIFICACAO_FALHOU.codigo);
    }

    const data = docSnap.data() as GeocodificacaoTemporariaDoc;

    if (data.consumido) {
        throw new AppError('Evidência de geocodificação já utilizada em outra demanda.', 400, ERROS.E_GEOCODIFICACAO_FALHOU.codigo);
    }

    if (Date.now() > data.expira_em) {
        throw new AppError('Evidência de geocodificação expirada. Obtenha a localização novamente.', 400, ERROS.E_GEOCODIFICACAO_FALHOU.codigo);
    }

    // Tolerância de ~22m (0.0002 graus) contra variações de ponto flutuante
    const latDiff = Math.abs(data.latitude - latitude);
    const lonDiff = Math.abs(data.longitude - longitude);
    if (latDiff > 0.0002 || lonDiff > 0.0002) {
        throw new AppError('As coordenadas informadas divergem da geocodificação oficial emitida.', 400, ERROS.E_COORDENADAS_INVALIDAS.codigo);
    }

    return { docRef, data };
};

/**
 * Fase de Escrita na Transação: Consome o geoToken vinculando ao protocolo.
 */
export const consumirGeoDocTx = (
    t: FirebaseFirestore.Transaction,
    docRef: FirebaseFirestore.DocumentReference,
    protocolo: string
): void => {
    t.update(docRef, {
        consumido: true,
        demanda_protocolo: protocolo,
        consumido_em: new Date().toISOString(),
    });
};
