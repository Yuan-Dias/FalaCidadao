import React, { useEffect, useRef, useMemo } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  filtrarDemandasComCoordenadas,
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
function criarIconeMarcador(status: string, isSelected: boolean): L.DivIcon {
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

  const tamanho = isSelected ? 34 : 26;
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
      <div style="
        width: ${isSelected ? 12 : 8}px;
        height: ${isSelected ? 12 : 8}px;
        background-color: #ffffff;
        border-radius: 50%;
      "></div>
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
function criarHtmlPopup(demanda: DemandaMapa): string {
  const rotulo = (STATUS_LABEL as Record<string, string>)[demanda.status] || demanda.status;
  const setorTexto = demanda.setor || 'Setor não informado';
  const enderecoTexto = demanda.endereco || 'Endereço textual não informado';
  const descricaoSanitizada = demanda.descricao.replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const descCurta =
    descricaoSanitizada.length > 90 ? `${descricaoSanitizada.slice(0, 87)}...` : descricaoSanitizada;

  return `
    <div style="font-family: inherit; font-size: 11px; color: #1e293b; min-width: 190px; max-width: 240px; padding: 2px;">
      <div style="display: flex; align-items: center; justify-content: space-between; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; margin-bottom: 6px;">
        <span style="font-weight: 800; color: #059669; font-size: 11px;">${demanda.protocolo}</span>
        <span style="font-weight: 700; font-size: 9px; padding: 1px 6px; border-radius: 4px; background-color: #f1f5f9; color: #334155;">${rotulo}</span>
      </div>
      <p style="font-weight: 600; color: #0f172a; margin: 0 0 6px 0; line-height: 1.3;">${descCurta}</p>
      <div style="color: #475569; margin-bottom: 3px;">
        <strong>Setor:</strong> ${setorTexto}
      </div>
      <div style="color: #64748b; margin-bottom: 8px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
        <strong>Local:</strong> ${enderecoTexto}
      </div>
      <button 
        id="btn-popup-${demanda.id}" 
        style="width: 100%; background-color: #059669; color: #ffffff; border: none; font-weight: 700; font-size: 10px; padding: 6px 8px; border-radius: 6px; cursor: pointer; transition: background-color 0.15s ease;"
        onmouseover="this.style.backgroundColor='#047857'"
        onmouseout="this.style.backgroundColor='#059669'"
      >
        Ver detalhes completos &rarr;
      </button>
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
  const markerByDemandIdRef = useRef<Map<string, L.Marker>>(new Map());

  // Filtra estritamente demandas com coordenadas válidas e finitas
  const demandasComCoordenadas = useMemo(
    () => filtrarDemandasComCoordenadas(demandas),
    [demandas]
  );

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

    return () => {
      clearTimeout(timer);
      map.remove();
      mapInstanceRef.current = null;
      markersLayerRef.current = null;
      markerByDemandIdRef.current.clear();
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
    markerByDemandIdRef.current.clear();

    if (demandasComCoordenadas.length === 0) return;

    const bounds = L.latLngBounds([]);

    demandasComCoordenadas.forEach((demanda) => {
      const latLng = L.latLng(demanda.latitude, demanda.longitude);
      bounds.extend(latLng);

      const isSelected = selecionada?.id === demanda.id;
      const icone = criarIconeMarcador(demanda.status, isSelected);

      const marker = L.marker(latLng, {
        icon: icone,
        title: `${demanda.protocolo} - ${demanda.descricao}`,
        zIndexOffset: isSelected ? 1000 : 100,
      });

      marker.bindPopup(criarHtmlPopup(demanda), {
        closeButton: true,
        autoClose: true,
        className: 'fc-leaflet-custom-popup',
      });

      // Clique no marcador seleciona a demanda imediatamente
      marker.on('click', () => {
        onSelecionarDemanda(demanda);
      });

      // Vincula o botão dentro do popup para selecionar a demanda
      marker.on('popupopen', () => {
        const btn = document.getElementById(`btn-popup-${demanda.id}`);
        if (btn) {
          btn.onclick = (e) => {
            e.preventDefault();
            onSelecionarDemanda(demanda);
          };
        }
      });

      marker.addTo(layer);
      markerByDemandIdRef.current.set(demanda.id, marker);
    });

    // Enquadra os pontos no mapa com espaçamento
    if (demandasComCoordenadas.length === 1) {
      map.setView(bounds.getCenter(), 15, { animate: true });
    } else if (demandasComCoordenadas.length > 1) {
      map.fitBounds(bounds, { padding: [40, 40], maxZoom: 16, animate: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [demandasComCoordenadas]);

  // Atualiza visualmente o marcador selecionado sem recriar o mapa inteiro
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    markerByDemandIdRef.current.forEach((marker, id) => {
      const demanda = demandasComCoordenadas.find((d) => d.id === id);
      if (!demanda) return;

      const isSelected = selecionada?.id === id;
      marker.setIcon(criarIconeMarcador(demanda.status, isSelected));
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
    <div className={`relative w-full rounded-xl overflow-hidden border border-slate-200 shadow-sm bg-slate-50 ${className}`}>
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
        <div className="absolute inset-0 bg-white/90 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-center z-10">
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
        <div className="absolute bottom-6 left-3 bg-white/95 backdrop-blur-xs border border-slate-200/90 rounded-lg p-2.5 shadow-md text-[10px] text-slate-700 flex flex-col gap-1.5 z-500 pointer-events-auto">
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
