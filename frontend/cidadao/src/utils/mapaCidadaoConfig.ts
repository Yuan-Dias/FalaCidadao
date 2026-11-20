/**
 * Configuração cartográfica e de tiles para o componente de mapa do Cidadão.
 * Provedor oficial aberto: OpenStreetMap Standard (sem exigência de API Key).
 * 
 * Módulo puro, sem dependência do objeto global 'window' para permitir execução em testes Node.js.
 */
export const CONFIG_MAPA_CIDADAO = {
  tileUrl: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
  atribuicao:
    '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
  subdominios: 'abc',
  maxZoom: 19,
  minZoom: 4,

  // Ponto de partida padrão para Eunápolis - BA (região central)
  centroPadrao: [-16.3721, -39.5756] as [number, number],
  zoomPadrao: 15,
  zoomComPonto: 16,
} as const;

/**
 * Valida estritamente se um par de coordenadas é numérico, finito e está dentro dos limites globais.
 */
export function isCoordenadaValida(lat: unknown, lon: unknown): lat is number {
  if (typeof lat !== 'number' || typeof lon !== 'number') return false;
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return false;
  if (lat < -90 || lat > 90) return false;
  if (lon < -180 || lon > 180) return false;
  return true;
}

/**
 * Gera a string HTML do marcador do cidadão.
 */
export function gerarHtmlMarcadorCidadao(arrastando: boolean = false): {
  html: string;
  tamanho: number;
} {
  const tamanho = arrastando ? 36 : 30;
  const sombra = arrastando
    ? 'box-shadow: 0 12px 20px -3px rgba(0, 0, 0, 0.45); transform: rotate(-45deg) scale(1.15);'
    : 'box-shadow: 0 4px 8px -1px rgba(0, 0, 0, 0.3); transform: rotate(-45deg);';

  const html = `
    <div style="
      width: ${tamanho}px;
      height: ${tamanho}px;
      background-color: #288C4E;
      border: 2.5px solid #ffffff;
      border-radius: 50% 50% 50% 0;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: grab;
      transition: all 0.15s ease-out;
      ${sombra}
    ">
      <div style="
        width: 10px;
        height: 10px;
        background-color: #ffffff;
        border-radius: 50%;
      "></div>
    </div>
  `;

  return { html, tamanho };
}
