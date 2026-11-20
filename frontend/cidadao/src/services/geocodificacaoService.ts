/**
 * Serviço de Geocodificação Reversa para o Frontend Cidadão.
 * 
 * Regras arquiteturais obrigatórias:
 * 1. Não inventar endereço sintético a partir de coordenadas.
 * 2. Em caso de falha, timeout ou erro de rede, retornar estritamente `null`.
 * 3. Nunca gravar mensagens técnicas ("Erro", "GPS...") no campo de endereço.
 * 4. Evitar requisições duplicadas via cache em memória.
 */

interface CacheEntry {
  endereco: string | null;
  timestamp: number;
}

const cacheCoordenadas = new Map<string, CacheEntry>();
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutos

let controladorRequisicaoAtiva: AbortController | null = null;

export const geocodificacaoService = {
  /**
   * Obtém o endereço textual aproximado a partir de coordenadas GPS.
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
      isNaN(latitude) ||
      isNaN(longitude)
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
    if (controladorRequisicaoAtiva) {
      try {
        controladorRequisicaoAtiva.abort();
      } catch {
        // Ignora cancelamento prévio
      }
    }

    controladorRequisicaoAtiva = new AbortController();
    const timeoutId = setTimeout(() => {
      controladorRequisicaoAtiva?.abort();
    }, timeoutMs);

    try {
      const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${encodeURIComponent(
        latitude
      )}&lon=${encodeURIComponent(longitude)}&zoom=18&addressdetails=1`;

      const resposta = await fetch(url, {
        headers: {
          'Accept-Language': 'pt-BR,pt;q=0.9',
        },
        signal: controladorRequisicaoAtiva.signal,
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
        // Pega as primeiras 3 partes legíveis do display_name para não poluir
        const partes = dados.display_name.split(',').map((p: string) => p.trim());
        enderecoFormatado = partes.slice(0, 3).join(', ');
      }

      cacheCoordenadas.set(chaveCache, { endereco: enderecoFormatado, timestamp: Date.now() });
      return enderecoFormatado;
    } catch {
      // Falha de rede, timeout ou abort: retorna null sem expor erro técnico
      clearTimeout(timeoutId);
      return null;
    } finally {
      controladorRequisicaoAtiva = null;
    }
  },

  /**
   * Limpa o cache de geocodificação em memória (útil para testes).
   */
  limparCache(): void {
    cacheCoordenadas.clear();
  },
};
