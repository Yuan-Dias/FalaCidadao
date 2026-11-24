/**
 * Utilitários de Geometria e Validação de Coordenadas para o Painel da Prefeitura.
 * 
 * Regras arquiteturais obrigatórias:
 * 1. Não considerar apenas checagens de diferente de null.
 * 2. Latitude deve ser um número finito entre -90 e 90.
 * 3. Longitude deve ser um número finito entre -180 e 180.
 * 4. Nenhuma coordenada artificial ou aproximada deve ser gerada para dados ausentes.
 */

export interface DemandaComCoordenadas {
  id: string;
  protocolo: string;
  descricao: string;
  endereco: string | null;
  origem_endereco?: 'manual' | 'geocodificacao' | null;
  fotoUrl: string | null;
  latitude: number;
  longitude: number;
  accuracy?: number | null;
  setor: string | null;
  status: string;
  data_criacao: string;
  data_atualizacao: string | null;
}

/**
 * Valida rigorosamente se um par de coordenadas é válido e finito no globo terrestre.
 */
export function isCoordenadaValida(lat: unknown, lon: unknown): lat is number {
  if (typeof lat !== 'number' || typeof lon !== 'number') return false;
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return false;
  if (lat < -90 || lat > 90) return false;
  if (lon < -180 || lon > 180) return false;
  return true;
}

/**
 * Filtra estritamente demandas que possuem coordenadas válidas e finitas.
 */
export function filtrarDemandasComCoordenadas<T extends { latitude: number | null; longitude: number | null }>(
  demandas: T[]
): (T & { latitude: number; longitude: number })[] {
  if (!Array.isArray(demandas)) return [];
  return demandas.filter(
    (d): d is T & { latitude: number; longitude: number } => isCoordenadaValida(d.latitude, d.longitude)
  );
}

/**
 * Calcula métricas transparentes de cobertura de localização para o conjunto de demandas atualmente carregadas.
 */
export function calcularMetricasLocalizacao<T extends { latitude: number | null; longitude: number | null }>(
  demandas: T[]
): {
  total: number;
  comLocalizacao: number;
  semLocalizacao: number;
} {
  const total = Array.isArray(demandas) ? demandas.length : 0;
  const comLocalizacao = Array.isArray(demandas)
    ? demandas.filter((d) => isCoordenadaValida(d.latitude, d.longitude)).length
    : 0;
  return {
    total,
    comLocalizacao,
    semLocalizacao: total - comLocalizacao,
  };
}

/**
 * Configuração centralizada do provedor de mapas (OpenStreetMap público, sem API Key).
 */
export const CONFIG_MAPA = {
  // Provedor primário: OpenStreetMap Standard (aberto, sem exigência de API Key)
  tileUrl: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
  atribuicao:
    '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
  subdominios: 'abc',
  maxZoom: 19,
  minZoom: 4,

  // Ponto central padrão de fallback quando não há nenhum marcador (Bahia/Costa do Descobrimento)
  centroPadrao: [-16.3721, -39.5756] as [number, number],
  zoomPadrao: 13,
} as const;

/**
 * Agrupa demandas que estão no mesmo ponto (6 casas decimais ≈ 10 cm).
 * Sem isso, pinos idênticos ficam empilhados e o mapa parece mostrar uma só demanda.
 */
export function agruparPorPonto<T extends { latitude: number; longitude: number }>(demandas: T[]): T[][] {
  const grupos = new Map<string, T[]>();
  for (const d of demandas) {
    const chave = `${d.latitude.toFixed(6)},${d.longitude.toFixed(6)}`;
    const grupo = grupos.get(chave);
    if (grupo) grupo.push(d);
    else grupos.set(chave, [d]);
  }
  return [...grupos.values()];
}

// Ordem de urgência para a cor do pino de um grupo: a demanda mais urgente define a cor.
const URGENCIA: Record<string, number> = { PENDENTE: 0, EM_ANALISE: 1, EM_ANDAMENTO: 1, CONCLUIDA: 2, CANCELADA: 3 };

export function statusMaisUrgente(status: string[]): string {
  return [...status].sort((a, b) => (URGENCIA[a] ?? 4) - (URGENCIA[b] ?? 4))[0] ?? '';
}

/** Escapa texto para entrar em HTML montado à mão (popups do Leaflet): nunca vira código. */
export function escaparHtml(texto: unknown): string {
  return String(texto ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}
