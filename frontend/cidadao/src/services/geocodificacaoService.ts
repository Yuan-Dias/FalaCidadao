/**
 * Serviço de Geocodificação e Autocomplete para o Frontend Cidadão.
 * 
 * Regras arquiteturais obrigatórias:
 * 1. Não inventar endereço sintético nem coordenadas inexistentes.
 * 2. Em caso de falha de rede ou timeout, retornar array vazio ou null sem expor erro técnico.
 * 3. Nunca gravar mensagens de erro nos campos de endereço.
 * 4. Evitar requisições duplicadas via cache em memória.
 * 5. Não usar Nominatim para autocomplete (usar Photon com viés geográfico e cancelamento).
 */

export interface SugestaoEndereco {
  id: string;
  textoPrincipal: string;
  textoSecundario: string;
  textoCompleto: string;
  latitude: number;
  longitude: number;
}

interface CacheEntry {
  endereco: string | null;
  timestamp: number;
}

interface CacheBuscaEntry {
  sugestoes: SugestaoEndereco[];
  timestamp: number;
}

const cacheCoordenadas = new Map<string, CacheEntry>();
const cacheBuscas = new Map<string, CacheBuscaEntry>();
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutos

let controladorReversoAtivo: AbortController | null = null;
let controladorBuscaAtivo: AbortController | null = null;

export const geocodificacaoService = {
  /**
   * Busca sugestões preditivas de endereço (Autocomplete) via Photon API.
   * Utiliza viés geográfico próximo de Eunápolis/BA e cancela requisições obsoletas.
   */
  async buscarSugestoesEndereco(
    termo: string,
    timeoutMs: number = 4000,
    signalExterno?: AbortSignal
  ): Promise<SugestaoEndereco[]> {
    const termoLimpo = termo.trim();
    if (termoLimpo.length < 3) {
      return [];
    }

    const chaveCache = termoLimpo.toLowerCase();
    const cacheEntry = cacheBuscas.get(chaveCache);
    if (cacheEntry && Date.now() - cacheEntry.timestamp < CACHE_TTL_MS) {
      return cacheEntry.sugestoes;
    }

    // Cancela requisição de busca anterior em voo
    if (controladorBuscaAtivo) {
      try {
        controladorBuscaAtivo.abort();
      } catch {
        // Ignora cancelamento prévio
      }
    }

    controladorBuscaAtivo = new AbortController();
    const activeController = controladorBuscaAtivo;

    const timeoutId = setTimeout(() => {
      activeController.abort();
    }, timeoutMs);

    // Se houver um signal externo (ex: unmount do componente), escuta-o
    if (signalExterno) {
      signalExterno.addEventListener('abort', () => activeController.abort(), { once: true });
    }

    try {
      // Photon API com viés geográfico para a região de Eunápolis/Porto Seguro (Extremo Sul da Bahia)
      const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(
        termoLimpo
      )}&limit=5&lat=-16.3721&lon=-39.5756`;

      const resposta = await fetch(url, {
        headers: {
          Accept: 'application/json',
        },
        signal: activeController.signal,
      });

      clearTimeout(timeoutId);

      if (!resposta.ok) {
        return [];
      }

      const geojson = await resposta.json();
      if (!geojson || !Array.isArray(geojson.features)) {
        return [];
      }

      const sugestoes: SugestaoEndereco[] = [];

      for (let i = 0; i < geojson.features.length; i++) {
        const feature = geojson.features[i];
        const coords = feature?.geometry?.coordinates;

        // GeoJSON segue [longitude, latitude]
        if (!Array.isArray(coords) || coords.length < 2) continue;
        const lon = coords[0];
        const lat = coords[1];

        if (
          typeof lat !== 'number' ||
          typeof lon !== 'number' ||
          !Number.isFinite(lat) ||
          !Number.isFinite(lon) ||
          lat < -90 ||
          lat > 90 ||
          lon < -180 ||
          lon > 180
        ) {
          continue;
        }

        const props = feature.properties || {};
        const nome = props.name || props.street || '';
        const numero = props.housenumber ? `, nº ${props.housenumber}` : '';
        const logradouro = props.street && props.name && props.name !== props.street
          ? `${props.street} (${props.name})`
          : (nome || props.street || 'Local identificado');

        const bairro = props.district || props.suburb || props.neighbourhood || props.locality || '';
        const cidade = props.city || props.town || props.municipality || '';
        const estado = props.state || '';

        const textoPrincipal = `${logradouro}${numero}`;
        const partesSecundarias: string[] = [];
        if (bairro) partesSecundarias.push(bairro);
        if (cidade) partesSecundarias.push(cidade);
        if (estado) partesSecundarias.push(estado);

        const textoSecundario = partesSecundarias.join(' - ');
        const textoCompleto = textoSecundario
          ? `${textoPrincipal}, ${textoSecundario}`
          : textoPrincipal;

        sugestoes.push({
          id: `${lat.toFixed(5)}_${lon.toFixed(5)}_${i}`,
          textoPrincipal,
          textoSecundario,
          textoCompleto,
          latitude: lat,
          longitude: lon,
        });
      }

      cacheBuscas.set(chaveCache, { sugestoes, timestamp: Date.now() });
      return sugestoes;
    } catch {
      clearTimeout(timeoutId);
      return [];
    } finally {
      if (controladorBuscaAtivo === activeController) {
        controladorBuscaAtivo = null;
      }
    }
  },

  /**
   * Obtém o endereço textual aproximado a partir de coordenadas GPS (Geocodificação Reversa).
   * Retorna null se não for possível obter ou se a requisição falhar/estourar timeout.
   */
  async obterEnderecoPorCoordenadas(
    latitude: number,
    longitude: number,
    timeoutMs: number = 4000
  ): Promise<string | null> {
    if (
      typeof latitude !== 'number' ||
      typeof longitude !== 'number' ||
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      return null;
    }

    // Chave de cache com 4 casas decimais (~11 metros de tolerância)
    const chaveCache = `${latitude.toFixed(4)},${longitude.toFixed(4)}`;
    const entradaCache = cacheCoordenadas.get(chaveCache);
    if (entradaCache && Date.now() - entradaCache.timestamp < CACHE_TTL_MS) {
      return entradaCache.endereco;
    }

    // Cancela requisição anterior em andamento para evitar sobreposição
    if (controladorReversoAtivo) {
      try {
        controladorReversoAtivo.abort();
      } catch {
        // Ignora cancelamento prévio
      }
    }

    controladorReversoAtivo = new AbortController();
    const activeController = controladorReversoAtivo;

    const timeoutId = setTimeout(() => {
      activeController.abort();
    }, timeoutMs);

    try {
      const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${encodeURIComponent(
        latitude
      )}&lon=${encodeURIComponent(longitude)}&zoom=18&addressdetails=1`;

      const resposta = await fetch(url, {
        headers: {
          'Accept-Language': 'pt-BR,pt;q=0.9',
        },
        signal: activeController.signal,
      });

      clearTimeout(timeoutId);

      if (!resposta.ok) {
        cacheCoordenadas.set(chaveCache, { endereco: null, timestamp: Date.now() });
        return null;
      }

      const dados = await resposta.json();
      if (!dados || typeof dados !== 'object') {
        cacheCoordenadas.set(chaveCache, { endereco: null, timestamp: Date.now() });
        return null;
      }

      const address = dados.address || {};
      const logradouro = address.road || address.pedestrian || address.footway || address.street || '';
      const numero = address.house_number ? `, nº ${address.house_number}` : '';
      const bairro = address.suburb || address.neighbourhood || address.residential || '';
      const cidade = address.city || address.town || address.municipality || address.village || '';

      let enderecoFormatado: string | null = null;

      if (logradouro && cidade) {
        enderecoFormatado = `${logradouro}${numero}${bairro ? ` - ${bairro}` : ''}, ${cidade}`;
      } else if (logradouro) {
        enderecoFormatado = `${logradouro}${numero}${bairro ? ` - ${bairro}` : ''}`;
      } else if (dados.display_name && typeof dados.display_name === 'string') {
        const partes = dados.display_name.split(',').map((p: string) => p.trim());
        enderecoFormatado = partes.slice(0, 3).join(', ');
      }

      cacheCoordenadas.set(chaveCache, { endereco: enderecoFormatado, timestamp: Date.now() });
      return enderecoFormatado;
    } catch {
      clearTimeout(timeoutId);
      return null;
    } finally {
      if (controladorReversoAtivo === activeController) {
        controladorReversoAtivo = null;
      }
    }
  },

  /**
   * Limpa o cache de geocodificação e buscas em memória (útil para testes).
   */
  limparCache(): void {
    cacheCoordenadas.clear();
    cacheBuscas.clear();
  },
};
