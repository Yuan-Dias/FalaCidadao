import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { demandaService, type DemandaResumo, type DemandaDetalhe } from '../services/demandaService.js';
import { formataProtocolo, formataData } from '../utils/format.js';
import { toastService } from '../services/toast.js';
import { DemandaCardSkeleton } from '../components/Skeleton.js';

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
  const filterDropdownRef = useRef<HTMLDivElement>(null);

  const [cpf] = useState<string | null>(() => {
    return (location.state as any)?.cpf || demandaService.getCpfArmazenado();
  });

  const [demandas, setDemandas] = useState<DemandaResumo[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  const [selectedDemanda, setSelectedDemanda] = useState<DemandaDetalhe | null>(null);
  const [carregandoDetalhe, setCarregandoDetalhe] = useState<string | null>(null);

  const [statusFiltro, setStatusFiltro] = useState<string>('Todos');
  const [isFilterDropdownOpen, setIsFilterDropdownOpen] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (selectedDemanda) setSelectedDemanda(null);
        if (isFilterDropdownOpen) setIsFilterDropdownOpen(false);
      }
    };

    const handleClickOutside = (e: MouseEvent) => {
      if (
        filterDropdownRef.current &&
        !filterDropdownRef.current.contains(e.target as Node)
      ) {
        setIsFilterDropdownOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('pointerdown', handleClickOutside);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('pointerdown', handleClickOutside);
    };
  }, [selectedDemanda, isFilterDropdownOpen]);

  const carregarDemandas = useCallback(async (cpfParaConsultar: string) => {
    setCarregando(true);
    setErro(null);

    try {
      const lista = await demandaService.consultarPorCpf(cpfParaConsultar);
      setDemandas(lista);
    } catch (e: any) {
      const msg = e.response?.data?.mensagem || e.message || 'Não foi possível carregar as demandas. Tente novamente.';
      setErro(msg);
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    if (!cpf) {
      // Se não há CPF salvo, direciona para identificação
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

  const opcoesFiltro = ['Todos', 'Pendente', 'Em análise', 'Em andamento', 'Concluída'];

  const demandasFiltradas = demandas.filter((d) => {
    if (statusFiltro === 'Todos') return true;
    const label = (d.status_label || d.status || '').toLowerCase();
    return label.includes(statusFiltro.toLowerCase());
  });

  const totalDemandas = demandas.length;
  const emAndamento = demandas.filter((d) => {
    const s = (d.status_label || d.status || '').toLowerCase();
    return s.includes('andamento') || s.includes('análise') || s.includes('analise');
  }).length;

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center font-sans antialiased text-slate-800 pb-10">
      <div className="w-full max-w-[360px] flex flex-col flex-1 mx-auto px-4 relative">
        
        {/* Top Header */}
        <div className="w-full flex items-center justify-between py-5 bg-[#F8FAFC] sticky top-0 z-10">
          <div className="flex items-center gap-1.5 -ml-1">
            <button 
              type="button"
              onClick={() => navigate('/AcessarDemanda')} 
              className="text-[#0B2341] p-1 cursor-pointer active:opacity-60 transition-opacity rounded-lg hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-[#288C4E]"
              title="Trocar CPF / Sair"
              aria-label="Trocar CPF ou voltar"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
              </svg>
            </button>
            <h2 className="text-[20px] font-extrabold text-[#0B2341]">
              Minhas demandas
            </h2>
          </div>
          <div className="w-6"></div>
        </div>

        <div className="w-full flex flex-col transition-all duration-200">
          <div className="mb-5 px-1 flex items-center justify-between">
            <div>
              <h1 className="text-[18px] font-bold text-[#0B2341]">Painel do Cidadão</h1>
              <p className="text-gray-400 text-[13px]">Acompanhe suas solicitações em tempo real.</p>
            </div>
            {cpf && (
              <button 
                type="button"
                onClick={() => {
                  demandaService.limparCpfArmazenado();
                  navigate('/AcessarDemanda');
                }}
                className="text-[11px] font-bold text-gray-400 hover:text-red-600 transition-colors cursor-pointer bg-white border border-slate-200 px-2.5 py-1 rounded-lg"
              >
                Trocar CPF
              </button>
            )}
          </div>

          {/* Cards de Métricas Reais */}
          <div className="flex justify-center gap-10 mb-5 bg-white border border-slate-100 rounded-2xl py-4 w-full shadow-3xs">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-[#E6F4EA] text-[#137333] font-black text-[18px] flex items-center justify-center border border-[#CEEAD6]">
                {carregando ? '...' : totalDemandas}
              </div>
              <div className="flex flex-col text-[11px] leading-tight text-gray-400 font-bold uppercase tracking-wider">
                <span>Total de</span>
                <span>demandas</span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-[#FEF7E0] text-[#B06000] font-black text-[18px] flex items-center justify-center border border-[#FEEFC3]">
                {carregando ? '...' : emAndamento}
              </div>
              <div className="flex flex-col text-[11px] leading-tight text-gray-400 font-bold uppercase tracking-wider">
                <span>Em</span>
                <span>andamento</span>
              </div>
            </div>
          </div>

          <div className="w-full h-[1px] bg-slate-100 mb-4"></div>

          {/* Filtro e Título da Lista */}
          <div className="w-full flex items-center justify-between mb-4 px-1 relative">
            <span className="text-[14px] font-bold text-[#0B2341]">
              Histórico {statusFiltro !== 'Todos' && <span className="text-[12px] font-normal text-emerald-600 bg-emerald-50 border border-emerald-100 px-2 py-0.5 rounded-md ml-1">{statusFiltro}</span>}
            </span>
            
            <div className="relative" ref={filterDropdownRef}>
              <button 
                type="button"
                onClick={() => setIsFilterDropdownOpen(!isFilterDropdownOpen)}
                className="flex items-center gap-1.5 text-[#288C4E] font-bold text-[12px] bg-white border border-slate-200 px-3 py-1.5 rounded-full cursor-pointer active:bg-slate-50 transition-colors focus:outline-none focus:ring-2 focus:ring-[#288C4E]"
                aria-haspopup="true"
                aria-expanded={isFilterDropdownOpen}
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 3c2.755 0 5.455.232 8.083.678.533.09.917.556.917 1.096v1.044a2.25 2.25 0 01-.659 1.591l-5.432 5.432a2.25 2.25 0 00-.659 1.591v2.927a2.25 2.25 0 01-1.244 2.013L9.75 21v-6.568a2.25 2.25 0 00-.659-1.591L3.659 7.409A2.25 2.25 0 013 5.818V4.774c0-.54.384-1.006.917-1.096A48.32 48.32 0 0112 3z" />
                </svg>
                Filtrar
              </button>

              {isFilterDropdownOpen && (
                <div className="absolute right-0 mt-2 w-44 bg-white border border-slate-100 rounded-xl shadow-lg z-30 py-1.5 overflow-hidden">
                  {opcoesFiltro.map((opcao) => (
                    <button
                      key={opcao}
                      type="button"
                      onClick={() => {
                        setStatusFiltro(opcao);
                        setIsFilterDropdownOpen(false);
                      }}
                      className={`w-full text-left px-4 py-2 text-[13px] transition-colors cursor-pointer ${statusFiltro === opcao ? 'bg-[#E6F4EA] text-[#137333] font-bold' : 'text-slate-600 hover:bg-slate-50'}`}
                    >
                      {opcao}
                    </button>
                  ))}
                </div>
              )}
            </div>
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
              <div className="bg-red-50 border border-red-100 rounded-2xl p-5 text-center flex flex-col items-center gap-2">
                <span className="text-[13px] text-red-600 font-medium">{erro}</span>
                <button
                  type="button"
                  onClick={() => cpf && carregarDemandas(cpf)}
                  className="text-[12px] font-bold text-white bg-red-600 px-4 py-1.5 rounded-lg hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-red-500 transition-colors cursor-pointer"
                >
                  Tentar novamente
                </button>
              </div>
            ) : demandasFiltradas.length > 0 ? (
              demandasFiltradas.map((item) => {
                const style = getStatusStyle(item.status, item.status_label);
                const isCarregandoEste = carregandoDetalhe === item.protocolo;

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
                    className="w-full bg-white border border-slate-100 rounded-2xl p-4 shadow-3xs flex items-center justify-between gap-3 relative cursor-pointer hover:border-slate-200 hover:shadow-2xs focus:outline-none focus:ring-2 focus:ring-[#288C4E] focus:ring-offset-2 transition-all"
                  >
                    <div className="flex-1 flex flex-col gap-2">
                      <div className="flex items-center justify-between">
                        <div className="flex flex-col">
                          <span className="text-[11px] text-gray-400">Protocolo</span>
                          <span className="text-[15px] font-extrabold text-[#0B2341] tracking-tight">
                            {formataProtocolo(item.protocolo)}
                          </span>
                        </div>
                        <span className={`text-[11px] font-bold px-2.5 py-1 rounded-full flex items-center gap-1.5 ${style.badge}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${style.bullet}`}></span>
                          {item.status_label || item.status}
                        </span>
                      </div>
                      
                      <p className="text-[13px] text-slate-600 font-medium pr-2 leading-snug line-clamp-2">
                        {item.descricao_resumida}
                      </p>

                      <div className="text-[11px] text-gray-400 flex items-center gap-1.5 mt-1">
                        <svg className="w-3.5 h-3.5 text-gray-400" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5" />
                        </svg>
                        {formataData(item.data_criacao)}
                      </div>
                    </div>

                    {isCarregandoEste ? (
                      <svg className="w-5 h-5 text-[#288C4E] animate-spin flex-shrink-0" viewBox="0 0 24 24" fill="none">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path>
                      </svg>
                    ) : (
                      <svg className="w-5 h-5 text-gray-400 flex-shrink-0" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                      </svg>
                    )}
                  </div>
                );
              })
            ) : (
              <div className="text-center py-12 bg-white border border-slate-100 rounded-2xl p-6 flex flex-col items-center gap-3">
                <div className="w-12 h-12 bg-slate-50 rounded-full flex items-center justify-center text-gray-300">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                </div>
                <span className="text-gray-500 font-bold text-[14px]">Nenhuma demanda encontrada</span>
                <p className="text-gray-400 text-[12px] max-w-[220px]">
                  {statusFiltro === 'Todos'
                    ? 'Você ainda não registrou nenhuma manifestação com este CPF.'
                    : `Não há demandas com o status "${statusFiltro}".`}
                </p>
                {statusFiltro === 'Todos' && (
                  <button
                    type="button"
                    onClick={() => navigate('/RegistrarDemanda')}
                    className="mt-2 text-[13px] font-bold text-white bg-[#288C4E] px-4 py-2 rounded-xl hover:bg-[#1f6d3d] transition-colors cursor-pointer"
                  >
                    Registrar primeira demanda
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="w-full bg-[#F4F9F5] border border-[#E8F3EB] rounded-2xl p-4 flex gap-3 items-center mt-5 mb-2">
            <div className="w-7 h-7 bg-white rounded-full flex items-center justify-center flex-shrink-0 text-[#288C4E] shadow-3xs">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M11.25 11.25l.041-.02a.75.75 0 011.063.852l-.708 2.836a.75.75 0 001.063.853l.041-.021M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9-3.75h.008v.008H12V8.25z" />
              </svg>
            </div>
            <p className="text-[12px] text-gray-500 leading-tight">
              <strong>Toque em uma demanda para ver os detalhes.</strong><br />Acompanhe o andamento oficial da sua manifestação.
            </p>
          </div>
        </div>

      </div>

      {/* Botão Flutuante de Nova Demanda */}
      <button 
        type="button"
        onClick={() => navigate('/RegistrarDemanda')}
        className="fixed bottom-6 right-6 w-14 h-14 bg-[#288C4E] text-white rounded-full shadow-lg flex items-center justify-center cursor-pointer active:scale-95 transition-all z-40 hover:bg-[#1f6d3d]"
        title="Registrar nova demanda"
      >
        <svg className="w-7 h-7" fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
        </svg>
      </button>

      {/* Modal / Bottom Sheet de Detalhes Reais com Histórico */}
      {selectedDemanda && (
        <div 
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedDemanda(null);
          }}
          className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-end justify-center z-50 p-0 sm:p-4"
        >
          <div 
            role="dialog"
            aria-modal="true"
            aria-labelledby="detalhe-modal-titulo"
            className="bg-white w-full max-w-[360px] rounded-t-3xl sm:rounded-2xl p-6 flex flex-col max-h-[85vh] shadow-xl overflow-y-auto overflow-x-hidden"
          >
            <div className="flex items-center justify-between mb-6 sticky top-0 bg-white pb-2 z-10">
              <div className="flex flex-col">
                <span className="text-[11px] text-gray-400 font-medium">Protocolo</span>
                <span id="detalhe-modal-titulo" className="text-[16px] font-black text-[#0B2341]">
                  {formataProtocolo(selectedDemanda.protocolo)}
                </span>
              </div>
              <button 
                type="button"
                aria-label="Fechar detalhes da demanda"
                onClick={() => setSelectedDemanda(null)} 
                className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-gray-500 font-bold text-[14px] cursor-pointer hover:bg-gray-200 focus:outline-none focus:ring-2 focus:ring-[#288C4E]"
              >
                ✕
              </button>
            </div>

            <div className="flex flex-col gap-5 pr-1">
              <div className="flex items-center justify-between bg-slate-50 p-3 rounded-xl border border-slate-100">
                <span className="text-[13px] font-bold text-[#0B2341]">Status Atual:</span>
                <span className={`text-[12px] font-bold px-3 py-1 rounded-full ${getStatusStyle(selectedDemanda.status, selectedDemanda.status_label).badge}`}>
                  {selectedDemanda.status_label || selectedDemanda.status}
                </span>
              </div>

              {selectedDemanda.setor ? (
                <div className="flex items-center justify-between bg-emerald-50/50 p-3 rounded-xl border border-emerald-100">
                  <span className="text-[12px] font-bold text-[#0B2341]">Setor Responsável:</span>
                  <span className="text-[12px] font-bold text-[#288C4E]">
                    {selectedDemanda.setor}
                  </span>
                </div>
              ) : (
                <div className="flex items-center justify-between bg-slate-50 p-3 rounded-xl border border-slate-100">
                  <span className="text-[12px] font-bold text-[#0B2341]">Setor Responsável:</span>
                  <span className="text-[12px] font-medium text-slate-500 italic">
                    Aguardando triagem
                  </span>
                </div>
              )}

              <div className="flex flex-col gap-1">
                <span className="text-[12px] font-bold text-gray-400">Detalhamento do problema</span>
                <p className="text-[14px] text-slate-700 leading-relaxed bg-slate-50/50 p-3 rounded-xl border border-slate-100">
                  {selectedDemanda.descricao}
                </p>
              </div>

              <div className="flex flex-col gap-1">
                <span className="text-[12px] font-bold text-gray-400">Localização informada</span>
                <div className="flex flex-col gap-1 text-[13px] text-slate-700 bg-slate-50/50 p-3 rounded-xl border border-slate-100">
                  <div className="flex items-start gap-2">
                    <svg className="w-4 h-4 text-gray-400 mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z" />
                    </svg>
                    <span>{selectedDemanda.endereco || 'Endereço não informado'}</span>
                  </div>
                  {typeof selectedDemanda.latitude === 'number' && typeof selectedDemanda.longitude === 'number' && (
                    <div className="pl-6 text-[11px] text-gray-400 font-mono">
                      Coordenadas: {selectedDemanda.latitude.toFixed(5)}, {selectedDemanda.longitude.toFixed(5)}
                      {typeof selectedDemanda.accuracy === 'number' ? ` (±${Math.round(selectedDemanda.accuracy)}m)` : ''}
                    </div>
                  )}
                </div>
              </div>

              {selectedDemanda.fotoUrl && (
                <div className="flex flex-col gap-1">
                  <span className="text-[12px] font-bold text-gray-400">Foto enviada</span>
                  <div className="rounded-xl overflow-hidden border border-slate-100">
                    <img 
                      src={selectedDemanda.fotoUrl} 
                      alt="Anexo da demanda" 
                      className="w-full h-44 object-cover" 
                    />
                  </div>
                </div>
              )}

              {/* Linha do Tempo Real */}
              <div className="flex flex-col gap-2.5 mt-1">
                <span className="text-[13px] font-bold text-[#0B2341]">Histórico de Atualizações</span>
                <div className="flex flex-col gap-4 relative pl-3 before:content-[''] before:absolute before:left-[4px] before:top-2 before:bottom-2 before:w-[1.5px] before:bg-slate-200">
                  {selectedDemanda.historico && selectedDemanda.historico.length > 0 ? (
                    selectedDemanda.historico.map((att, idx) => (
                      <div key={att.id || idx} className="flex flex-col gap-0.5 relative">
                        <div className={`absolute -left-[12.5px] top-1.5 w-2 h-2 rounded-full border bg-white ${idx === selectedDemanda.historico.length - 1 ? 'border-emerald-500 ring-2 ring-emerald-100' : 'border-slate-300'}`}></div>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] text-gray-400 font-medium">{formataData(att.data)}</span>
                          <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                            {att.autor_nome || att.autor_tipo}
                          </span>
                        </div>
                        <h4 className="text-[13px] font-bold text-[#0B2341] leading-snug">{att.titulo}</h4>
                        <p className="text-[12px] text-slate-500 leading-normal">{att.descricao}</p>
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
                className="w-full bg-[#288C4E] text-white font-bold h-[50px] rounded-xl shadow-sm mt-4 active:bg-[#1f6d3d] transition-colors cursor-pointer"
              >
                Fechar detalhes
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
