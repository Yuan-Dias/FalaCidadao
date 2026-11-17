import { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { demandaService, type DemandaResumo, type DemandaDetalhe } from '../services/demandaService.js';
import { formataProtocolo, formataData } from '../utils/format.js';
import { toastService } from '../services/toast.js';
import { DemandaCardSkeleton } from '../components/Skeleton.js';
import { mascararCpf } from '../utils/cpf.js';

const getStatusStyle = (status: string, label: string) => {
  const norm = (label || status || '').toLowerCase();
  if (norm.includes('conclu') || norm.includes('resolv')) {
    return {
      badge: 'bg-[#E6F4EA] text-[#137333] border border-[#CEEAD6]',
      bullet: 'bg-[#137333]',
    };
  }
  if (norm.includes('análise') || norm.includes('analise')) {
    return {
      badge: 'bg-[#FEF7E0] text-[#B06000] border border-[#FEEFC3]',
      bullet: 'bg-[#FBBC04]',
    };
  }
  if (norm.includes('andamento') || norm.includes('execu')) {
    return {
      badge: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
      bullet: 'bg-emerald-600',
    };
  }
  if (norm.includes('cancel')) {
    return {
      badge: 'bg-red-50 text-red-700 border border-red-200',
      bullet: 'bg-red-500',
    };
  }
  return {
    badge: 'bg-[#E8F0FE] text-[#1A73E8] border border-[#D2E3FC]',
    bullet: 'bg-[#1A73E8]',
  };
};

export default function HomeDemandas() {
  const navigate = useNavigate();
  const location = useLocation();

  const [cpf] = useState<string | null>(() => {
    return (location.state as any)?.cpf || demandaService.getCpfArmazenado();
  });

  const [demandas, setDemandas] = useState<DemandaResumo[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [recarregando, setRecarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const [selectedDemanda, setSelectedDemanda] = useState<DemandaDetalhe | null>(null);
  const [carregandoDetalhe, setCarregandoDetalhe] = useState<string | null>(null);

  const [statusFiltro, setStatusFiltro] = useState<string>('Todos');
  const [termoBusca, setTermoBusca] = useState<string>('');
  const [copiouProtocolo, setCopiouProtocolo] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (selectedDemanda) setSelectedDemanda(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedDemanda]);

  const carregarDemandas = useCallback(async (cpfParaConsultar: string, silencioso = false) => {
    if (!silencioso) setCarregando(true);
    setRecarregando(true);
    setErro(null);

    try {
      const lista = await demandaService.consultarPorCpf(cpfParaConsultar);
      setDemandas(lista);
    } catch (e: any) {
      const msg = e.response?.data?.mensagem || e.message || 'Não foi possível carregar as demandas. Tente novamente.';
      setErro(msg);
    } finally {
      setCarregando(false);
      setRecarregando(false);
    }
  }, []);

  useEffect(() => {
    if (!cpf) {
      navigate('/AcessarDemanda');
      return;
    }
    carregarDemandas(cpf);
  }, [cpf, carregarDemandas, navigate]);

  const handleAbrirDetalhe = async (resumo: DemandaResumo) => {
    if (!cpf) return;

    setCarregandoDetalhe(resumo.protocolo);
    try {
      const detalhe = await demandaService.obterDetalhes(resumo.protocolo, cpf);
      setSelectedDemanda(detalhe);
    } catch {
      toastService.error('Não foi possível carregar os detalhes desta demanda.');
    } finally {
      setCarregandoDetalhe(null);
    }
  };

  const handleCopiarProtocolo = async (prot: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(prot);
      }
      setCopiouProtocolo(true);
      toastService.success('Protocolo copiado!');
      setTimeout(() => setCopiouProtocolo(false), 2000);
    } catch {
      toastService.warning('Não foi possível copiar automaticamente.');
    }
  };

  // Contadores dinâmicos
  const contagem = useMemo(() => {
    const total = demandas.length;
    const emAndamento = demandas.filter((d) => {
      const s = (d.status_label || d.status || '').toLowerCase();
      return s.includes('andamento') || s.includes('análise') || s.includes('analise');
    }).length;
    const concluidas = demandas.filter((d) => {
      const s = (d.status_label || d.status || '').toLowerCase();
      return s.includes('conclu') || s.includes('resolv');
    }).length;

    return { total, emAndamento, concluidas };
  }, [demandas]);

  // Lista filtrada por status e busca textual
  const demandasFiltradas = useMemo(() => {
    return demandas.filter((d) => {
      // Filtro de status
      if (statusFiltro !== 'Todos') {
        const label = (d.status_label || d.status || '').toLowerCase();
        if (!label.includes(statusFiltro.toLowerCase())) {
          return false;
        }
      }

      // Filtro de busca textual
      if (termoBusca.trim()) {
        const busca = termoBusca.trim().toLowerCase();
        const protocolo = (d.protocolo || '').toLowerCase();
        const desc = (d.descricao_resumida || '').toLowerCase();
        return protocolo.includes(busca) || desc.includes(busca);
      }

      return true;
    });
  }, [demandas, statusFiltro, termoBusca]);

  const filtrosDisponiveis = [
    { label: 'Todos', valor: 'Todos', count: contagem.total },
    { label: 'Em andamento', valor: 'andamento', count: contagem.emAndamento },
    { label: 'Concluídas', valor: 'conclu', count: contagem.concluidas },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-b from-white via-[#F8FAFC] to-[#F1F5F9] flex flex-col items-center font-sans antialiased text-slate-800 pb-16">
      <div className="w-full max-w-[390px] flex flex-col flex-1 mx-auto px-4 relative animate-fade-in">
        
        {/* Top Header Dinâmico */}
        <div className="w-full flex items-center justify-between py-4 bg-white/80 backdrop-blur-md sticky top-0 z-20 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <button 
              type="button"
              onClick={() => navigate('/AcessarDemanda')} 
              className="text-[#0B2341] p-2 -ml-2 rounded-xl hover:bg-slate-100 active:scale-95 transition-all cursor-pointer"
              title="Trocar CPF / Sair"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
              </svg>
            </button>
            <div className="flex flex-col">
              <h2 className="text-[18px] font-black text-[#0B2341] leading-tight">
                Painel do Cidadão
              </h2>
              {cpf && (
                <span className="text-[11px] text-gray-400 font-mono">
                  {mascararCpf(cpf)}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => cpf && carregarDemandas(cpf, true)}
              disabled={recarregando}
              title="Atualizar lista em tempo real"
              className="p-2 text-slate-500 hover:text-[#288C4E] hover:bg-emerald-50 rounded-xl transition-all cursor-pointer active:scale-95 disabled:opacity-50"
            >
              <svg className={`w-5 h-5 ${recarregando ? 'animate-spin text-[#288C4E]' : ''}`} fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99" />
              </svg>
            </button>

            <button 
              type="button"
              onClick={() => {
                demandaService.limparCpfArmazenado();
                navigate('/AcessarDemanda');
              }}
              className="text-[11px] font-bold text-slate-500 hover:text-red-600 transition-colors cursor-pointer bg-slate-100 hover:bg-red-50 border border-slate-200 px-2.5 py-1.5 rounded-xl ml-1"
            >
              Sair
            </button>
          </div>
        </div>

        {/* Cards de Métricas Interativos */}
        <div className="grid grid-cols-2 gap-3 my-4">
          <button 
            type="button"
            onClick={() => setStatusFiltro('Todos')}
            className={`p-3.5 rounded-2xl border text-left transition-all active:scale-95 cursor-pointer flex items-center justify-between shadow-2xs ${
              statusFiltro === 'Todos' ? 'bg-emerald-50/80 border-emerald-300 ring-2 ring-emerald-200' : 'bg-white border-slate-200/80 hover:border-slate-300'
            }`}
          >
            <div className="flex flex-col">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Total</span>
              <span className="text-[24px] font-black text-[#0B2341] leading-none mt-1">
                {carregando ? '...' : contagem.total}
              </span>
            </div>
            <div className="w-10 h-10 rounded-xl bg-emerald-100/60 text-[#288C4E] flex items-center justify-center font-bold text-[18px]">
              📋
            </div>
          </button>

          <button 
            type="button"
            onClick={() => setStatusFiltro(statusFiltro === 'andamento' ? 'Todos' : 'andamento')}
            className={`p-3.5 rounded-2xl border text-left transition-all active:scale-95 cursor-pointer flex items-center justify-between shadow-2xs ${
              statusFiltro === 'andamento' ? 'bg-amber-50/80 border-amber-300 ring-2 ring-amber-200' : 'bg-white border-slate-200/80 hover:border-slate-300'
            }`}
          >
            <div className="flex flex-col">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Em curso</span>
              <span className="text-[24px] font-black text-[#B06000] leading-none mt-1">
                {carregando ? '...' : contagem.emAndamento}
              </span>
            </div>
            <div className="w-10 h-10 rounded-xl bg-amber-100/60 text-[#B06000] flex items-center justify-center font-bold text-[18px]">
              ⏳
            </div>
          </button>
        </div>

        {/* Campo de Busca Rápida Dinâmica */}
        <div className="relative mb-3">
          <input
            type="text"
            value={termoBusca}
            onChange={(e) => setTermoBusca(e.target.value)}
            placeholder="Buscar por protocolo ou assunto..."
            className="w-full h-[44px] bg-white border border-slate-200/90 rounded-xl pl-10 pr-9 text-[13px] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#288C4E] focus:border-[#288C4E] shadow-2xs transition-all"
          />
          <svg className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
          </svg>
          {termoBusca && (
            <button
              type="button"
              onClick={() => setTermoBusca('')}
              className="absolute right-3 top-3 text-slate-400 hover:text-slate-600 p-0.5 rounded-full"
              title="Limpar busca"
            >
              ✕
            </button>
          )}
        </div>

        {/* Filtros em Pills Horizontais */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-2 mb-2">
          {filtrosDisponiveis.map((f) => {
            const isActive = statusFiltro === f.valor;
            return (
              <button
                key={f.valor}
                type="button"
                onClick={() => setStatusFiltro(f.valor)}
                className={`px-3 py-1.5 rounded-xl text-[12px] font-bold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 shadow-3xs active:scale-95 ${
                  isActive
                    ? 'bg-[#288C4E] text-white shadow-xs'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                }`}
              >
                <span>{f.label}</span>
                <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${isActive ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'}`}>
                  {f.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Lista de Demandas Reais */}
        <div className="flex flex-col gap-3">
          {carregando ? (
            <div className="flex flex-col gap-3 py-1" aria-busy="true" aria-label="Carregando demandas">
              <DemandaCardSkeleton />
              <DemandaCardSkeleton />
              <DemandaCardSkeleton />
            </div>
          ) : erro ? (
            <div className="bg-red-50 border border-red-200 rounded-2xl p-5 text-center flex flex-col items-center gap-2">
              <span className="text-[13px] text-red-600 font-medium">{erro}</span>
              <button
                type="button"
                onClick={() => cpf && carregarDemandas(cpf)}
                className="text-[12px] font-bold text-white bg-red-600 px-4 py-2 rounded-xl hover:bg-red-700 transition-all cursor-pointer"
              >
                Tentar novamente
              </button>
            </div>
          ) : demandasFiltradas.length > 0 ? (
            demandasFiltradas.map((item) => {
              const style = getStatusStyle(item.status, item.status_label);
              const isCarregandoEste = carregandoDetalhe === item.protocolo;
              const isAtiva = (item.status || '').toLowerCase().includes('andamento') || (item.status_label || '').toLowerCase().includes('andamento');

              return (
                <div 
                  key={item.id || item.protocolo} 
                  role="button"
                  tabIndex={0}
                  aria-label={`Ver detalhes do protocolo ${item.protocolo}`}
                  onClick={() => handleAbrirDetalhe(item)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleAbrirDetalhe(item);
                    }
                  }}
                  className="w-full bg-white border border-slate-200/80 rounded-2xl p-4 shadow-2xs hover:shadow-md hover:border-emerald-300 flex items-center justify-between gap-3 relative cursor-pointer active:scale-[0.99] transition-all group"
                >
                  <div className="flex-1 flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                      <div className="flex flex-col">
                        <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Protocolo</span>
                        <span className="text-[15px] font-black text-[#0B2341] tracking-tight group-hover:text-[#288C4E] transition-colors">
                          {formataProtocolo(item.protocolo)}
                        </span>
                      </div>
                      <span className={`text-[11px] font-extrabold px-2.5 py-1 rounded-full flex items-center gap-1.5 ${style.badge}`}>
                        <span className={`w-2 h-2 rounded-full ${style.bullet} ${isAtiva ? 'animate-pulse' : ''}`}></span>
                        {item.status_label || item.status}
                      </span>
                    </div>
                    
                    <p className="text-[13px] text-slate-700 font-medium pr-1 leading-snug line-clamp-2">
                      {item.descricao_resumida}
                    </p>

                    <div className="flex items-center justify-between text-[11px] text-gray-400 mt-1 pt-2 border-t border-slate-100">
                      <span className="flex items-center gap-1">
                        📅 {formataData(item.data_criacao)}
                      </span>
                      <span className="text-[#288C4E] font-bold text-[11px] group-hover:underline flex items-center gap-0.5">
                        Ver detalhes →
                      </span>
                    </div>
                  </div>

                  {isCarregandoEste && (
                    <svg className="w-5 h-5 text-[#288C4E] animate-spin flex-shrink-0" viewBox="0 0 24 24" fill="none">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path>
                    </svg>
                  )}
                </div>
              );
            })
          ) : (
            <div className="text-center py-10 bg-white border border-slate-200/80 rounded-2xl p-6 flex flex-col items-center gap-3 shadow-2xs animate-fade-in">
              <div className="w-14 h-14 bg-slate-100 rounded-2xl flex items-center justify-center text-slate-400 text-2xl">
                🔎
              </div>
              <span className="text-[#0B2341] font-bold text-[15px]">Nenhuma demanda encontrada</span>
              <p className="text-gray-400 text-[12px] max-w-[240px]">
                {termoBusca 
                  ? `Nenhum resultado para "${termoBusca}". Tente outro termo.`
                  : statusFiltro !== 'Todos'
                  ? `Você não tem demandas com o status "${statusFiltro}".`
                  : 'Você ainda não registrou nenhuma demanda neste CPF.'}
              </p>
              {statusFiltro === 'Todos' && !termoBusca && (
                <button
                  type="button"
                  onClick={() => navigate('/RegistrarDemanda')}
                  className="mt-2 text-[13px] font-bold text-white bg-gradient-to-r from-[#21844C] to-[#288C4E] px-5 py-2.5 rounded-xl shadow-md hover:shadow-lg transition-all cursor-pointer active:scale-95"
                >
                  Registrar primeira demanda +
                </button>
              )}
            </div>
          )}
        </div>

      </div>

      {/* Botão Flutuante de Nova Demanda com Destaque Vibrante */}
      <button 
        type="button"
        onClick={() => navigate('/RegistrarDemanda')}
        className="fixed bottom-6 right-6 h-14 px-5 bg-gradient-to-r from-[#21844C] to-[#288C4E] hover:from-[#1b6b3e] hover:to-[#21844C] text-white rounded-full shadow-lg hover:shadow-xl flex items-center gap-2 cursor-pointer active:scale-95 transition-all z-40 border border-white/20 group"
        title="Registrar nova demanda"
      >
        <svg className="w-6 h-6 transition-transform group-hover:rotate-90 duration-300" fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
        </svg>
        <span className="text-[14px] font-black tracking-tight">Nova Demanda</span>
      </button>

      {/* Modal / Bottom Sheet de Detalhes Reais com Histórico */}
      {selectedDemanda && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-end justify-center z-50 animate-fade-in">
          <div 
            role="dialog"
            aria-modal="true"
            aria-labelledby="detalhe-modal-titulo"
            className="bg-white w-full max-w-[400px] rounded-t-3xl p-6 flex flex-col max-h-[88vh] shadow-2xl overflow-y-auto overflow-x-hidden animate-slide-up"
          >
            <div className="flex items-center justify-between mb-5 sticky top-0 bg-white pb-2 z-10 border-b border-slate-100">
              <div className="flex flex-col">
                <span className="text-[11px] text-gray-400 font-bold uppercase tracking-wider">Demanda Oficial</span>
                <span id="detalhe-modal-titulo" className="text-[18px] font-black text-[#0B2341]">
                  {formataProtocolo(selectedDemanda.protocolo)}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleCopiarProtocolo(selectedDemanda.protocolo)}
                  className="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
                  title="Copiar protocolo"
                >
                  {copiouProtocolo ? 'Copiado! ✓' : 'Copiar'}
                </button>
                <button 
                  type="button"
                  aria-label="Fechar detalhes da demanda"
                  onClick={() => setSelectedDemanda(null)} 
                  className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 font-bold text-[14px] cursor-pointer hover:bg-slate-200 active:scale-95 transition-all"
                >
                  ✕
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-4 pr-1">
              <div className="flex items-center justify-between bg-slate-50 p-3.5 rounded-2xl border border-slate-100">
                <span className="text-[13px] font-bold text-[#0B2341]">Situação Atual:</span>
                <span className={`text-[12px] font-bold px-3 py-1 rounded-full ${getStatusStyle(selectedDemanda.status, selectedDemanda.status_label).badge}`}>
                  {selectedDemanda.status_label || selectedDemanda.status}
                </span>
              </div>

              {selectedDemanda.setor && (
                <div className="flex items-center justify-between bg-emerald-50/60 p-3.5 rounded-2xl border border-emerald-100">
                  <span className="text-[12px] font-bold text-[#0B2341]">Setor Responsável:</span>
                  <span className="text-[12px] font-extrabold text-[#288C4E]">
                    {selectedDemanda.setor}
                  </span>
                </div>
              )}

              <div className="flex flex-col gap-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Relato do Cidadão</span>
                <p className="text-[14px] text-slate-700 leading-relaxed bg-slate-50/70 p-3.5 rounded-2xl border border-slate-100">
                  {selectedDemanda.descricao}
                </p>
              </div>

              <div className="flex flex-col gap-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Localização Identificada</span>
                <div className="flex items-start gap-2 text-[13px] text-slate-700 bg-slate-50/70 p-3.5 rounded-2xl border border-slate-100">
                  <span className="text-emerald-600 mt-0.5">📍</span>
                  <span className="font-medium">{selectedDemanda.endereco || 'Localização registrada'}</span>
                </div>
              </div>

              {selectedDemanda.fotoUrl && (
                <div className="flex flex-col gap-1.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Foto Registrada</span>
                  <div className="rounded-2xl overflow-hidden border border-slate-200 shadow-xs">
                    <img 
                      src={selectedDemanda.fotoUrl} 
                      alt="Anexo da ocorrência" 
                      className="w-full h-48 object-cover hover:scale-105 transition-transform duration-300" 
                    />
                  </div>
                </div>
              )}

              {/* Linha do Tempo Visual */}
              <div className="flex flex-col gap-2.5 mt-2">
                <span className="text-[12px] font-black uppercase tracking-wider text-[#0B2341]">Andamento e Histórico</span>
                <div className="flex flex-col gap-4 relative pl-4 before:content-[''] before:absolute before:left-[7px] before:top-2 before:bottom-2 before:w-[2px] before:bg-slate-200">
                  {selectedDemanda.historico && selectedDemanda.historico.length > 0 ? (
                    selectedDemanda.historico.map((att, idx) => (
                      <div key={att.id || idx} className="flex flex-col gap-0.5 relative">
                        <div className={`absolute -left-[14px] top-1.5 w-2.5 h-2.5 rounded-full border-2 bg-white ${idx === selectedDemanda.historico.length - 1 ? 'border-[#288C4E] ring-4 ring-emerald-100' : 'border-slate-300'}`}></div>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] text-gray-400 font-bold">{formataData(att.data)}</span>
                          <span className="text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                            {att.autor_nome || att.autor_tipo}
                          </span>
                        </div>
                        <h4 className="text-[13px] font-bold text-[#0B2341] leading-snug">{att.titulo}</h4>
                        <p className="text-[12px] text-slate-600 leading-normal">{att.descricao}</p>
                      </div>
                    ))
                  ) : (
                    <span className="text-[12px] text-gray-400">Nenhum evento registrado ainda.</span>
                  )}
                </div>
              </div>

              <button 
                type="button"
                onClick={() => setSelectedDemanda(null)} 
                className="w-full bg-[#288C4E] hover:bg-[#1f6d3d] text-white font-bold h-[48px] rounded-xl shadow-sm mt-3 active:scale-[0.98] transition-all cursor-pointer"
              >
                Concluir Visualização
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
