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
  bairro: string; // vazio quando o mapa não informa
}

export interface EnderecoReverso {
  endereco: string;
  bairro: string | null;
}

interface CacheEntry {
  resultado: EnderecoReverso | null;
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

// Retângulo do município de Eunápolis (minLon,minLat,maxLon,maxLat), do boundingbox do Nominatim.
const BBOX_EUNAPOLIS = '-39.8646,-16.5479,-39.3824,-16.0768';
const LIMITE_SUGESTOES = 6;

// Tira "casa 19", "nº 19", "lote 3" etc. da busca e guarda à parte, para não confundir o buscador.
// "n" sozinho e "no" ficam de fora para não estragar "Rua N" nem frases como "buraco no".
const RE_COMPLEMENTO = /[,\s]*\b(?:casa|n[º°]|n\.|n[uú]mero|num|nr|lote|lt|quadra|qd|apto?|apartamento|bloco|bl)\.?\s*(\d+[a-z]?)\b/gi;
// "caminho 9" também é buscado como "caminho 09": no mapa existem os dois formatos.
// Não vale para datas ("Rua 1 de Maio", "Av. 7 de Setembro").
const RE_VIA_NUMERO = /\b(caminho|rua|travessa|beco|avenida|av\.?|alameda|vila)\s+(\d)\b(?!\s+de\b)/gi;
const SO_TIPO_DE_VIA = /^(caminho|rua|travessa|beco|avenida|av\.?|alameda|vila)$/i;

export function normalizarConsulta(termo: string): { variantes: string[]; complemento: string } {
  const complementos: string[] = [];
  const limpa = termo
    .replace(RE_COMPLEMENTO, (trecho) => {
      complementos.push(trecho.replace(/^[,\s]+/, '').trim());
      return ' ';
    })
    .replace(/\s+/g, ' ')
    .replace(/[\s,]+$/, '')
    .trim();
  // "Rua Quadra 10" não pode virar só "Rua": aí a "quadra" é o nome da via.
  const soVia = SO_TIPO_DE_VIA.test(limpa);
  const busca = soVia ? termo.trim() : limpa;
  const comZero = busca.replace(RE_VIA_NUMERO, '$1 0$2');
  return {
    variantes: comZero !== busca ? [comZero, busca] : [busca],
    complemento: soVia ? '' : complementos.join(', '),
  };
}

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
      const { variantes } = normalizarConsulta(termoLimpo);
      if (!variantes[0] || variantes[0].length < 3) {
        clearTimeout(timeoutId);
        return [];
      }

      // Photon restrito ao município de Eunápolis; uma consulta por variante (com e sem zero), em paralelo.
      const respostas = await Promise.allSettled(
        variantes.map((q) =>
          fetch(
            `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=5&lat=-16.3721&lon=-39.5756&bbox=${BBOX_EUNAPOLIS}`,
            { headers: { Accept: 'application/json' }, signal: activeController.signal }
          )
        )
      );

      clearTimeout(timeoutId);

      // Uma consulta que falha (ex.: 429) não esconde a outra; vazio só se as duas falharem.
      const respostasOk = respostas.flatMap((r) => (r.status === 'fulfilled' && r.value.ok ? [r.value] : []));
      if (respostasOk.length === 0) {
        return [];
      }

      const geojsons = await Promise.all(respostasOk.map((r) => r.json().catch(() => null)));
      const features = geojsons.flatMap((g) => (g && Array.isArray(g.features) ? g.features : []));

      const sugestoes: SugestaoEndereco[] = [];
      const vistos = new Set<string>();

      for (let i = 0; i < features.length && sugestoes.length < LIMITE_SUGESTOES; i++) {
        const feature = features[i];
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

        const cidade = props.city || props.town || props.municipality || '';
        // O bairro vem em locality/neighbourhood; em Eunápolis, district traz o nome da cidade.
        const bairroBruto = props.locality || props.neighbourhood || props.suburb || props.district || '';
        const bairro = bairroBruto !== cidade ? bairroBruto : '';
        const estado = props.state || '';

        // Mesma via devolvida pelas duas variantes: mostra uma vez só.
        const chave = `${logradouro}|${bairro}|${lat.toFixed(4)}|${lon.toFixed(4)}`;
        if (vistos.has(chave)) continue;
        vistos.add(chave);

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
          bairro,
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
  ): Promise<EnderecoReverso | null> {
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
      return entradaCache.resultado;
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
        cacheCoordenadas.set(chaveCache, { resultado: null, timestamp: Date.now() });
        return null;
      }

      const dados = await resposta.json();
      if (!dados || typeof dados !== 'object') {
        cacheCoordenadas.set(chaveCache, { resultado: null, timestamp: Date.now() });
        return null;
      }

      const address = dados.address || {};
      const logradouro = address.road || address.pedestrian || address.footway || address.street || '';
      const numero = address.house_number ? `, nº ${address.house_number}` : '';
      // neighbourhood primeiro: é o mesmo nome que o Photon devolve em locality (ex.: "URBIS II").
      const bairro = address.neighbourhood || address.suburb || address.residential || '';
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

      const resultado = enderecoFormatado ? { endereco: enderecoFormatado, bairro: bairro || null } : null;
      cacheCoordenadas.set(chaveCache, { resultado, timestamp: Date.now() });
      return resultado;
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
