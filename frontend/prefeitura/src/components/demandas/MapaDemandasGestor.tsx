import React, { useEffect, useRef, useMemo } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  filtrarDemandasComCoordenadas,
  agruparPorPonto,
  statusMaisUrgente,
  escaparHtml,
  CONFIG_MAPA,
} from '../../utils/geometriaDemandas.js';
import { DemandaStatus, STATUS_LABEL } from '../../../../../shared/contracts/demandaStatus.js';

export interface DemandaMapa {
  id: string;
  protocolo: string;
  descricao: string;
  endereco: string | null;
  origem_endereco?: 'manual' | 'geocodificacao' | null;
  fotoUrl: string | null;
  latitude: number | null;
  longitude: number | null;
  accuracy?: number | null;
  setor: string | null;
  status: DemandaStatus | string;
  data_criacao: string;
  data_atualizacao: string | null;
}

export interface MapaDemandasGestorProps {
  demandas: DemandaMapa[];
  selecionada: DemandaMapa | null;
  onSelecionarDemanda: (demanda: DemandaMapa) => void;
  altura?: string;
  className?: string;
}

/**
 * Cria o ícone estilizado do marcador com cores correspondentes aos status da Prefeitura.
 */
function criarIconeMarcador(status: string, isSelected: boolean, quantidade = 1): L.DivIcon {
  let corFundo = '#64748b'; // slate-500

  switch (status) {
    case 'PENDENTE':
      corFundo = '#f59e0b'; // amber-500
      break;
    case 'EM_ANALISE':
    case 'EM_ANDAMENTO':
      corFundo = '#0284c7'; // sky-600
      break;
    case 'CONCLUIDA':
      corFundo = '#16a34a'; // green-600
      break;
  }

  const tamanho = (isSelected ? 34 : 26) + (quantidade > 1 ? 6 : 0);
  // Grupo: mostra quantas demandas estão no mesmo ponto (girado de volta, porque o pino é girado -45°).
  const miolo =
    quantidade > 1
      ? `<span style="transform: rotate(45deg); color: #ffffff; font-weight: 900; font-size: 12px; line-height: 1;">${quantidade > 99 ? '99+' : quantidade}</span>`
      : `<div style="width: ${isSelected ? 12 : 8}px; height: ${isSelected ? 12 : 8}px; background-color: #ffffff; border-radius: 50%;"></div>`;
  const destaque = isSelected
    ? 'box-shadow: 0 0 0 3px #ffffff, 0 0 0 6px #22c55e, 0 10px 15px -3px rgba(0, 0, 0, 0.4); transform: rotate(-45deg) scale(1.1); z-index: 999;'
    : 'box-shadow: 0 3px 6px -1px rgba(0, 0, 0, 0.25); transform: rotate(-45deg);';

  const html = `
    <div style="
      width: ${tamanho}px;
      height: ${tamanho}px;
      background-color: ${corFundo};
      border: 2px solid #ffffff;
      border-radius: 50% 50% 50% 0;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      transition: all 0.2s ease-in-out;
      ${destaque}
    ">
      ${miolo}
    </div>
  `;

  return L.divIcon({
    className: 'fc-leaflet-marker',
    html,
    iconSize: [tamanho, tamanho],
    iconAnchor: [tamanho / 2, tamanho],
    popupAnchor: [0, -tamanho],
  });
}

/**
 * Cria o HTML do popup do marcador com dados resumidos e sem expor dados sensíveis.
 */
const rotuloStatus = (status: string) => (STATUS_LABEL as Record<string, string>)[status] || status;
const encurtarTexto = (texto: string, max: number) => (texto.length > max ? `${texto.slice(0, max - 3)}...` : texto);

// Todo texto vindo do banco passa por escaparHtml: endereço e descrição são digitados pelo cidadão.
function criarHtmlPopup(demanda: DemandaMapa): string {
  const setorTexto = demanda.setor || 'Setor não informado';
  const enderecoTexto = demanda.endereco || 'Endereço textual não informado';

  return `
    <div style="font-family: inherit; font-size: 11px; color: #1e293b; min-width: 190px; max-width: 240px; padding: 2px;">
      <div style="display: flex; align-items: center; justify-content: space-between; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; margin-bottom: 6px;">
        <span style="font-weight: 800; color: #059669; font-size: 11px;">${escaparHtml(demanda.protocolo)}</span>
        <span style="font-weight: 700; font-size: 9px; padding: 1px 6px; border-radius: 4px; background-color: #f1f5f9; color: #334155;">${escaparHtml(rotuloStatus(demanda.status))}</span>
      </div>
      <p style="font-weight: 600; color: #0f172a; margin: 0 0 6px 0; line-height: 1.3;">${escaparHtml(encurtarTexto(demanda.descricao ?? '', 90))}</p>
      <div style="color: #475569; margin-bottom: 3px;">
        <strong>Setor:</strong> ${escaparHtml(setorTexto)}
      </div>
      <div style="color: #64748b; margin-bottom: 8px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
        <strong>Local:</strong> ${escaparHtml(enderecoTexto)}
      </div>
      <button
        id="btn-popup-${escaparHtml(demanda.id)}"
        style="width: 100%; background-color: #059669; color: #ffffff; border: none; font-weight: 700; font-size: 10px; padding: 6px 8px; border-radius: 6px; cursor: pointer; transition: background-color 0.15s ease;"
        onmouseover="this.style.backgroundColor='#047857'"
        onmouseout="this.style.backgroundColor='#059669'"
      >
        Ver detalhes completos &rarr;
      </button>
    </div>
  `;
}

/** Várias demandas no mesmo ponto: lista com um botão "Abrir" para cada uma. */
function criarHtmlPopupGrupo(grupo: DemandaMapa[]): string {
  if (grupo.length === 1) return criarHtmlPopup(grupo[0]);
  const linhas = grupo
    .map(
      (d) => `
      <li style="display: flex; align-items: center; gap: 6px; padding: 5px 0; border-top: 1px solid #f1f5f9;">
        <div style="flex: 1; min-width: 0;">
          <div style="font-weight: 800; color: #059669;">${escaparHtml(d.protocolo)}
            <span style="font-weight: 700; font-size: 9px; color: #334155; background: #f1f5f9; padding: 0 5px; border-radius: 4px;">${escaparHtml(rotuloStatus(d.status))}</span>
          </div>
          <div style="color: #475569; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${escaparHtml(encurtarTexto(d.descricao ?? '', 45))}</div>
        </div>
        <button id="btn-popup-${escaparHtml(d.id)}" aria-label="Abrir demanda ${escaparHtml(d.protocolo)}" style="background-color: #059669; color: #ffffff; border: none; font-weight: 700; font-size: 10px; padding: 4px 8px; border-radius: 6px; cursor: pointer;">Abrir</button>
      </li>`
    )
    .join('');
  return `
    <div style="font-family: inherit; font-size: 11px; color: #1e293b; min-width: 210px; max-width: 260px;">
      <div style="font-weight: 800; color: #0f172a; margin-bottom: 4px;">${grupo.length} demandas neste mesmo ponto</div>
      <ul style="list-style: none; margin: 0; padding: 0; max-height: 220px; overflow-y: auto;">${linhas}</ul>
    </div>
  `;
}

export const MapaDemandasGestor: React.FC<MapaDemandasGestorProps> = ({
  demandas,
  selecionada,
  onSelecionarDemanda,
  altura = '580px',
  className = '',
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const gruposNoMapaRef = useRef<{ marker: L.Marker; grupo: DemandaMapa[] }[]>([]);

  // Filtra estritamente demandas com coordenadas válidas e finitas
  const demandasComCoordenadas = useMemo(
    () => filtrarDemandasComCoordenadas(demandas),
    [demandas]
  );

  // O que importa para os pinos: quais demandas, onde estão e o status (que define a cor).
  const assinaturaPinos = demandasComCoordenadas
    .map((d) => `${d.id}@${d.latitude},${d.longitude}:${d.status}`)
    .join('|');
  // O que importa para o enquadramento: só quais demandas estão no mapa.
  const assinaturaConjunto = demandasComCoordenadas.map((d) => d.id).sort().join('|');
  const ultimoConjuntoRef = useRef('');

  // Inicializa o mapa Leaflet na montagem do componente
  useEffect(() => {
    if (!mapContainerRef.current) return;
    if (mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: CONFIG_MAPA.centroPadrao,
      zoom: CONFIG_MAPA.zoomPadrao,
      zoomControl: true,
      attributionControl: true,
    });

    const tileLayer = L.tileLayer(CONFIG_MAPA.tileUrl, {
      attribution: CONFIG_MAPA.atribuicao,
      subdomains: CONFIG_MAPA.subdominios,
      maxZoom: CONFIG_MAPA.maxZoom,
    });

    tileLayer.addTo(map);

    const layerGroup = L.layerGroup().addTo(map);
    markersLayerRef.current = layerGroup;
    mapInstanceRef.current = map;

    // Invalida o tamanho do contêiner para evitar renderização cinza no mount
    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 100);

    // Observa mudanças de dimensão/visibilidade (ex.: retorno de hidden -> block em mobile/tablet
    // ou rotação retrato/paisagem) para atualizar o mapa sem recriar a instância.
    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (entry && entry.contentRect.width > 0 && entry.contentRect.height > 0) {
          mapInstanceRef.current?.invalidateSize();
        }
      });
      resizeObserver.observe(mapContainerRef.current);
    }

    return () => {
      clearTimeout(timer);
      resizeObserver?.disconnect();
      map.remove();
      mapInstanceRef.current = null;
      markersLayerRef.current = null;
      gruposNoMapaRef.current = [];
    };
  }, []);

  // Redimensiona o mapa caso o contêiner mude de visibilidade ou tamanho
  useEffect(() => {
    if (mapInstanceRef.current) {
      mapInstanceRef.current.invalidateSize();
    }
  }, [altura, demandas.length]);

  // Atualiza os marcadores no mapa quando o conjunto de demandas filtradas muda
  useEffect(() => {
    const map = mapInstanceRef.current;
    const layer = markersLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    gruposNoMapaRef.current = [];

    if (demandasComCoordenadas.length === 0) {
      ultimoConjuntoRef.current = '';
      return;
    }

    const bounds = L.latLngBounds([]);

    // Um pino por ponto: demandas no mesmo lugar viram um pino com o número delas.
    agruparPorPonto(demandasComCoordenadas).forEach((grupo) => {
      const primeira = grupo[0];
      const latLng = L.latLng(primeira.latitude, primeira.longitude);
      bounds.extend(latLng);

      const isSelected = grupo.some((d) => d.id === selecionada?.id);
      const status = statusMaisUrgente(grupo.map((d) => String(d.status)));
      const icone = criarIconeMarcador(status, isSelected, grupo.length);

      const marker = L.marker(latLng, {
        icon: icone,
        title: grupo.length > 1 ? `${grupo.length} demandas neste ponto` : `${primeira.protocolo} - ${primeira.descricao}`,
        zIndexOffset: isSelected ? 1000 : 100,
      });

      marker.bindPopup(criarHtmlPopupGrupo(grupo), {
        closeButton: true,
        autoClose: true,
        className: 'fc-leaflet-custom-popup',
      });

      // Pino de uma demanda só: o clique já seleciona (no grupo, a escolha é feita na lista do popup)
      if (grupo.length === 1) {
        marker.on('click', () => {
          onSelecionarDemanda(primeira);
        });
      }

      // Vincula os botões do popup para selecionar cada demanda
      marker.on('popupopen', () => {
        for (const demanda of grupo) {
          const btn = document.getElementById(`btn-popup-${demanda.id}`);
          if (btn) {
            btn.onclick = (e) => {
              e.preventDefault();
              onSelecionarDemanda(demanda);
            };
          }
        }
      });

      marker.addTo(layer);
      gruposNoMapaRef.current.push({ marker, grupo });
    });

    // Reenquadra só quando o conjunto de demandas muda; abrir ou atualizar uma demanda mantém o zoom do usuário.
    if (assinaturaConjunto !== ultimoConjuntoRef.current) {
      ultimoConjuntoRef.current = assinaturaConjunto;
      if (demandasComCoordenadas.length === 1) {
        map.setView(bounds.getCenter(), 15, { animate: true });
      } else {
        map.fitBounds(bounds, { padding: [40, 40], maxZoom: 16, animate: true });
      }
    }
    // Só a assinatura: a lista chega como array novo a cada redesenho da tela, mesmo sem mudar nada.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assinaturaPinos]);

  // Atualiza visualmente o marcador selecionado sem recriar o mapa inteiro
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    gruposNoMapaRef.current.forEach(({ marker, grupo }) => {
      const isSelected = grupo.some((d) => d.id === selecionada?.id);
      marker.setIcon(criarIconeMarcador(statusMaisUrgente(grupo.map((d) => String(d.status))), isSelected, grupo.length));
      marker.setZIndexOffset(isSelected ? 1000 : 100);

      if (isSelected) {
        // Suavemente aproxima o centro para a demanda selecionada se estiver fora de visão
        if (!map.getBounds().contains(marker.getLatLng())) {
          map.panTo(marker.getLatLng(), { animate: true });
        }
      }
    });
  }, [selecionada?.id, demandasComCoordenadas]);

  return (
    <div className={`relative isolate w-full rounded-xl overflow-hidden border border-slate-200 shadow-sm bg-slate-50 ${className}`}>
      {/* Contêiner físico do Leaflet */}
      <div
        ref={mapContainerRef}
        style={{ height: altura, width: '100%' }}
        className="z-0"
        tabIndex={0}
        aria-label="Mapa de demandas geolocalizadas"
      />

      {/* Estado vazio quando não há nenhuma demanda com coordenadas válidas */}
      {demandasComCoordenadas.length === 0 && (
        <div className="absolute inset-0 bg-white/90 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center z-10">
          <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mb-3">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          </div>
          <h4 className="text-sm font-bold text-slate-800 mb-1">Nenhuma coordenada no filtro atual</h4>
          <p className="text-xs text-slate-500 max-w-sm leading-relaxed">
            Nenhuma das demandas carregadas possui coordenadas GPS válidas. Você pode consultar todas as manifestações na visualização em lista.
          </p>
        </div>
      )}

      {/* Legenda compacta de status flutuante no canto inferior esquerdo */}
      {demandasComCoordenadas.length > 0 && (
        <div className="absolute bottom-6 left-3 bg-white/95 backdrop-blur-sm border border-slate-200/90 rounded-lg p-2.5 shadow-md text-[10px] text-slate-700 flex flex-col gap-1.5 z-[500] pointer-events-auto">
          <span className="font-bold text-slate-900 border-b border-slate-200 pb-1 mb-0.5">Status no mapa</span>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500 border border-amber-600"></span>
            <span>Pendente</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-sky-600 border border-sky-700"></span>
            <span>Em análise / andamento</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-green-600 border border-green-700"></span>
            <span>Concluída</span>
          </div>
        </div>
      )}
    </div>
  );
};
