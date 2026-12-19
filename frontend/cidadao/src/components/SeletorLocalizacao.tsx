import React, { useState, useEffect, useRef, useCallback } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  CONFIG_MAPA_CIDADAO,
  isCoordenadaValida,
  gerarHtmlMarcadorCidadao,
} from '../utils/mapaCidadaoConfig.js';
import {
  geocodificacaoService,
  normalizarConsulta,
  type SugestaoEndereco,
} from '../services/geocodificacaoService.js';
import { toastService } from '../services/toast.js';
import { possuiLocalizacaoPendente } from '../utils/validacaoEnvio.js';

function criarIconeMarcador(arrastando: boolean = false): L.DivIcon {
  const { html, tamanho } = gerarHtmlMarcadorCidadao(arrastando);
  return L.divIcon({
    className: 'fc-cidadao-marker',
    html,
    iconSize: [tamanho, tamanho],
    iconAnchor: [tamanho / 2, tamanho],
    popupAnchor: [0, -tamanho],
  });
}

export interface LocalizacaoConfirmada {
  endereco: string | null;
  latitude: number | null;
  longitude: number | null;
  accuracy: number | null;
  origem_endereco: 'manual' | 'geocodificacao' | null;
  bairro?: string | null; // preso ao ponto do mapa; sem ponto, sem bairro
}

export interface SeletorLocalizacaoProps {
  valorInicial?: LocalizacaoConfirmada | null;
  onConfirmar: (localizacao: LocalizacaoConfirmada) => void;
  onRemover: () => void;
  onPendenciaChange?: (pendente: boolean) => void;
  alertaPendencia?: string | null;
  desabilitado?: boolean;
}

export const SeletorLocalizacao: React.FC<SeletorLocalizacaoProps> = ({
  valorInicial = null,
  onConfirmar,
  onRemover,
  onPendenciaChange,
  alertaPendencia = null,
  desabilitado = false,
}) => {
  // Estado consolidado confirmado
  const [confirmado, setConfirmado] = useState<LocalizacaoConfirmada | null>(
    valorInicial?.endereco || valorInicial?.latitude ? valorInicial : null
  );

  // Modo de visualização: 'resumo' (quando há confirmação e o mapa está fechado) ou 'edicao'
  const [modoEdicao, setModoEdicao] = useState<boolean>(!confirmado);

  // Estados do formulário em edição
  const [buscaTexto, setBuscaTexto] = useState<string>(confirmado?.endereco || '');
  const [sugestoes, setSugestoes] = useState<SugestaoEndereco[]>([]);
  const [carregandoSugestoes, setCarregandoSugestoes] = useState(false);
  const [mostrarDropdown, setMostrarDropdown] = useState(false);

  // Coordenadas ativas no mapa
  const [pontoAtivo, setPontoAtivo] = useState<{ lat: number; lon: number } | null>(
    confirmado?.latitude && confirmado?.longitude
      ? { lat: confirmado.latitude, lon: confirmado.longitude }
      : null
  );
  const [accuracyAtiva, setAccuracyAtiva] = useState<number | null>(confirmado?.accuracy ?? null);
  const [origemAtiva, setOrigemAtiva] = useState<'manual' | 'geocodificacao' | null>(
    confirmado?.origem_endereco ?? null
  );
  const [bairroAtivo, setBairroAtivo] = useState<string | null>(confirmado?.bairro ?? null);

  // Estados de GPS e Geocodificação reversa
  const [statusGps, setStatusGps] = useState<'ocioso' | 'obtendo' | 'sucesso' | 'erro' | 'negado'>('ocioso');
  const [mensagemGps, setMensagemGps] = useState<string | null>(null);
  const [geocodificandoReverso, setGeocodificandoReverso] = useState(false);

  // Referências para mapa Leaflet
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const circleRef = useRef<L.Circle | null>(null);

  // Contador de versão para controle de concorrência e invalidação de respostas assíncronas obsoletas
  const versaoReversoRef = useRef<number>(0);

  // Controles de concorrência e debounce de busca
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortBuscaRef = useRef<AbortController | null>(null);
  const dropdownContainerRef = useRef<HTMLDivElement | null>(null);

  // Destrói com segurança a instância do mapa Leaflet e suas referências
  const destruirMapa = useCallback(() => {
    if (mapInstanceRef.current) {
      mapInstanceRef.current.remove();
      mapInstanceRef.current = null;
      markerRef.current = null;
      circleRef.current = null;
    }
  }, []);

  // Fecha o dropdown caso o usuário clique fora
  useEffect(() => {
    const handleClickFora = (e: MouseEvent) => {
      if (
        dropdownContainerRef.current &&
        !dropdownContainerRef.current.contains(e.target as Node)
      ) {
        setMostrarDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickFora);
    return () => document.removeEventListener('mousedown', handleClickFora);
  }, []);

  // Inicializa e gerencia a instância do Leaflet
  const inicializarMapa = useCallback((lat: number, lon: number) => {
    if (!mapContainerRef.current) return;

    if (!mapInstanceRef.current) {
      const map = L.map(mapContainerRef.current, {
        center: [lat, lon],
        zoom: CONFIG_MAPA_CIDADAO.zoomComPonto,
        zoomControl: true,
        attributionControl: true,
      });

      const tileLayer = L.tileLayer(CONFIG_MAPA_CIDADAO.tileUrl, {
        attribution: CONFIG_MAPA_CIDADAO.atribuicao,
        subdomains: CONFIG_MAPA_CIDADAO.subdominios,
        maxZoom: CONFIG_MAPA_CIDADAO.maxZoom,
        minZoom: CONFIG_MAPA_CIDADAO.minZoom,
      });

      tileLayer.addTo(map);

      // Permite clicar em qualquer lugar do mapa para reposicionar o marcador
      map.on('click', async (e: L.LeafletMouseEvent) => {
        if (desabilitado) return;
        const novaLat = e.latlng.lat;
        const novaLon = e.latlng.lng;
        reposicionarMarcador(novaLat, novaLon, true);
      });

      mapInstanceRef.current = map;
    } else {
      mapInstanceRef.current.setView([lat, lon], CONFIG_MAPA_CIDADAO.zoomComPonto, { animate: true });
    }

    // Atualiza ou cria o marcador arrastável
    if (!markerRef.current) {
      const marker = L.marker([lat, lon], {
        icon: criarIconeMarcador(false),
        draggable: !desabilitado,
        zIndexOffset: 1000,
      });

      marker.on('dragstart', () => {
        marker.setIcon(criarIconeMarcador(true));
      });

      marker.on('dragend', async () => {
        marker.setIcon(criarIconeMarcador(false));
        const pos = marker.getLatLng();
        reposicionarMarcador(pos.lat, pos.lng, true);
      });

      marker.addTo(mapInstanceRef.current);
      markerRef.current = marker;
    } else {
      markerRef.current.setLatLng([lat, lon]);
    }

    // Invalida tamanho para layout fluido
    setTimeout(() => {
      mapInstanceRef.current?.invalidateSize();
    }, 150);
  }, [desabilitado]);

  // Atualiza ou cria o círculo de precisão aproximada (accuracy)
  const atualizarCirculoPrecisao = useCallback((lat: number, lon: number, acc: number | null) => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (circleRef.current) {
      circleRef.current.remove();
      circleRef.current = null;
    }

    if (acc && acc > 0 && acc <= 500) {
      const circle = L.circle([lat, lon], {
        radius: acc,
        color: '#288C4E',
        fillColor: '#288C4E',
        fillOpacity: 0.12,
        weight: 1.5,
        dashArray: '3, 6',
      }).addTo(map);
      circleRef.current = circle;
    }
  }, []);

  // Reposiciona o marcador e aciona geocodificação reversa caso solicitado
  const reposicionarMarcador = async (lat: number, lon: number, buscarEnderecoReverso: boolean = false) => {
    if (!isCoordenadaValida(lat, lon)) return;

    setPontoAtivo({ lat, lon });
    setBairroAtivo(null); // o bairro do ponto antigo não vale para o novo
    if (markerRef.current) {
      markerRef.current.setLatLng([lat, lon]);
    }

    if (buscarEnderecoReverso) {
      versaoReversoRef.current += 1;
      const versaoAtual = versaoReversoRef.current;

      // Invalida imediatamente o endereço anterior para que não fique vinculado ao novo ponto
      setBuscaTexto('');
      setOrigemAtiva(null);
      setGeocodificandoReverso(true);

      try {
        const enderecoEncontrado = await geocodificacaoService.obterEnderecoPorCoordenadas(lat, lon);

        // Se uma nova operação foi iniciada ou o usuário começou a digitar manualmente, descarta
        if (versaoReversoRef.current !== versaoAtual) {
          return;
        }

        if (enderecoEncontrado) {
          setBuscaTexto(enderecoEncontrado.endereco);
          setBairroAtivo(enderecoEncontrado.bairro);
          setOrigemAtiva('geocodificacao');
          toastService.info('Endereço atualizado a partir do novo ponto no mapa.');
        } else {
          // Se a geocodificação falhar, mantém o endereço vazio e aguarda digitação manual
          setBuscaTexto('');
          setOrigemAtiva(null);
          toastService.info('Ponto marcado no mapa. Você pode digitar o endereço se desejar.');
        }
      } finally {
        if (versaoReversoRef.current === versaoAtual) {
          setGeocodificandoReverso(false);
        }
      }
    }
  };

  // Efeito para sincronizar a inicialização do mapa quando pontoAtivo existe e estamos em modo edição
  useEffect(() => {
    if (modoEdicao && pontoAtivo) {
      inicializarMapa(pontoAtivo.lat, pontoAtivo.lon);
      atualizarCirculoPrecisao(pontoAtivo.lat, pontoAtivo.lon, accuracyAtiva);
    }
  }, [modoEdicao, pontoAtivo, accuracyAtiva, inicializarMapa, atualizarCirculoPrecisao]);

  // Informa ao formulário pai quando há localização preenchida aguardando confirmação explícita
  const localizacaoPendente = possuiLocalizacaoPendente({
    modoEdicao,
    buscaTexto,
    pontoAtivo,
  });

  useEffect(() => {
    onPendenciaChange?.(localizacaoPendente);
  }, [localizacaoPendente, onPendenciaChange]);

  // Limpeza de recursos Leaflet e concorrência ao desmontar
  useEffect(() => {
    return () => {
      versaoReversoRef.current += 1;
      if (abortBuscaRef.current) {
        abortBuscaRef.current.abort();
      }
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
      destruirMapa();
    };
  }, [destruirMapa]);

  // Monitora a digitação com debounce de 500ms para o Autocomplete
  const handleBuscaChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    // Invalida imediatamente qualquer resposta de geocodificação reversa pendente em voo
    versaoReversoRef.current += 1;

    const valor = e.target.value;
    setBuscaTexto(valor);
    setOrigemAtiva(valor.trim().length > 0 ? 'manual' : null);

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    if (abortBuscaRef.current) {
      abortBuscaRef.current.abort();
    }

    if (valor.trim().length < 3) {
      setSugestoes([]);
      setMostrarDropdown(false);
      setCarregandoSugestoes(false);
      return;
    }

    setCarregandoSugestoes(true);
    setMostrarDropdown(true);

    debounceTimerRef.current = setTimeout(async () => {
      abortBuscaRef.current = new AbortController();
      try {
        const resultados = await geocodificacaoService.buscarSugestoesEndereco(
          valor,
          4000,
          abortBuscaRef.current.signal
        );
        setSugestoes(resultados);
        setMostrarDropdown(resultados.length > 0);
      } finally {
        setCarregandoSugestoes(false);
      }
    }, 500);
  };

  // Ao selecionar uma sugestão de endereço
  const handleSelecionarSugestao = (sugestao: SugestaoEndereco) => {
    // Invalida qualquer resposta pendente
    versaoReversoRef.current += 1;

    // Devolve o "casa 19" que a pessoa digitou e que ficou fora da busca.
    const { complemento } = normalizarConsulta(buscaTexto);
    const jaTemNumero = /, nº \S+/.test(sugestao.textoPrincipal); // o Photon já trouxe o número
    setBuscaTexto(complemento && !jaTemNumero ? `${sugestao.textoCompleto}, ${complemento}` : sugestao.textoCompleto);
    setOrigemAtiva('geocodificacao');
    setMostrarDropdown(false);
    setSugestoes([]);
    setAccuracyAtiva(null); // Sugestões de endereço não possuem precisão em metros

    setPontoAtivo({ lat: sugestao.latitude, lon: sugestao.longitude });
    setBairroAtivo(sugestao.bairro || null);
    inicializarMapa(sugestao.latitude, sugestao.longitude);
    toastService.success('Localização selecionada! Você pode ajustar o marcador no mapa se desejar.');
  };

  // Ação explícita: Usar minha localização atual (GPS)
  const handleSolicitarGps = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setStatusGps('erro');
      setMensagemGps('Geolocalização não é suportada pelo seu dispositivo ou navegador.');
      toastService.warning('Geolocalização não suportada neste dispositivo.');
      return;
    }

    setStatusGps('obtendo');
    setMensagemGps(null);

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lon = pos.coords.longitude;
        const acc = typeof pos.coords.accuracy === 'number' ? pos.coords.accuracy : null;

        if (!isCoordenadaValida(lat, lon)) {
          setStatusGps('erro');
          setMensagemGps('Coordenadas recebidas do GPS são inválidas.');
          return;
        }

        setPontoAtivo({ lat, lon });
        setAccuracyAtiva(acc);
        setStatusGps('sucesso');
        setMensagemGps(
          acc !== null
            ? `Sinal GPS obtido com precisão estimada de ±${Math.round(acc)}m.`
            : 'Localização obtida com sucesso.'
        );
        toastService.success('Coordenadas GPS obtidas com sucesso!');

        inicializarMapa(lat, lon);
        atualizarCirculoPrecisao(lat, lon, acc);

        // A geocodificação reversa roda sempre, para obter o bairro do ponto. O texto só é
        // preenchido se ainda estava vazio ou já era derivado de geocodificação (não apaga o que a pessoa digitou).
        const sugerirTexto = !buscaTexto.trim() || origemAtiva === 'geocodificacao';
        versaoReversoRef.current += 1;
        const versaoAtual = versaoReversoRef.current;

        setBairroAtivo(null);
        if (sugerirTexto) {
          setBuscaTexto('');
          setOrigemAtiva(null);
          setGeocodificandoReverso(true);
        }

        try {
          const enderecoSugerido = await geocodificacaoService.obterEnderecoPorCoordenadas(lat, lon);
          if (versaoReversoRef.current !== versaoAtual) {
            return;
          }
          setBairroAtivo(enderecoSugerido?.bairro ?? null);
          if (sugerirTexto) {
            if (enderecoSugerido) {
              setBuscaTexto(enderecoSugerido.endereco);
              setOrigemAtiva('geocodificacao');
              toastService.info('Endereço sugerido a partir das coordenadas. Você pode editá-lo.');
            } else {
              setBuscaTexto('');
              setOrigemAtiva(null);
            }
          }
        } finally {
          if (sugerirTexto && versaoReversoRef.current === versaoAtual) {
            setGeocodificandoReverso(false);
          }
        }
      },
      (err) => {
        if (err.code === 1) {
          setStatusGps('negado');
          setMensagemGps('Permissão de GPS negada. Você pode pesquisar o endereço manualmente.');
          toastService.warning('Permissão de GPS negada. Digite o endereço para localizar.');
        } else {
          setStatusGps('erro');
          setMensagemGps('Sinal de GPS indisponível no momento. Você pode pesquisar o endereço.');
          toastService.warning('Não foi possível obter o sinal GPS no momento.');
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  // Confirmação explícita da localização
  const handleConfirmar = () => {
    const textoLimpo = buscaTexto.trim().length > 0 ? buscaTexto.trim() : null;
    const lat = pontoAtivo?.lat ?? null;
    const lon = pontoAtivo?.lon ?? null;
    const acc = accuracyAtiva ?? null;

    // Se não há texto e nem coordenadas, considera nulo
    if (!textoLimpo && lat === null) {
      handleRemover();
      return;
    }

    const novaLocalizacao: LocalizacaoConfirmada = {
      endereco: textoLimpo,
      latitude: lat,
      longitude: lon,
      accuracy: acc,
      // Se não há coordenadas, a origem é estritamente manual; se há coordenadas, respeita a origem ativa
      origem_endereco: textoLimpo
        ? lat !== null
          ? (origemAtiva ?? 'geocodificacao')
          : 'manual'
        : null,
      bairro: lat !== null ? bairroAtivo : null,
    };

    // Destrói a instância Leaflet antes de desmontar o container do mapa
    destruirMapa();

    setConfirmado(novaLocalizacao);
    setModoEdicao(false);
    onConfirmar(novaLocalizacao);
    toastService.success('Localização confirmada para esta demanda!');
  };

  // Cancelar edição: restaura a última localização confirmada se houver
  const handleCancelarEdicao = () => {
    versaoReversoRef.current += 1;
    destruirMapa();

    if (confirmado) {
      setBuscaTexto(confirmado.endereco || '');
      setPontoAtivo(
        confirmado.latitude && confirmado.longitude
          ? { lat: confirmado.latitude, lon: confirmado.longitude }
          : null
      );
      setAccuracyAtiva(confirmado.accuracy ?? null);
      setOrigemAtiva(confirmado.origem_endereco ?? null);
      setBairroAtivo(confirmado.bairro ?? null);
      setModoEdicao(false);
    } else {
      // Se não havia nada confirmado, limpa tudo
      handleRemover();
    }
  };

  // Remove a localização
  const handleRemover = () => {
    versaoReversoRef.current += 1;
    destruirMapa();

    setConfirmado(null);
    setBuscaTexto('');
    setPontoAtivo(null);
    setAccuracyAtiva(null);
    setOrigemAtiva(null);
    setBairroAtivo(null);
    setStatusGps('ocioso');
    setMensagemGps(null);
    setSugestoes([]);
    setMostrarDropdown(false);
    setModoEdicao(true);

    onRemover();
  };

  // ---------------------------------------------------------------------------
  // RENDERIZAÇÃO: MODO RESUMO COMPACTO (CONFIRMADO)
  // ---------------------------------------------------------------------------
  if (!modoEdicao && confirmado) {
    return (
      <div className="w-full bg-[#F4F9F5] border border-emerald-200 rounded-xl p-3.5 flex flex-col gap-2 transition-all shadow-xs">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0 flex-1">
            <div className="w-8 h-8 rounded-lg bg-emerald-100 text-[#288C4E] flex items-center justify-center flex-shrink-0 mt-0.5">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z" />
              </svg>
            </div>
            <div className="flex flex-col min-w-0 flex-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[11px] font-bold text-[#288C4E] uppercase tracking-wider">
                  Localização confirmada
                </span>
                {confirmado.accuracy !== null && (
                  <span className="text-[10px] bg-emerald-100 text-emerald-800 px-1.5 py-0.2 rounded font-medium">
                    ±{Math.round(confirmado.accuracy)}m
                  </span>
                )}
                {confirmado.origem_endereco === 'manual' && (
                  <span className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.2 rounded font-medium">
                    {confirmado.latitude !== null ? 'Texto manual' : 'Endereço manual'}
                  </span>
                )}
              </div>

              <p className="text-[13px] font-bold text-[#0B2341] mt-0.5 break-words">
                {confirmado.endereco || 'Ponto geográfico sem endereço textual'}
              </p>

              {confirmado.latitude !== null && confirmado.longitude !== null && (
                <span className="text-[11px] text-slate-500 font-mono mt-0.5">
                  GPS: {confirmado.latitude.toFixed(5)}, {confirmado.longitude.toFixed(5)}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1 flex-shrink-0">
            <button
              type="button"
              onClick={() => {
                if (confirmado) {
                  setBuscaTexto(confirmado.endereco || '');
                  setPontoAtivo(
                    confirmado.latitude && confirmado.longitude
                      ? { lat: confirmado.latitude, lon: confirmado.longitude }
                      : null
                  );
                  setAccuracyAtiva(confirmado.accuracy ?? null);
                  setOrigemAtiva(confirmado.origem_endereco ?? null);
                  setBairroAtivo(confirmado.bairro ?? null);
                }
                setModoEdicao(true);
              }}
              disabled={desabilitado}
              className="text-xs font-bold text-[#288C4E] hover:text-[#1e6b3b] p-1.5 rounded-lg hover:bg-emerald-50 transition-colors cursor-pointer"
              title="Ajustar localização"
            >
              Alterar
            </button>
            <button
              type="button"
              onClick={handleRemover}
              disabled={desabilitado}
              className="text-slate-400 hover:text-red-500 p-1.5 rounded-lg hover:bg-red-50 transition-colors cursor-pointer"
              title="Remover localização"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // RENDERIZAÇÃO: MODO EDIÇÃO E BUSCA (UNIFICADO)
  // ---------------------------------------------------------------------------
  return (
    <div id="seletor-localizacao-container" className="flex flex-col gap-2.5 w-full">
      <div className="flex items-center justify-between">
        <label htmlFor="seletor-endereco-busca" className="text-[13px] font-bold text-[#0B2341]">
          Onde aconteceu?
        </label>
        <span className="text-[11px] font-medium text-gray-400">Opcional</span>
      </div>

      {alertaPendencia && localizacaoPendente && (
        <div
          id="alerta-confirmacao-localizacao"
          role="alert"
          className="bg-amber-50 border border-amber-300 rounded-xl p-3 flex items-start gap-2.5 text-amber-900"
        >
          <svg
            className="w-4 h-4 text-amber-700 flex-shrink-0 mt-0.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z"
            />
          </svg>
          <p className="text-[12px] font-medium leading-snug">{alertaPendencia}</p>
        </div>
      )}

      {/* Campo de pesquisa com autocomplete */}
      <div className="relative w-full" ref={dropdownContainerRef}>
        <div className="relative flex items-center">
          <input
            id="seletor-endereco-busca"
            type="text"
            value={buscaTexto}
            onChange={handleBuscaChange}
            onFocus={() => {
              if (sugestoes.length > 0) setMostrarDropdown(true);
            }}
            placeholder="Digite o endereço, rua ou ponto de referência..."
            disabled={desabilitado}
            autoComplete="off"
            aria-invalid={Boolean(alertaPendencia && localizacaoPendente)}
            aria-describedby={alertaPendencia && localizacaoPendente ? 'alerta-confirmacao-localizacao' : undefined}
            className="w-full h-[48px] border border-gray-200 rounded-xl pl-10 pr-9 text-[14px] text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#288C4E] focus:ring-offset-1 focus:border-[#288C4E] transition-colors"
          />
          <svg className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>

          {carregandoSugestoes ? (
            <div className="absolute right-3">
              <svg className="w-4 h-4 text-[#288C4E] animate-spin" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path>
              </svg>
            </div>
          ) : buscaTexto.length > 0 ? (
            <button
              type="button"
              onClick={() => {
                setBuscaTexto('');
                setSugestoes([]);
                setMostrarDropdown(false);
              }}
              className="absolute right-2.5 p-1 text-slate-400 hover:text-slate-600 rounded-full"
              title="Limpar pesquisa"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          ) : null}
        </div>

        {/* Dropdown de sugestões do Autocomplete */}
        {mostrarDropdown && sugestoes.length > 0 && (
          <ul
            role="listbox"
            className="absolute left-0 right-0 top-[52px] z-50 bg-white border border-slate-200 rounded-xl shadow-lg max-h-60 overflow-y-auto divide-y divide-slate-100 text-left"
          >
            {sugestoes.map((sugestao) => (
              <li
                key={sugestao.id}
                role="option"
                aria-selected="false"
                onClick={() => handleSelecionarSugestao(sugestao)}
                className="p-3 hover:bg-emerald-50 cursor-pointer transition-colors flex items-start gap-2.5"
              >
                <svg className="w-4 h-4 text-[#288C4E] flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z" />
                </svg>
                <div className="flex flex-col min-w-0">
                  <span className="text-[13px] font-bold text-slate-800 leading-snug truncate">
                    {sugestao.textoPrincipal}
                  </span>
                  {sugestao.textoSecundario && (
                    <span className="text-[11px] text-slate-500 leading-tight truncate">
                      {sugestao.textoSecundario}
                    </span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Botão de captura explícita do GPS */}
      <div className="flex flex-col gap-1.5">
        <button
          type="button"
          onClick={handleSolicitarGps}
          disabled={desabilitado || statusGps === 'obtendo'}
          className="w-full h-[42px] border border-emerald-300 bg-emerald-50/60 hover:bg-emerald-50 active:bg-emerald-100 rounded-xl flex items-center justify-center gap-2 text-[#0B2341] transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-[#288C4E]"
        >
          {statusGps === 'obtendo' ? (
            <>
              <svg className="w-4 h-4 text-[#288C4E] animate-spin" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path>
              </svg>
              <span className="text-[12px] font-bold">Obtendo sinal GPS...</span>
            </>
          ) : (
            <>
              <svg className="w-4 h-4 text-[#288C4E]" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z" />
              </svg>
              <span className="text-[12px] font-bold">Usar minha localização atual</span>
            </>
          )}
        </button>

        {statusGps === 'negado' && (
          <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 p-2 rounded-lg">
            Permissão de GPS negada pelo navegador. Você pode digitar e buscar o endereço acima.
          </p>
        )}

        {statusGps === 'erro' && mensagemGps && (
          <p className="text-[11px] text-slate-600 bg-slate-50 border border-slate-200 p-2 rounded-lg">
            {mensagemGps}
          </p>
        )}
      </div>

      {/* ÁREA DO MAPA INTERATIVO (REVELADO QUANDO HÁ PONTO ATIVO) */}
      {pontoAtivo && (
        <div className="flex flex-col gap-2 mt-1 p-3 bg-slate-50 border border-slate-200 rounded-xl animate-fadeIn">
          <div className="flex items-center justify-between text-[11px] text-slate-600 font-semibold px-0.5">
            <span className="flex items-center gap-1 text-[#288C4E]">
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15.042 21.672L13.684 16.6m0 0l-2.51 2.225.569-9.47 5.227 7.917-3.286-.672zM12 2.25V4.5m5.834.166l-1.591 1.591M20.25 10.5H18M7.757 14.743l-1.59 1.59M6 10.5H3.75m4.007-4.243l-1.59-1.59" />
              </svg>
              Arraste o pino ou toque no mapa para ajustar
            </span>
            {geocodificandoReverso && (
              <span className="text-slate-500 animate-pulse text-[10px]">Atualizando endereço...</span>
            )}
          </div>

          {/* Container do Mapa Leaflet */}
          <div
            ref={mapContainerRef}
            style={{ height: '240px', width: '100%' }}
            className="rounded-lg overflow-hidden border border-slate-200 shadow-inner z-0"
            tabIndex={0}
            aria-label="Mapa interativo para seleção de local"
          />

          {/* Card de Confirmação */}
          <div
            className={`bg-white rounded-lg p-2.5 flex flex-col gap-2 shadow-xs mt-1 border transition-colors ${
              alertaPendencia && localizacaoPendente
                ? 'border-amber-400 ring-2 ring-amber-200'
                : 'border-emerald-200'
            }`}
          >
            <div className="flex flex-col">
              <span className="text-[11px] font-bold text-slate-700">O local marcado no mapa está correto?</span>
              <span className="text-[12px] font-semibold text-[#0B2341] truncate mt-0.5">
                {buscaTexto || 'Localização selecionada no mapa'}
              </span>
              {pontoAtivo && (
                <span className="text-[10px] text-slate-500 font-mono">
                  {pontoAtivo.lat.toFixed(5)}, {pontoAtivo.lon.toFixed(5)}
                  {accuracyAtiva ? ` (±${Math.round(accuracyAtiva)}m)` : ''}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 mt-1">
              <button
                id="btn-confirmar-localizacao"
                type="button"
                onClick={handleConfirmar}
                disabled={geocodificandoReverso}
                aria-describedby={alertaPendencia && localizacaoPendente ? 'alerta-confirmacao-localizacao' : undefined}
                className="flex-1 h-[36px] bg-[#288C4E] hover:bg-[#1e6b3b] text-white text-[12px] font-bold rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-1.5 shadow-2xs disabled:opacity-50 disabled:cursor-wait focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#288C4E] focus-visible:ring-offset-2"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                </svg>
                Confirmar localização
              </button>

              <button
                type="button"
                onClick={handleCancelarEdicao}
                className="h-[36px] px-3 border border-slate-300 hover:bg-slate-50 text-slate-700 text-[12px] font-bold rounded-lg transition-colors cursor-pointer"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Card de Confirmação de Endereço Textual Manual (quando não há coordenadas no mapa) */}
      {!pontoAtivo && buscaTexto.trim().length > 0 && (
        <div
          className={`bg-white rounded-xl p-3 flex flex-col gap-2 shadow-2xs mt-1 animate-fadeIn border transition-colors ${
            alertaPendencia && localizacaoPendente
              ? 'border-amber-400 ring-2 ring-amber-200'
              : 'border-slate-200'
          }`}
        >
          <div className="flex flex-col">
            <span className="text-[11px] font-bold text-slate-700">Confirmar endereço informado:</span>
            <span className="text-[13px] font-semibold text-[#0B2341] break-words mt-0.5">
              {buscaTexto.trim()}
            </span>
            <span className="text-[11px] text-slate-500 mt-0.5">
              Endereço textual manual (sem coordenadas no mapa).
            </span>
          </div>

          <div className="flex items-center gap-2 mt-1">
            <button
              id="btn-confirmar-localizacao"
              type="button"
              onClick={handleConfirmar}
              disabled={geocodificandoReverso}
              aria-describedby={alertaPendencia && localizacaoPendente ? 'alerta-confirmacao-localizacao' : undefined}
              className="flex-1 h-[36px] bg-[#288C4E] hover:bg-[#1e6b3b] text-white text-[12px] font-bold rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-1.5 shadow-2xs disabled:opacity-50 disabled:cursor-wait focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#288C4E] focus-visible:ring-offset-2"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
              </svg>
              Confirmar endereço
            </button>

            <button
              type="button"
              onClick={handleCancelarEdicao}
              className="h-[36px] px-3 border border-slate-300 hover:bg-slate-50 text-slate-700 text-[12px] font-bold rounded-lg transition-colors cursor-pointer"
            >
              Cancelar
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
