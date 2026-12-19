import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Layout } from '../Layout';
import { apiFetch } from '../services/sessao';
import { toastService } from '../services/toast';
import { descreverPerfil, usePerfil } from '../RotaProtegida';
import { DemandaStatus, STATUS_LABEL } from '../../../../shared/contracts/demandaStatus';
import {
  StatusProcessamentoClassificacao,
  StatusRevisaoClassificacao,
  type SugestaoClassificacao
} from '../../../../shared/contracts/classificacaoSetor';
import { SETORES_MUNICIPAIS } from '../../../../shared/contracts/setores';
import { CardSugestaoClassificador } from '../components/CardSugestaoClassificador';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { MapaDemandasGestor } from '../components/demandas/MapaDemandasGestor';
import {
  criarConfirmacaoDemanda,
  criarTravaExecucao,
  type AcaoConfirmacaoDemanda,
  type ConfiguracaoConfirmacao,
} from '../utils/confirmacoes';
import { calcularMetricasLocalizacao } from '../utils/geometriaDemandas';
import { bairrosDoDashboard } from '../utils/indicadores';

// Formato devolvido por GET /api/admin/demandas (sem CPF).
interface Demanda {
  id: string;
  protocolo: string;
  descricao: string;
  endereco: string | null;
  origem_endereco?: 'manual' | 'geocodificacao' | null;
  bairro?: string | null;
  fotoUrl: string | null;
  latitude: number | null;
  longitude: number | null;
  accuracy?: number | null;
  setor: string | null;
  status: DemandaStatus;
  data_criacao: string;
  data_atualizacao: string | null;

  // Classificação Inteligente de Setores (IA)
  status_classificacao?: StatusProcessamentoClassificacao;
  sugestaoClassificacao?: SugestaoClassificacao;
}

// Histórico: formato antigo (acao/autor) e novo (titulo/autor_nome).
interface ItemHistorico {
  id: string;
  data: string;
  acao?: string;
  titulo?: string;
  autor?: string;
  autor_nome?: string;
}

const ERRO_CARREGAR = 'Não foi possível carregar as demandas.';

const formatarData = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—';

// Só exibe imagens com endereço http(s): impede esquemas como javascript: vindos do banco.
const fotoSegura = (url: string | null) => (url && /^https?:\/\//.test(url) ? url : null);

export const Demandas_gestor: React.FC = () => {
  const navigate = useNavigate();
  const perfil = usePerfil();

  const [busca, setBusca] = useState('');
  const [statusFiltro, setStatusFiltro] = useState('');
  const [setorFiltro, setSetorFiltro] = useState('');
  const [bairroFiltro, setBairroFiltro] = useState('');
  const [bairrosDisponiveis, setBairrosDisponiveis] = useState<string[]>([]);
  const [dataInicio, setDataInicio] = useState('');
  const [dataFim, setDataFim] = useState('');
  const [ordenacao, setOrdenacao] = useState<'mais_recentes' | 'mais_antigos'>('mais_recentes');
  const [mostrarPainelFiltros, setMostrarPainelFiltros] = useState(false);
  const [modoVisualizacao, setModoVisualizacao] = useState<'lista' | 'mapa'>('lista');

  const [demandas, setDemandas] = useState<Demanda[]>([]);
  const [proximo, setProximo] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [selecionada, setSelecionada] = useState<Demanda | null>(null);
  // Guarda de qual demanda é o histórico: troca de seleção não mostra o histórico da anterior. itens null = falhou.
  const [historico, setHistorico] = useState<{ id: string; itens: ItemHistorico[] | null } | null>(null);
  // Demanda aberta pela Home (?id=...): selecionada assim que a busca dela responder.
  const [searchParams, setSearchParams] = useSearchParams();
  const abrirId = useRef(searchParams.get('id'));
  const [visaoMobile, setVisaoMobile] = useState<'lista' | 'detalhe'>(() =>
    searchParams.get('id') ? 'detalhe' : 'lista'
  );
  const painelDetalheRef = useRef<HTMLDivElement | null>(null);
  const botaoVoltarListaRef = useRef<HTMLButtonElement | null>(null);
  const botaoModoListaRef = useRef<HTMLButtonElement | null>(null);
  const botaoModoMapaRef = useRef<HTMLButtonElement | null>(null);
  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const rafFocoRef = useRef<number | null>(null);
  const [aviso, setAviso] = useState('');
  // Ações (P12)
  const [novoStatus, setNovoStatus] = useState('');
  const [setorDestino, setSetorDestino] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [erroAcao, setErroAcao] = useState<{ id: string; msg: string } | null>(null);
  const [recargaHistorico, setRecargaHistorico] = useState(0);
  const [confirmacaoPendente, setConfirmacaoPendente] = useState<{
    demandaId: string;
    dados: { status?: string; setor?: string };
    mensagemSucesso: string;
    config: ConfiguracaoConfirmacao;
  } | null>(null);
  const travaAtualizacaoRef = useRef(criarTravaExecucao());
  // Endereço de foto que falhou ao carregar (arquivo ausente no servidor).
  const [fotoQuebrada, setFotoQuebrada] = useState<string | null>(null);

  // Número da busca mais recente: resposta de busca antiga (filtro já trocado) é descartada.
  const ultimaBusca = useRef(0);

  const carregar = async (cursor: string | null = null) => {
    const minha = ++ultimaBusca.current;
    setCarregando(true);
    setErro('');
    if (!cursor) {
      setDemandas([]);
      if (!abrirId.current) setSelecionada(null);
      setProximo(null);
    }
    try {
      const q = new URLSearchParams({ limite: '20' });
      if (statusFiltro) q.set('status', statusFiltro);
      if (perfil.tipo === 'gestor' && setorFiltro) q.set('setor', setorFiltro);
      if (bairroFiltro) q.set('bairro', bairroFiltro);
      // Sem "Z": a data vale no horário local de quem usa; toISOString converte para UTC (formato do banco).
      if (dataInicio) q.set('dataInicio', new Date(`${dataInicio}T00:00:00`).toISOString());
      if (dataFim) q.set('dataFim', new Date(`${dataFim}T23:59:59.999`).toISOString());
      if (cursor) q.set('ultimoId', cursor);

      const r = await apiFetch(`/api/admin/demandas?${q}`);
      const corpo = await r.json().catch(() => null);
      if (minha !== ultimaBusca.current) return;
      if (!r.ok || !Array.isArray(corpo?.dados)) throw new Error(corpo?.erro ?? ERRO_CARREGAR);

      const novas: Demanda[] = corpo.dados;
      setDemandas((atuais) => (cursor ? [...atuais, ...novas] : novas));
      setProximo(corpo.proximoUltimoId ?? null);
      if (!cursor) setSelecionada((atual) => atual ?? novas[0] ?? null);
    } catch (e) {
      if (minha === ultimaBusca.current) setErro(e instanceof Error ? e.message : ERRO_CARREGAR);
    } finally {
      if (minha === ultimaBusca.current) setCarregando(false);
    }
  };

  useEffect(() => {
    // Buscar dados quando um filtro muda é o uso previsto de um efeito.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    carregar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFiltro, setorFiltro, bairroFiltro, dataInicio, dataFim]);

  // Opções do filtro de bairro: bairros com demanda (para a secretaria, só os do setor dela).
  useEffect(() => {
    apiFetch('/api/admin/dashboard')
      .then((r) => (r.ok ? r.json() : null))
      .then((c) => setBairrosDisponiveis(bairrosDoDashboard(c?.dados ?? null)))
      .catch(() => setBairrosDisponiveis([]));
  }, []);

  useEffect(() => {
    return () => {
      if (rafFocoRef.current !== null) {
        cancelAnimationFrame(rafFocoRef.current);
      }
    };
  }, []);

  const agendarAcaoFrame = (acao: () => void) => {
    if (rafFocoRef.current !== null) {
      cancelAnimationFrame(rafFocoRef.current);
    }
    rafFocoRef.current = requestAnimationFrame(() => {
      rafFocoRef.current = null;
      acao();
    });
  };

  const ehMobileOuTablet = () =>
    typeof window !== 'undefined' && !window.matchMedia('(min-width: 1024px)').matches;

  const abrirDetalheDemanda = (item: Demanda) => {
    setSelecionada(item);
    if (ehMobileOuTablet()) {
      setVisaoMobile('detalhe');
      agendarAcaoFrame(() => {
        painelDetalheRef.current?.scrollIntoView({ behavior: 'auto', block: 'start' });
        botaoVoltarListaRef.current?.focus();
      });
    }
  };

  const voltarParaLista = () => {
    const idAnterior = selecionada?.id;
    setVisaoMobile('lista');
    agendarAcaoFrame(() => {
      if (modoVisualizacao === 'lista') {
        const cardAnterior = idAnterior ? cardRefs.current[idAnterior] : null;
        if (cardAnterior && cardAnterior.isConnected && cardAnterior.offsetParent !== null) {
          cardAnterior.scrollIntoView({ behavior: 'auto', block: 'nearest' });
          cardAnterior.focus();
          return;
        }
        const fallbackLista = botaoModoListaRef.current;
        if (fallbackLista && !fallbackLista.disabled && fallbackLista.offsetParent !== null) {
          fallbackLista.scrollIntoView({ behavior: 'auto', block: 'nearest' });
          fallbackLista.focus();
        }
        return;
      }

      const fallbackMapa = botaoModoMapaRef.current;
      if (fallbackMapa && !fallbackMapa.disabled && fallbackMapa.offsetParent !== null) {
        fallbackMapa.scrollIntoView({ behavior: 'auto', block: 'nearest' });
        fallbackMapa.focus();
      }
    });
  };

  useEffect(() => {
    const id = abrirId.current;
    if (!id) return;
    apiFetch(`/api/admin/demandas/${encodeURIComponent(id)}`)
      .then(async (r) => {
        const c = await r.json().catch(() => null);
        if (r.ok && c?.dados) setSelecionada(c.dados);
        else {
          setAviso(r.status === 403 ? 'Você não tem acesso a esta demanda.' : 'Demanda não encontrada.');
          setVisaoMobile('lista');
        }
      })
      .catch(() => {
        setAviso('Não foi possível abrir a demanda.');
        setVisaoMobile('lista');
      })
      .finally(() => {
        abrirId.current = null;
        setSearchParams({}, { replace: true });
      });
  }, [setSearchParams]);

  const idSelecionado = selecionada?.id;
  useEffect(() => {
    if (!idSelecionado) return;
    let ativo = true;
    apiFetch(`/api/admin/demandas/${idSelecionado}/historico`)
      .then(async (r) => {
        const c = await r.json();
        if (!ativo) return;
        setHistorico({ id: idSelecionado, itens: r.ok && Array.isArray(c?.dados) ? c.dados : null });
      })
      .catch(() => {
        if (ativo) setHistorico({ id: idSelecionado, itens: null });
      });
    return () => { ativo = false; };
  }, [idSelecionado, recargaHistorico]);
  const historicoAtual = historico && historico.id === idSelecionado ? historico : null;

  const termo = busca.trim().toLowerCase();
  const demandasFiltradas = demandas
    .filter((d) => !termo || [d.protocolo, d.descricao, d.endereco ?? ''].some((t) => t.toLowerCase().includes(termo)))
    .sort((a, b) =>
      ordenacao === 'mais_recentes'
        ? b.data_criacao.localeCompare(a.data_criacao)
        : a.data_criacao.localeCompare(b.data_criacao)
    );

  const metricasLocalizacao = useMemo(
    () => calcularMetricasLocalizacao(demandasFiltradas),
    [demandasFiltradas]
  );

  const renderBadgeStatus = (status: DemandaStatus) => {
    switch (status) {
      case 'PENDENTE':
        return 'bg-[#fef3c7] text-amber-800 border-[#fde68a]';
      case 'EM_ANALISE':
      case 'EM_ANDAMENTO':
        return 'bg-[#e0f2fe] text-sky-800 border-[#93c5fd]';
      case 'CONCLUIDA':
        return 'bg-[#dcfce7] text-[#16a34a] border-[#86efac]';
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  const rotuloStatus = (status: DemandaStatus) => STATUS_LABEL[status] ?? status;
  const foto = fotoSegura(selecionada?.fotoUrl ?? null);

  const renderTextoSetorResponsavel = (demanda: Demanda) => {
    if (demanda.setor) {
      return <span className="font-bold text-slate-900">{demanda.setor}</span>;
    }
    if (demanda.status_classificacao === StatusProcessamentoClassificacao.PENDENTE) {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-400"></span>
          Aguardando triagem automática
        </span>
      );
    }
    if (demanda.status_classificacao === StatusProcessamentoClassificacao.PROCESSANDO) {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
          <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse"></span>
          Triagem automática em andamento
        </span>
      );
    }
    if (
      demanda.status_classificacao === StatusProcessamentoClassificacao.ABSTENCAO ||
      demanda.sugestaoClassificacao?.statusRevisao === StatusRevisaoClassificacao.ENCAMINHADA_TRIAGEM_MANUAL
    ) {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-800 bg-amber-100/80 px-2.5 py-0.5 rounded border border-amber-300">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-600"></span>
          Setor não definido — aguardando triagem manual
        </span>
      );
    }
    if (
      demanda.sugestaoClassificacao?.setorSugerido &&
      demanda.sugestaoClassificacao?.statusRevisao === StatusRevisaoClassificacao.AGUARDANDO_REVISAO
    ) {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800 bg-slate-100 px-2.5 py-0.5 rounded border border-slate-300">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
          Setor sugerido pela IA: {demanda.sugestaoClassificacao.setorSugerido} — aguardando confirmação
        </span>
      );
    }
    return <span className="font-medium text-slate-500 italic">Não definido</span>;
  };

  // Abre o diálogo de confirmação capturando snapshot imutável da demanda e dos dados do PATCH.
  const solicitarAtualizacao = (
    dados: { status?: string; setor?: string },
    acao: AcaoConfirmacaoDemanda,
    mensagemSucesso: string
  ) => {
    if (!selecionada || travaAtualizacaoRef.current.executando()) return;
    setConfirmacaoPendente({
      demandaId: selecionada.id,
      dados: { ...dados },
      mensagemSucesso,
      config: criarConfirmacaoDemanda(acao),
    });
  };

  // Grava no backend (PATCH) e recarrega a demanda e o histórico: a tela mostra o que ficou salvo.
  const confirmarAtualizacao = async () => {
    const pendente = confirmacaoPendente;
    if (!pendente) return;

    await travaAtualizacaoRef.current.executar(async () => {
      const { demandaId: id, dados, mensagemSucesso } = pendente;
      setSalvando(true);
      setErroAcao(null);
      try {
        const r = await apiFetch(`/api/admin/demandas/${id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(dados),
        });
        const corpo = await r.json().catch(() => null);
        if (!r.ok) throw new Error(corpo?.erro ?? 'Não foi possível atualizar a demanda.');
      } catch (e) {
        setErroAcao({ id, msg: e instanceof Error ? e.message : 'Não foi possível atualizar a demanda.' });
        setSalvando(false);
        setConfirmacaoPendente(null);
        return;
      }

      // Já está salvo: daqui em diante, uma falha é só da tela, não do salvamento.
      setNovoStatus('');
      setSetorDestino('');
      setRecargaHistorico((n) => n + 1);
      try {
        const rd = await apiFetch(`/api/admin/demandas/${id}`);
        const atual = await rd.json().catch(() => null);
        if (!rd.ok || !atual?.dados) throw new Error();
        setSelecionada((s) => (s?.id === id ? atual.dados : s));
        setDemandas((lista) => lista.map((d) => (d.id === id ? atual.dados : d)));
        toastService.success(mensagemSucesso);
      } catch {
        setErroAcao({ id, msg: 'Alteração salva, mas a tela não atualizou. Recarregue a página para ver os dados novos.' });
      } finally {
        setSalvando(false);
        setConfirmacaoPendente(null);
      }
    });
  };

  return (
    <Layout>
      <div className="space-y-5 font-sans">
        {/* CABEÇALHO */}
        <header className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4 bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-sm">
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 flex flex-wrap items-center gap-x-2 gap-y-0.5 break-words">
              {perfil.tipo === 'gestor' ? (
                <>Demandas de <span className="text-[#22c55e]">todos os setores</span></>
              ) : (
                <>Demandas do setor: <span className="text-[#22c55e]">{perfil.setor}</span></>
              )}
            </h1>
            <p className="text-xs font-medium text-slate-500">Gerencie as demandas da sua área</p>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-4 sm:gap-6 pt-3 border-t border-slate-100 sm:pt-0 sm:border-t-0 sm:shrink-0 min-w-0 max-w-full">
            <div className="relative cursor-pointer shrink-0" aria-hidden="true">
              <div className="p-2 bg-slate-100 rounded-full text-slate-600 hover:bg-slate-200 transition-colors">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                </svg>
              </div>
              <span className="absolute -top-1 -right-1 bg-green-500 text-white text-[10px] font-black rounded-full w-4 h-4 flex items-center justify-center border-2 border-white">
                3
              </span>
            </div>

            <button
              type="button"
              onClick={() => navigate('/perfil-gestor')}
              aria-label={`Acessar perfil de ${perfil.nome ?? perfil.email}, ${descreverPerfil(perfil)}`}
              className="flex items-center gap-3 sm:border-l sm:border-slate-200 sm:pl-6 py-1 px-1 rounded-lg min-w-0 max-w-full text-left cursor-pointer hover:opacity-80 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803d] focus-visible:ring-offset-2"
            >
              <span className="w-9 h-9 rounded-full bg-slate-200 flex items-center justify-center text-slate-600 font-bold shrink-0">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                </svg>
              </span>
              <span className="text-left min-w-0">
                <span className="block text-xs font-bold text-slate-900 truncate">{perfil.nome ?? perfil.email}</span>
                <span className="block text-[11px] font-medium text-slate-500 truncate">{descreverPerfil(perfil)}</span>
              </span>
              <svg className="w-4 h-4 text-slate-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
              </svg>
            </button>
          </div>
        </header>

        {/* ESTRUTURA PRINCIPAL */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">

          {/* COLUNA DA ESQUERDA (CARDS / MAPA) */}
          <div className={`lg:col-span-5 space-y-3 ${visaoMobile === 'detalhe' ? 'hidden lg:block' : 'block'}`}>

            {/* Alternador de Modo de Visualização */}
            <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200">
              <button
                ref={botaoModoListaRef}
                type="button"
                aria-pressed={modoVisualizacao === 'lista'}
                onClick={() => setModoVisualizacao('lista')}
                className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803d] focus-visible:ring-offset-1 ${
                  modoVisualizacao === 'lista'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 10h16M4 14h16M4 18h16" />
                </svg>
                <span>Lista</span>
                <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded-full bg-slate-200 text-slate-700">
                  {demandasFiltradas.length}
                </span>
              </button>

              <button
                ref={botaoModoMapaRef}
                type="button"
                aria-pressed={modoVisualizacao === 'mapa'}
                onClick={() => setModoVisualizacao('mapa')}
                className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803d] focus-visible:ring-offset-1 ${
                  modoVisualizacao === 'mapa'
                    ? 'bg-white text-[#059669] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
                </svg>
                <span>Mapa</span>
                <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                  {metricasLocalizacao.comLocalizacao}
                </span>
              </button>
            </div>

            {/* Pesquisa e Filtro */}
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <label htmlFor="demandas-busca" className="sr-only">
                  Buscar demandas por protocolo, descrição ou endereço
                </label>
                <input
                  id="demandas-busca"
                  type="text"
                  placeholder="Buscar por protocolo, descrição ou endereço..."
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-xl px-4 py-2 text-xs text-slate-800 placeholder-slate-600 outline-none focus:ring-2 focus:ring-green-500 pr-9 font-medium"
                />
                <svg className="w-4 h-4 text-slate-500 absolute right-3 top-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </div>

              <button
                type="button"
                onClick={() => setMostrarPainelFiltros(!mostrarPainelFiltros)}
                aria-expanded={mostrarPainelFiltros}
                aria-controls={mostrarPainelFiltros ? 'painel-filtros-demandas' : undefined}
                className="bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-colors shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803d] focus-visible:ring-offset-2"
              >
                <svg className="w-4 h-4 text-slate-700" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
                </svg>
                <span>Filtros</span>
              </button>
            </div>

            {/* Painel Expansível de Filtros */}
            {mostrarPainelFiltros && (
              <div id="painel-filtros-demandas" className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="filtro-status" className="block text-slate-700 font-bold mb-1">Status</label>
                    <select id="filtro-status"
                      value={statusFiltro}
                      onChange={(e) => setStatusFiltro(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-300 rounded-lg p-2 text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803d] focus-visible:ring-offset-1 font-medium"
                    >
                      <option value="">Todos</option>
                      {Object.values(DemandaStatus).map((s) => (
                        <option key={s} value={s}>{STATUS_LABEL[s]}</option>
                      ))}
                    </select>
                  </div>

                  {perfil.tipo === 'gestor' && (
                    <div>
                      <label htmlFor="filtro-setor" className="block text-slate-700 font-bold mb-1">Setor</label>
                      <select id="filtro-setor"
                        value={setorFiltro}
                        onChange={(e) => setSetorFiltro(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-300 rounded-lg p-2 text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803d] focus-visible:ring-offset-1 font-medium"
                      >
                        <option value="">Todos</option>
                        <option value="SEM_SETOR">Sem setor definido / Pendentes</option>
                        {SETORES_MUNICIPAIS.map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div>
                    <label htmlFor="filtro-bairro" className="block text-slate-700 font-bold mb-1">Bairro</label>
                    <select id="filtro-bairro"
                      value={bairroFiltro}
                      onChange={(e) => setBairroFiltro(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-300 rounded-lg p-2 text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803d] focus-visible:ring-offset-1 font-medium"
                    >
                      <option value="">Todos</option>
                      {bairrosDisponiveis.map((b) => (
                        <option key={b} value={b}>{b}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="filtro-data-inicio" className="block text-slate-700 font-bold mb-1">Data Início</label>
                    <input id="filtro-data-inicio"
                      type="date"
                      value={dataInicio}
                      onChange={(e) => setDataInicio(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-300 rounded-lg p-1.5 text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803d] focus-visible:ring-offset-1 font-medium"
                    />
                  </div>
                  <div>
                    <label htmlFor="filtro-data-fim" className="block text-slate-700 font-bold mb-1">Data Fim</label>
                    <input id="filtro-data-fim"
                      type="date"
                      value={dataFim}
                      onChange={(e) => setDataFim(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-300 rounded-lg p-1.5 text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803d] focus-visible:ring-offset-1 font-medium"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Contador e Ordenação */}
            <div className="flex flex-wrap items-center justify-between text-xs text-slate-600 font-semibold px-1 gap-2">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span>Exibindo: <strong className="text-slate-900">{demandasFiltradas.length}</strong></span>
                <span className="text-slate-300">•</span>
                <span className="text-emerald-700 font-bold" title="Demandas com coordenadas GPS válidas">
                  {metricasLocalizacao.comLocalizacao} no mapa
                </span>
                {metricasLocalizacao.semLocalizacao > 0 && (
                  <>
                    <span className="text-slate-300">•</span>
                    <span className="text-slate-500 font-normal" title="Demandas sem coordenadas GPS">
                      {metricasLocalizacao.semLocalizacao} sem GPS
                    </span>
                  </>
                )}
              </div>
              {modoVisualizacao === 'lista' && (
                <div className="flex items-center gap-1">
                  <label htmlFor="demandas-ordenar" className="text-slate-500 font-medium">Ordenar por:</label>
                  <select
                    id="demandas-ordenar"
                    value={ordenacao}
                    onChange={(e) => setOrdenacao(e.target.value as 'mais_recentes' | 'mais_antigos')}
                    className="bg-transparent font-black text-slate-900 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803d] focus-visible:ring-offset-1 cursor-pointer"
                  >
                    <option value="mais_recentes">Mais recentes</option>
                    <option value="mais_antigos">Mais antigos</option>
                  </select>
                </div>
              )}
            </div>

            {aviso && (
              <p role="alert" className="bg-amber-50 border border-amber-200 text-amber-700 text-xs font-bold p-3 rounded-xl">{aviso}</p>
            )}

            {erro && (
              <div role="alert" className="bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold p-3 rounded-xl flex items-center justify-between gap-2">
                <span>{erro}</span>
                <button type="button" onClick={() => carregar(demandas.length ? proximo : null)} className="underline font-black rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803d] focus-visible:ring-offset-2">Tentar novamente</button>
              </div>
            )}

            {/* LISTA */}
            {modoVisualizacao === 'lista' && (
              <div className="space-y-2.5 lg:max-h-[610px] lg:overflow-y-auto lg:pr-1">
                {demandasFiltradas.map((item) => {
                  const isSelected = selecionada?.id === item.id;
                  return (
                    <div
                      key={item.id}
                      ref={(el) => {
                        cardRefs.current[item.id] = el;
                      }}
                      role="button"
                      tabIndex={0}
                      aria-pressed={isSelected}
                      onClick={() => abrirDetalheDemanda(item)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          abrirDetalheDemanda(item);
                        }
                      }}
                      className={`p-3.5 rounded-xl border transition-all cursor-pointer relative focus:outline-none focus:ring-2 focus:ring-green-500 ${
                        isSelected
                          ? 'bg-[#f0fdf4] border-2 border-[#22c55e] shadow-sm'
                          : 'bg-white border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex justify-between items-start mb-1.5">
                        <span className="font-extrabold text-[#059669] text-xs tracking-tight">{item.protocolo}</span>
                        <span className={`px-2.5 py-0.5 rounded-md text-[11px] font-bold border ${renderBadgeStatus(item.status)}`}>
                          {rotuloStatus(item.status)}
                        </span>
                      </div>

                      <h2 className="font-black text-slate-900 text-xs mb-2 leading-snug line-clamp-1">{item.descricao}</h2>

                      {/* Indicadores de triagem de setor visíveis exclusivamente para gestor */}
                      {perfil.tipo === 'gestor' && (
                        <>
                          {item.setor ? (
                            <div className="mb-2 flex items-center gap-1.5 text-[10px] font-bold text-slate-700 bg-slate-100 border border-slate-300 px-2 py-0.5 rounded-md w-fit">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                              <span>{item.setor}</span>
                              {item.sugestaoClassificacao?.statusRevisao === StatusRevisaoClassificacao.CONFIRMADA && (
                                <span className="text-[9px] text-emerald-700 font-medium"> ✓ Confirmado</span>
                              )}
                              {item.sugestaoClassificacao?.statusRevisao === StatusRevisaoClassificacao.ALTERADA && (
                                <span className="text-[9px] text-slate-600 font-medium"> ⇄ Redefinido</span>
                              )}
                            </div>
                          ) : (
                            <>
                              {item.status_classificacao === StatusProcessamentoClassificacao.PENDENTE && (
                                <div className="mb-2 flex items-center gap-1.5 text-[10px] font-medium text-amber-700 bg-amber-50 border border-amber-200/80 px-2 py-0.5 rounded-md w-fit">
                                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400"></span>
                                  <span>Aguardando triagem</span>
                                </div>
                              )}
                              {item.status_classificacao === StatusProcessamentoClassificacao.PROCESSANDO && (
                                <div className="mb-2 flex items-center gap-1.5 text-[10px] font-medium text-blue-700 bg-blue-50 border border-blue-200/80 px-2 py-0.5 rounded-md w-fit">
                                  <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse"></span>
                                  <span>Triagem em andamento</span>
                                </div>
                              )}
                              {item.status_classificacao !== StatusProcessamentoClassificacao.PENDENTE &&
                               item.status_classificacao !== StatusProcessamentoClassificacao.PROCESSANDO &&
                               item.sugestaoClassificacao?.statusRevisao === StatusRevisaoClassificacao.AGUARDANDO_REVISAO &&
                               item.sugestaoClassificacao.setorSugerido && (
                                <div className="mb-2 flex items-center gap-1.5 text-[10px] font-bold text-slate-700 bg-slate-100 border border-slate-300 px-2 py-0.5 rounded-md w-fit">
                                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
                                  <span>Sugerido: {item.sugestaoClassificacao.setorSugerido}</span>
                                </div>
                              )}
                              {(item.sugestaoClassificacao?.statusRevisao === StatusRevisaoClassificacao.ENCAMINHADA_TRIAGEM_MANUAL ||
                                item.status_classificacao === StatusProcessamentoClassificacao.ABSTENCAO) && (
                                <div className="mb-2 flex items-center gap-1.5 text-[10px] font-medium text-slate-600 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-md w-fit">
                                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
                                  <span>Triagem manual requerida</span>
                                </div>
                              )}
                            </>
                          )}
                        </>
                      )}

                      <div className="flex items-center justify-between text-[11px] text-slate-500 font-medium">
                        <span className="flex items-center gap-1 min-w-0">
                          <svg className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2" aria-hidden="true">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                            <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                          </svg>
                          <span className="truncate">
                            {item.endereco
                              ? item.endereco
                              : (item.latitude !== null && item.longitude !== null
                                  ? `GPS: ${item.latitude.toFixed(4)}, ${item.longitude.toFixed(4)}`
                                  : 'Sem localização informada')}
                          </span>
                        </span>
                        <span className="flex items-center gap-1 flex-shrink-0">
                          <svg className="w-3.5 h-3.5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2" aria-hidden="true">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                          </svg>
                          {formatarData(item.data_criacao)}
                        </span>
                      </div>
                    </div>
                  );
                })}

                {carregando && <p role="status" className="text-center text-xs text-slate-500 font-medium py-4">Carregando demandas...</p>}
                {!carregando && !erro && demandasFiltradas.length === 0 && (
                  <p className="text-center text-xs text-slate-500 font-medium py-4">Nenhuma demanda encontrada.</p>
                )}
              </div>
            )}

            {/* MAPA */}
            {modoVisualizacao === 'mapa' && (
              <div className="space-y-2">
                <div className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-700 flex items-center justify-between">
                  <span className="font-semibold">
                    Exibindo <strong>{metricasLocalizacao.comLocalizacao}</strong> de <strong>{demandasFiltradas.length}</strong> demandas carregadas
                  </span>
                  {metricasLocalizacao.semLocalizacao > 0 && (
                    <span className="text-[11px] text-slate-500 font-medium">
                      ({metricasLocalizacao.semLocalizacao} sem GPS)
                    </span>
                  )}
                </div>
                <MapaDemandasGestor
                  demandas={demandasFiltradas}
                  selecionada={selecionada}
                  onSelecionarDemanda={(d) => abrirDetalheDemanda(d as Demanda)}
                  altura="560px"
                />
                {carregando && <p role="status" className="text-center text-xs text-slate-500 font-medium py-2">Carregando mais demandas...</p>}
              </div>
            )}

            {/* Carregar mais (paginação por cursor do backend) */}
            {proximo && !carregando && (
              <button
                type="button"
                onClick={() => carregar(proximo)}
                className="w-full border border-slate-300 hover:bg-slate-50 text-slate-800 py-2 rounded-lg font-bold text-xs transition-colors shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803d] focus-visible:ring-offset-2"
              >
                Carregar mais
              </button>
            )}
          </div>

          {/* COLUNA DA DIREITA (DETALHES) */}
          <div
            ref={painelDetalheRef}
            tabIndex={-1}
            className={`lg:col-span-7 bg-white rounded-xl border border-slate-200 p-4 sm:p-6 shadow-sm flex-col justify-between space-y-5 outline-none ${
              visaoMobile === 'lista' ? 'hidden lg:flex' : 'flex'
            }`}
          >
            {!selecionada ? (
              <div className="space-y-4">
                <div className="flex items-center lg:hidden border-b border-slate-100 pb-3">
                  <button
                    ref={botaoVoltarListaRef}
                    type="button"
                    onClick={voltarParaLista}
                    className="min-h-[44px] text-[#1d4ed8] hover:text-blue-800 text-xs font-extrabold flex items-center gap-1.5 transition-colors rounded px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803d] focus-visible:ring-offset-2"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2.5" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                    </svg>
                    <span>Voltar para a lista</span>
                  </button>
                </div>
                <p className="text-center text-sm text-slate-500 font-medium py-20">Selecione uma demanda para ver os detalhes.</p>
              </div>
            ) : (
              <>
                <div className="space-y-4">
                  {/* Voltar / Protocolo / Imprimir */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs border-b border-slate-100 pb-3">
                    <button
                      ref={botaoVoltarListaRef}
                      type="button"
                      onClick={voltarParaLista}
                      className="lg:hidden min-h-[44px] text-[#1d4ed8] hover:text-blue-800 font-extrabold flex items-center gap-1.5 transition-colors rounded px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803d] focus-visible:ring-offset-2"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2.5" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                      </svg>
                      <span>Voltar para a lista</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => navigate('/home-gestor')}
                      className="hidden lg:flex text-[#1d4ed8] hover:text-blue-800 font-extrabold items-center gap-1.5 transition-colors rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803d] focus-visible:ring-offset-2"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2.5" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                      </svg>
                      <span>Voltar para o início</span>
                    </button>

                    <div className="flex items-center gap-4">
                      <span className="font-bold text-slate-700">
                        Protocolo: <span className="text-[#059669] font-black">{selecionada.protocolo}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => window.print()}
                        className="border border-slate-300 hover:bg-slate-50 text-slate-800 px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 transition-colors shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803d] focus-visible:ring-offset-2"
                      >
                        <svg className="w-3.5 h-3.5 text-slate-700" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2" aria-hidden="true">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                        </svg>
                        <span>Imprimir</span>
                      </button>
                    </div>
                  </div>

                  {/* Endereço, Localização GPS e Data */}
                  <div className="bg-slate-50/60 p-3 rounded-xl border border-slate-200/60 space-y-2 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      {/* Endereço textual */}
                      <div className="flex items-center gap-1.5 min-w-0">
                        <svg className="w-4 h-4 text-slate-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2" aria-hidden="true">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                          <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                        </svg>
                        {selecionada.endereco ? (
                          <span className="font-semibold text-slate-700 break-words flex items-center gap-1.5">
                            {selecionada.endereco}
                            {selecionada.origem_endereco === 'geocodificacao' && (
                              <span className="text-[10px] bg-blue-50 text-blue-700 border border-blue-200 px-1.5 py-0.5 rounded font-medium">
                                Geocodificado
                              </span>
                            )}
                            {selecionada.origem_endereco === 'manual' && (
                              <span className="text-[10px] bg-slate-100 text-slate-600 border border-slate-200 px-1.5 py-0.5 rounded font-medium">
                                Informado pelo munícipe
                              </span>
                            )}
                          </span>
                        ) : (
                          <span className="italic text-slate-600">Endereço textual não informado</span>
                        )}
                      </div>

                      {/* Data de criação */}
                      <span className="flex items-center gap-1 text-slate-500 font-medium flex-shrink-0">
                        <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2" aria-hidden="true">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                        </svg>
                        {formatarData(selecionada.data_criacao)}
                      </span>
                    </div>

                    {/* Coordenadas e Mapa */}
                    <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-200/50 text-[11px]">
                      {selecionada.latitude !== null && selecionada.longitude !== null ? (
                        <>
                          <span className="font-mono text-slate-600 flex items-center gap-1">
                            <strong>GPS:</strong> {selecionada.latitude.toFixed(5)}, {selecionada.longitude.toFixed(5)}
                            {typeof selecionada.accuracy === 'number' && (
                              <span className="text-[10px] text-slate-600 font-sans">
                                (±{Math.round(selecionada.accuracy)}m)
                              </span>
                            )}
                          </span>
                          <span className="text-slate-300">•</span>
                          <a
                            href={`https://www.google.com/maps?q=${selecionada.latitude},${selecionada.longitude}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[#1d4ed8] font-bold hover:underline flex items-center gap-1 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803d] focus-visible:ring-offset-2"
                          >
                            <span>Abrir no Google Maps</span>
                            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2" aria-hidden="true">
                              <path strokeLinecap="round" strokeLinejoin="round" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                            </svg>
                          </a>
                        </>
                      ) : (
                        <span className="italic text-slate-600">Coordenadas GPS não informadas</span>
                      )}
                    </div>
                  </div>

                  {/* Descrição */}
                  <p className="text-xs text-slate-700 leading-relaxed bg-slate-50/80 p-4 rounded-xl border border-slate-200/80 font-medium whitespace-pre-wrap">
                    {selecionada.descricao}
                  </p>

                  {/* Recomendação Técnica de Setor (visível exclusivamente para Gestor) */}
                  {perfil.tipo === 'gestor' && (
                    <CardSugestaoClassificador
                      statusProcessamento={selecionada.status_classificacao}
                      sugestao={selecionada.sugestaoClassificacao}
                      setorDefinitivo={selecionada.setor}
                      ehGestor={perfil.tipo === 'gestor'}
                      salvando={salvando}
                      onConfirmarSugestao={(setorSugerido) =>
                        solicitarAtualizacao(
                          { setor: setorSugerido },
                          { tipo: 'setor_sugerido', protocolo: selecionada.protocolo, setor: setorSugerido },
                          `Demanda ${selecionada.protocolo} encaminhada para o setor "${setorSugerido}".`
                        )
                      }
                    />
                  )}

                  {/* Informações e Foto */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="border border-slate-200 rounded-xl p-4 space-y-2.5 text-xs">
                      <h2 className="font-extrabold text-slate-900 border-b border-slate-100 pb-2">Informações gerais</h2>
                      <div className="flex justify-between py-0.5 items-center">
                        <span className="text-slate-500 font-medium">Setor responsável</span>
                        {renderTextoSetorResponsavel(selecionada)}
                      </div>
                      <div className="flex justify-between py-0.5 items-center">
                        <span className="text-slate-500 font-medium">Situação atual</span>
                        <span className={`px-2.5 py-0.5 rounded-md text-[11px] font-bold border ${renderBadgeStatus(selecionada.status)}`}>
                          {rotuloStatus(selecionada.status)}
                        </span>
                      </div>
                      <div className="flex justify-between py-0.5">
                        <span className="text-slate-500 font-medium">Última atualização</span>
                        <span className="font-bold text-slate-900">{formatarData(selecionada.data_atualizacao)}</span>
                      </div>
                    </div>

                    <div className="border border-slate-200 rounded-xl p-4 space-y-3 text-xs">
                      <h2 className="font-extrabold text-slate-900 border-b border-slate-100 pb-2">Foto enviada pelo cidadão</h2>
                      {foto ? (
                        fotoQuebrada !== foto ? (
                          <a href={foto} target="_blank" rel="noopener noreferrer" className="block rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803d] focus-visible:ring-offset-2">
                            <img
                              src={foto}
                              alt="Foto da demanda"
                              onError={() => setFotoQuebrada(foto)}
                              className="w-full h-40 object-cover rounded-lg border border-slate-200"
                            />
                          </a>
                        ) : (
                          <p className="text-slate-500 font-medium text-center py-4">Foto indisponível no servidor no momento.</p>
                        )
                      ) : (
                        <p className="text-slate-600 font-medium text-center py-4">Nenhuma foto enviada.</p>
                      )}
                    </div>
                  </div>

                  {/* Histórico */}
                  <div className="border border-slate-200 rounded-xl p-4 space-y-3 text-xs">
                    <h2 className="font-extrabold text-slate-900 border-b border-slate-100 pb-2">Histórico de atualizações</h2>
                    <div className="space-y-3 max-h-48 overflow-y-auto pr-1">
                      {historicoAtual === null ? (
                        <p role="status" className="text-slate-600 font-medium">Carregando histórico...</p>
                      ) : historicoAtual.itens === null ? (
                        <p role="alert" className="text-rose-600 font-medium">Não foi possível carregar o histórico.</p>
                      ) : historicoAtual.itens.length === 0 ? (
                        <p className="text-slate-600 font-medium">Nenhum registro no histórico.</p>
                      ) : (
                        historicoAtual.itens.map((h) => (
                          <div key={h.id} className="flex gap-2 relative">
                            <div className="w-2 h-2 rounded-full bg-slate-500 mt-1 flex-shrink-0"></div>
                            <div>
                              <p className="font-black text-slate-900">{formatarData(h.data)}</p>
                              <p className="text-[11px] font-bold text-slate-600">{h.autor_nome ?? h.autor ?? 'Sistema'}</p>
                              <p className="text-[11px] text-slate-600 mt-0.5 font-medium">{h.titulo ?? h.acao}</p>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>

                {/* AÇÕES: gravam no backend (PATCH) após confirmação */}
                <div className="pt-4 border-t border-slate-200 space-y-3 text-xs">
                  {erroAcao?.id === selecionada.id && <p role="alert" className="text-rose-600 font-bold">{erroAcao.msg}</p>}
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <label htmlFor="acao-status" className="sr-only">Novo status</label>
                    <select
                      id="acao-status"
                      value={novoStatus}
                      onChange={(e) => setNovoStatus(e.target.value)}
                      disabled={salvando}
                      className="bg-slate-50 border border-slate-300 rounded-lg p-2 text-slate-800 font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803d] focus-visible:ring-offset-1"
                    >
                      <option value="">Alterar status para...</option>
                      {Object.values(DemandaStatus)
                        .filter((s) => s !== selecionada.status)
                        .map((s) => (
                          <option key={s} value={s}>{STATUS_LABEL[s]}</option>
                        ))}
                    </select>
                    <button
                      type="button"
                      disabled={salvando || !novoStatus}
                      onClick={() =>
                        solicitarAtualizacao(
                          { status: novoStatus },
                          {
                            tipo: 'alterar_status',
                            protocolo: selecionada.protocolo,
                            status: novoStatus,
                            rotuloStatus: STATUS_LABEL[novoStatus as DemandaStatus],
                          },
                          `Status da demanda ${selecionada.protocolo} atualizado para "${STATUS_LABEL[novoStatus as DemandaStatus]}".`
                        )
                      }
                      className="bg-[#0f172a] hover:bg-slate-800 disabled:bg-slate-300 text-white px-4 py-2 rounded-lg font-black transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803d] focus-visible:ring-offset-2"
                    >
                      Salvar status
                    </button>
                    <button
                      type="button"
                      disabled={salvando || selecionada.status === 'CONCLUIDA'}
                      onClick={() =>
                        solicitarAtualizacao(
                          { status: 'CONCLUIDA' },
                          { tipo: 'concluir_demanda', protocolo: selecionada.protocolo },
                          `Demanda ${selecionada.protocolo} marcada como concluída.`
                        )
                      }
                      className="bg-[#7e22ce] hover:bg-purple-800 disabled:bg-slate-300 text-white px-4 py-2 rounded-lg font-black transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803d] focus-visible:ring-offset-2"
                    >
                      Marcar como concluída
                    </button>
                  </div>

                  {perfil.tipo === 'gestor' && (
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      <label htmlFor="acao-setor" className="sr-only">Setor de destino</label>
                      <select
                        id="acao-setor"
                        value={setorDestino}
                        onChange={(e) => setSetorDestino(e.target.value)}
                        disabled={salvando}
                        className="bg-slate-50 border border-slate-300 rounded-lg p-2 text-slate-800 font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803d] focus-visible:ring-offset-1"
                      >
                        <option value="">Encaminhar para o setor...</option>
                        {SETORES_MUNICIPAIS.map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={salvando || !setorDestino}
                        onClick={() =>
                          solicitarAtualizacao(
                            { setor: setorDestino },
                            { tipo: 'encaminhar_setor', protocolo: selecionada.protocolo, setor: setorDestino },
                            `Demanda ${selecionada.protocolo} encaminhada para o setor "${setorDestino}".`
                          )
                        }
                        className="border border-slate-300 hover:bg-slate-50 disabled:text-slate-400 text-slate-800 px-4 py-2 rounded-lg font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803d] focus-visible:ring-offset-2"
                      >
                        Encaminhar
                      </button>
                    </div>
                  )}
                  {salvando && <p role="status" className="text-right text-slate-500">Salvando...</p>}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
      <ConfirmDialog
        aberto={confirmacaoPendente !== null}
        titulo={confirmacaoPendente?.config.titulo ?? ''}
        descricao={confirmacaoPendente?.config.descricao ?? ''}
        textoConfirmar={confirmacaoPendente?.config.textoConfirmar ?? 'Confirmar'}
        textoCancelar={confirmacaoPendente?.config.textoCancelar ?? 'Cancelar'}
        textoCarregando={confirmacaoPendente?.config.textoCarregando ?? 'Salvando...'}
        variante={confirmacaoPendente?.config.variante ?? 'primario'}
        role={confirmacaoPendente?.config.role ?? 'dialog'}
        carregando={salvando}
        fallbackFocoRef={painelDetalheRef}
        onConfirmar={confirmarAtualizacao}
        onCancelar={() => {
          if (!salvando) setConfirmacaoPendente(null);
        }}
      />
    </Layout>
  );
};

export default Demandas_gestor;
