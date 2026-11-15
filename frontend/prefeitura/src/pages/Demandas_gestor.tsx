import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Layout } from '../Layout';
import { apiFetch } from '../services/sessao';

export interface Demanda {
  id: string;
  protocolo: string;
  titulo: string;
  categoria: string;
  bairro: string;
  data: string;
  hora?: string;
  status: 'Pendente' | 'Em andamento' | 'Resolvida';
  prioridade: 'Alta' | 'Média' | 'Baixa';
  descricao: string;
  setorResponsavel: string;
  prazoResposta: string;
  responsavel: string;
  anexos: string[];
  historico: Array<{
    dataHora: string;
    autor: string;
    descricao: string;
  }>;
  comentarios: Array<{
    id: string;
    autor: string;
    dataHora: string;
    texto: string;
  }>;
}

export const Demandas_gestor: React.FC = () => {
  const navigate = useNavigate();

  const [busca, setBusca] = useState('');
  const [statusFiltro, setStatusFiltro] = useState('');
  const [setorFiltro, setSetorFiltro] = useState('Saúde');
  const [dataInicio, setDataInicio] = useState('');
  const [dataFim, setDataFim] = useState('');
  const [ordenacao, setOrdenacao] = useState<'mais_recentes' | 'mais_antigos'>('mais_recentes');
  const [mostrarPainelFiltros, setMostrarPainelFiltros] = useState(false);

  const [paginaAtual, setPaginaAtual] = useState(1);
  const [limite] = useState(20);

  const [novoComentario, setNovoComentario] = useState('');

  const [demandas, setDemandas] = useState<Demanda[]>([
    {
      id: '1',
      protocolo: '#2024-1258',
      titulo: 'Falta de medicamento na UBS Central',
      categoria: 'Medicamentos',
      bairro: 'Centro',
      data: '20/05/2024',
      hora: '10:30',
      status: 'Pendente',
      prioridade: 'Alta',
      descricao:
        'Pacientes da UBS Central relatam a falta constante do medicamento Losartana 50mg. Isso tem prejudicado o tratamento de hipertensão dos pacientes.',
      setorResponsavel: 'Saúde',
      prazoResposta: '27/05/2024',
      responsavel: 'João da Silva',
      anexos: [
        'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=300&auto=format&fit=crop&q=60',
        'https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?w=300&auto=format&fit=crop&q=60'
      ],
      historico: [
        { dataHora: '20/05/2024 - 10:30', autor: 'Cidadão', descricao: 'Demanda criada pelo cidadão via aplicativo.' },
        { dataHora: '20/05/2024 - 11:15', autor: 'Sistema', descricao: 'Demanda encaminhada para o setor de Saúde.' },
        { dataHora: '20/05/2024 - 14:20', autor: 'João da Silva', descricao: 'Demanda recebida pelo responsável do setor.' }
      ],
      comentarios: [
        {
          id: 'c1',
          autor: 'João da Silva',
          dataHora: '20/05/2024 - 14:20',
          texto: 'Já entramos em contato com o almoxarifado. A previsão de entrega é até 27/05.'
        }
      ]
    },
    {
      id: '2',
      protocolo: '#2024-1257',
      titulo: 'Demora no atendimento da UBS',
      categoria: 'Atendimento',
      bairro: 'São Pedro',
      data: '19/05/2024',
      hora: '09:15',
      status: 'Em andamento',
      prioridade: 'Média',
      descricao: 'Longas filas de espera antes da abertura dos portões na UBS São Pedro.',
      setorResponsavel: 'Saúde',
      prazoResposta: '25/05/2024',
      responsavel: 'João da Silva',
      anexos: [],
      historico: [{ dataHora: '19/05/2024 - 09:15', autor: 'Cidadão', descricao: 'Demanda aberta no aplicativo.' }],
      comentarios: []
    },
    {
      id: '3',
      protocolo: '#2024-1256',
      titulo: 'Solicitação de vacinação domiciliar',
      categoria: 'Vacinação',
      bairro: 'Vila Nova',
      data: '18/05/2024',
      hora: '14:00',
      status: 'Em andamento',
      prioridade: 'Alta',
      descricao: 'Paciente acamado necessita de vacinação contra a gripe em domicílio.',
      setorResponsavel: 'Saúde',
      prazoResposta: '24/05/2024',
      responsavel: 'João da Silva',
      anexos: [],
      historico: [],
      comentarios: []
    },
    {
      id: '4',
      protocolo: '#2024-1255',
      titulo: 'Falta de médico no posto',
      categoria: 'Atendimento',
      bairro: 'Vila Nova',
      data: '18/05/2024',
      hora: '11:20',
      status: 'Em andamento',
      prioridade: 'Alta',
      descricao: 'Ausência de clínico geral no turno matutino.',
      setorResponsavel: 'Saúde',
      prazoResposta: '23/05/2024',
      responsavel: 'João da Silva',
      anexos: [],
      historico: [],
      comentarios: []
    },
    {
      id: '5',
      protocolo: '#2024-1254',
      titulo: 'Melhoria na estrutura da UBS',
      categoria: 'Infraestrutura',
      bairro: 'Jardim América',
      data: '17/05/2024',
      hora: '16:45',
      status: 'Resolvida',
      prioridade: 'Baixa',
      descricao: 'Conserto da porta da sala de triagem concluído com sucesso.',
      setorResponsavel: 'Saúde',
      prazoResposta: '20/05/2024',
      responsavel: 'João da Silva',
      anexos: [],
      historico: [],
      comentarios: []
    }
  ]);

  const [demandaSelecionada, setDemandaSelecionada] = useState<Demanda>(demandas[2] || demandas[0]);

  useEffect(() => {
    const fetchDemandasFromApi = async () => {
      try {
        const queryParams = new URLSearchParams();
        if (statusFiltro) queryParams.append('status', statusFiltro);
        if (setorFiltro) queryParams.append('setor', setorFiltro);
        if (dataInicio) queryParams.append('dataInicio', dataInicio);
        if (dataFim) queryParams.append('dataFim', dataFim);
        queryParams.append('limite', limite.toString());

        const response = await apiFetch(`/api/admin/demandas?${queryParams.toString()}`);
        if (response.ok) {
          const data = await response.json();
          if (Array.isArray(data) && data.length > 0) {
            setDemandas(data);
            setDemandaSelecionada(data[0]);
          }
        }
      } catch (error) {
        console.log('Utilizando mock de dados para demandas.');
      }
    };

    fetchDemandasFromApi();
  }, [statusFiltro, setorFiltro, dataInicio, dataFim, limite]);

  const demandasFiltradas = demandas.filter((item) => {
    const matchBusca =
      item.titulo.toLowerCase().includes(busca.toLowerCase()) ||
      item.protocolo.toLowerCase().includes(busca.toLowerCase()) ||
      item.bairro.toLowerCase().includes(busca.toLowerCase());

    const matchStatus = !statusFiltro || item.status.toLowerCase() === statusFiltro.toLowerCase();
    const matchSetor = !setorFiltro || item.setorResponsavel.toLowerCase().includes(setorFiltro.toLowerCase());

    return matchBusca && matchStatus && matchSetor;
  });

  const handleAdicionarComentario = () => {
    if (!novoComentario.trim()) return;

    const comentarioObj = {
      id: Date.now().toString(),
      autor: 'João da Silva',
      dataHora: `${new Date().toLocaleDateString('pt-BR')} - ${new Date().toLocaleTimeString('pt-BR', {
        hour: '2-digit',
        minute: '2-digit'
      })}`,
      texto: novoComentario
    };

    const demandaAtualizada = {
      ...demandaSelecionada,
      comentarios: [...demandaSelecionada.comentarios, comentarioObj]
    };

    setDemandaSelecionada(demandaAtualizada);
    setDemandas((prev) => prev.map((d) => (d.id === demandaAtualizada.id ? demandaAtualizada : d)));
    setNovoComentario('');
  };

  const handleAlterarStatus = (novoStatus: 'Pendente' | 'Em andamento' | 'Resolvida') => {
    const demandaAtualizada = {
      ...demandaSelecionada,
      status: novoStatus
    };

    setDemandaSelecionada(demandaAtualizada);
    setDemandas((prev) => prev.map((d) => (d.id === demandaAtualizada.id ? demandaAtualizada : d)));
  };

  const renderBadgeStatus = (status: Demanda['status']) => {
    switch (status) {
      case 'Pendente':
        return 'bg-[#fef3c7] text-[#d97706] border-[#fde68a]';
      case 'Em andamento':
        return 'bg-[#e0f2fe] text-[#0284c7] border-[#93c5fd]';
      case 'Resolvida':
        return 'bg-[#dcfce7] text-[#16a34a] border-[#86efac]';
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  const renderBadgePrioridade = (prioridade: Demanda['prioridade']) => {
    switch (prioridade) {
      case 'Alta':
        return 'bg-[#ffe4e6] text-[#e11d48] border-[#fecdd3]';
      case 'Média':
        return 'bg-[#fef3c7] text-[#d97706] border-[#fde68a]';
      case 'Baixa':
        return 'bg-[#dcfce7] text-[#16a34a] border-[#86efac]';
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  return (
    <Layout>
      <div className="space-y-5 font-sans">
        {/* CABEÇALHO */}
        <header className="flex justify-between items-center bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <div>
            <h1 className="text-2xl font-black text-slate-900 flex items-center gap-2">
              Demandas do setor: <span className="text-[#22c55e]">Saúde</span>
            </h1>
            <p className="text-xs font-medium text-slate-500">Gerencie as demandas da sua área</p>
          </div>

          <div className="flex items-center gap-6">
            <div className="relative cursor-pointer">
              <div className="p-2 bg-slate-100 rounded-full text-slate-600 hover:bg-slate-200 transition-colors">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                </svg>
              </div>
              <span className="absolute -top-1 -right-1 bg-green-500 text-white text-[10px] font-black rounded-full w-4 h-4 flex items-center justify-center border-2 border-white">
                3
              </span>
            </div>

            <div 
              onClick={() => navigate('/perfil-gestor')}
              className="flex items-center gap-3 border-l border-slate-200 pl-6 cursor-pointer hover:opacity-80 transition-opacity"
            >
              <div className="w-9 h-9 rounded-full bg-slate-200 flex items-center justify-center text-slate-600 font-bold">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                </svg>
              </div>
              <div className="text-left">
                <p className="text-xs font-bold text-slate-900">João da Silva</p>
                <p className="text-[11px] font-medium text-slate-500">Setor da Saúde</p>
              </div>
              <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
              </svg>
            </div>
          </div>
        </header>

        {/* ESTRUTURA PRINCIPAL */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          
          {/* COLUNA DA ESQUERDA (CARDS) */}
          <div className="lg:col-span-5 space-y-3">
            
            {/* Pesquisa e Filtro */}
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <input
                  type="text"
                  placeholder="Buscar demanda..."
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-xl px-4 py-2 text-xs text-slate-800 placeholder-slate-400 outline-none focus:ring-2 focus:ring-green-500 pr-9 font-medium"
                />
                <svg className="w-4 h-4 text-slate-500 absolute right-3 top-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </div>

              <button
                onClick={() => setMostrarPainelFiltros(!mostrarPainelFiltros)}
                className="bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-colors shadow-sm"
              >
                <svg className="w-4 h-4 text-slate-700" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
                </svg>
                <span>Filtros</span>
              </button>
            </div>

            {/* Painel Expansível de Filtros */}
            {mostrarPainelFiltros && (
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-700 font-bold mb-1">Status</label>
                    <select
                      value={statusFiltro}
                      onChange={(e) => setStatusFiltro(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-300 rounded-lg p-2 text-slate-800 outline-none font-medium"
                    >
                      <option value="">Todos</option>
                      <option value="Pendente">Pendente</option>
                      <option value="Em andamento">Em andamento</option>
                      <option value="Resolvida">Resolvida</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-slate-700 font-bold mb-1">Setor</label>
                    <select
                      value={setorFiltro}
                      onChange={(e) => setSetorFiltro(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-300 rounded-lg p-2 text-slate-800 outline-none font-medium"
                    >
                      <option value="Saúde">Saúde</option>
                      <option value="Educação">Educação</option>
                      <option value="Infraestrutura">Infraestrutura</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-700 font-bold mb-1">Data Início</label>
                    <input
                      type="date"
                      value={dataInicio}
                      onChange={(e) => setDataInicio(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-300 rounded-lg p-1.5 text-slate-800 outline-none font-medium"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 font-bold mb-1">Data Fim</label>
                    <input
                      type="date"
                      value={dataFim}
                      onChange={(e) => setDataFim(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-300 rounded-lg p-1.5 text-slate-800 outline-none font-medium"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Contador e Ordenação */}
            <div className="flex items-center justify-between text-xs text-slate-600 font-semibold px-1">
              <span>Total de {demandasFiltradas.length} demandas</span>
              <div className="flex items-center gap-1">
                <span className="text-slate-500 font-medium">Ordenar por:</span>
                <select
                  value={ordenacao}
                  onChange={(e) => setOrdenacao(e.target.value as any)}
                  className="bg-transparent font-black text-slate-900 outline-none cursor-pointer"
                >
                  <option value="mais_recentes">Mais recentes</option>
                  <option value="mais_antigos">Mais antigos</option>
                </select>
              </div>
            </div>

            {/* LISTA COMPACTA COM CORES VIVAS */}
            <div className="space-y-2.5 max-h-[610px] overflow-y-auto pr-1">
              {demandasFiltradas.map((item) => {
                const isSelected = demandaSelecionada.id === item.id;
                return (
                  <div
                    key={item.id}
                    onClick={() => setDemandaSelecionada(item)}
                    className={`p-3.5 rounded-xl border transition-all cursor-pointer relative ${
                      isSelected
                        ? 'bg-[#f0fdf4] border-2 border-[#22c55e] shadow-sm'
                        : 'bg-white border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex justify-between items-start mb-1.5">
                      <span className="font-extrabold text-[#059669] text-xs tracking-tight">{item.protocolo}</span>
                      <span className={`px-2.5 py-0.5 rounded-md text-[11px] font-bold border ${renderBadgeStatus(item.status)}`}>
                        {item.status}
                      </span>
                    </div>

                    <h4 className="font-black text-slate-900 text-xs mb-2.5 leading-snug line-clamp-1">{item.titulo}</h4>

                    <div className="flex items-center justify-between text-[11px] text-slate-500 font-medium">
                      <div className="flex items-center gap-3">
                        <span className="flex items-center gap-1">
                          <svg className="w-3.5 h-3.5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                            <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                          </svg>
                          {item.bairro}
                        </span>
                        <span className="flex items-center gap-1">
                          <svg className="w-3.5 h-3.5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                          </svg>
                          {item.data}
                        </span>
                      </div>

                      <span className={`px-2.5 py-0.5 rounded-md text-[10px] font-bold border ${renderBadgePrioridade(item.prioridade)}`}>
                        {item.prioridade}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Paginação */}
            <div className="flex items-center justify-center gap-1 pt-1">
              <button
                onClick={() => setPaginaAtual((p) => Math.max(p - 1, 1))}
                className="w-7 h-7 flex items-center justify-center border border-slate-200 rounded text-xs text-slate-600 hover:bg-slate-50 font-bold"
              >
                &lt;
              </button>
              {[1, 2, 3, 4, 5].map((num) => (
                <button
                  key={num}
                  onClick={() => setPaginaAtual(num)}
                  className={`w-7 h-7 flex items-center justify-center rounded text-xs font-black ${
                    paginaAtual === num ? 'bg-[#22c55e] text-white' : 'border border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {num}
                </button>
              ))}
              <button
                onClick={() => setPaginaAtual((p) => Math.min(p + 1, 5))}
                className="w-7 h-7 flex items-center justify-center border border-slate-200 rounded text-xs text-slate-600 hover:bg-slate-50 font-bold"
              >
                &gt;
              </button>
            </div>
          </div>

          {/* COLUNA DA DIREITA (DETALHES) */}
          <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-6 shadow-sm flex flex-col justify-between space-y-5">
            
            <div className="space-y-4">
              {/* Voltar / Protocolo / Imprimir */}
              <div className="flex items-center justify-between text-xs border-b border-slate-100 pb-3">
                <button
                  onClick={() => navigate('/home-gestor')}
                  className="text-[#1d4ed8] hover:text-blue-800 font-extrabold flex items-center gap-1.5 transition-colors"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2.5">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                  </svg>
                  <span>Voltar para a lista</span>
                </button>

                <div className="flex items-center gap-4">
                  <span className="font-bold text-slate-700">
                    Protocolo: <span className="text-[#059669] font-black">{demandaSelecionada.protocolo}</span>
                  </span>
                  <button
                    onClick={() => window.print()}
                    className="border border-slate-300 hover:bg-slate-50 text-slate-800 px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 transition-colors shadow-sm"
                  >
                    <svg className="w-3.5 h-3.5 text-slate-700" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                    </svg>
                    <span>Imprimir</span>
                  </button>
                </div>
              </div>

              {/* Título Principal */}
              <div className="space-y-2">
                <h2 className="text-xl font-black text-slate-900 tracking-tight">{demandaSelecionada.titulo}</h2>
                <div className="flex items-center gap-4 text-xs text-slate-500 font-medium">
                  <span className="flex items-center gap-1">
                    <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                    {demandaSelecionada.bairro}
                  </span>
                  <span className="flex items-center gap-1">
                    <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                    {demandaSelecionada.data} {demandaSelecionada.hora ? `- ${demandaSelecionada.hora}` : ''}
                  </span>
                  <span className={`px-3 py-1 rounded-md text-xs font-extrabold border ${renderBadgePrioridade(demandaSelecionada.prioridade)}`}>
                    {demandaSelecionada.prioridade} prioridade
                  </span>
                </div>
              </div>

              {/* Descrição em Caixa Destacada */}
              <p className="text-xs text-slate-700 leading-relaxed bg-slate-50/80 p-4 rounded-xl border border-slate-200/80 font-medium">
                {demandaSelecionada.descricao}
              </p>

              {/* Grid 2 colunas: Informações e Anexos */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                
                <div className="border border-slate-200 rounded-xl p-4 space-y-2.5 text-xs">
                  <h3 className="font-extrabold text-slate-900 border-b border-slate-100 pb-2">Informações gerais</h3>
                  <div className="flex justify-between py-0.5">
                    <span className="text-slate-500 font-medium">Setor responsável</span>
                    <span className="font-bold text-slate-900">{demandaSelecionada.setorResponsavel}</span>
                  </div>
                  <div className="flex justify-between py-0.5">
                    <span className="text-slate-500 font-medium">Categoria</span>
                    <span className="font-bold text-slate-900">{demandaSelecionada.categoria}</span>
                  </div>
                  <div className="flex justify-between py-0.5 items-center">
                    <span className="text-slate-500 font-medium">Situação atual</span>
                    <span className={`px-2.5 py-0.5 rounded-md text-[11px] font-bold border ${renderBadgeStatus(demandaSelecionada.status)}`}>
                      {demandaSelecionada.status}
                    </span>
                  </div>
                  <div className="flex justify-between py-0.5">
                    <span className="text-slate-500 font-medium">Prazo para resposta</span>
                    <span className="font-bold text-slate-900">{demandaSelecionada.prazoResposta}</span>
                  </div>
                  <div className="flex justify-between py-0.5">
                    <span className="text-slate-500 font-medium">Responsável</span>
                    <span className="font-bold text-slate-900">{demandaSelecionada.responsavel}</span>
                  </div>
                </div>

                <div className="border border-slate-200 rounded-xl p-4 flex flex-col justify-between space-y-3 text-xs">
                  <h3 className="font-extrabold text-slate-900 border-b border-slate-100 pb-2">
                    Anexos ({demandaSelecionada.anexos.length})
                  </h3>

                  {demandaSelecionada.anexos.length > 0 ? (
                    <div className="grid grid-cols-2 gap-2">
                      {demandaSelecionada.anexos.map((imgUrl, i) => (
                        <img
                          key={i}
                          src={imgUrl}
                          alt="Anexo"
                          className="w-full h-20 object-cover rounded-lg border border-slate-200"
                        />
                      ))}
                    </div>
                  ) : (
                    <p className="text-slate-400 font-medium text-center py-4">Nenhum anexo enviado.</p>
                  )}

                  <button className="w-full border border-slate-300 hover:bg-slate-50 text-slate-800 py-2 rounded-lg font-bold text-xs transition-colors shadow-sm">
                    Ver todos os anexos
                  </button>
                </div>
              </div>

              {/* Grid 2 colunas: Histórico e Comentários */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                
                <div className="border border-slate-200 rounded-xl p-4 space-y-3 text-xs">
                  <h3 className="font-extrabold text-slate-900 border-b border-slate-100 pb-2">Histórico de atualizações</h3>
                  
                  <div className="space-y-3 max-h-48 overflow-y-auto pr-1">
                    {demandaSelecionada.historico.map((h, i) => (
                      <div key={i} className="flex gap-2 relative">
                        <div className="w-2 h-2 rounded-full bg-slate-500 mt-1 flex-shrink-0"></div>
                        <div>
                          <p className="font-black text-slate-900">{h.dataHora}</p>
                          <p className="text-[11px] font-bold text-slate-600">{h.autor}</p>
                          <p className="text-[11px] text-slate-600 mt-0.5 font-medium">{h.descricao}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="border border-slate-200 rounded-xl p-4 space-y-3 text-xs flex flex-col justify-between">
                  <h3 className="font-extrabold text-slate-900 border-b border-slate-100 pb-2">Comentários internos</h3>

                  <div className="space-y-2">
                    <textarea
                      rows={2}
                      placeholder="Escreva um comentário..."
                      value={novoComentario}
                      onChange={(e) => setNovoComentario(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-300 rounded-lg p-2.5 text-xs text-slate-900 placeholder-slate-400 font-medium outline-none focus:ring-2 focus:ring-green-500 resize-none"
                    />
                    <button
                      onClick={handleAdicionarComentario}
                      className="w-full bg-[#22c55e] hover:bg-emerald-600 text-white font-black py-2 rounded-lg transition-colors shadow-sm"
                    >
                      Adicionar comentário
                    </button>
                  </div>

                  <div className="space-y-2 max-h-28 overflow-y-auto pt-2 border-t border-slate-100">
                    {demandaSelecionada.comentarios.map((c) => (
                      <div key={c.id} className="bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                        <div className="flex justify-between items-center text-[10px] text-slate-600 font-black mb-1">
                          <span>{c.autor}</span>
                          <span>{c.dataHora}</span>
                        </div>
                        <p className="text-[11px] text-slate-800 font-medium">{c.texto}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* BOTÕES INFERIORES COM CORES FORTES */}
            <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
              <button className="border border-slate-300 hover:bg-slate-50 text-slate-800 px-4 py-2 rounded-lg font-bold flex items-center gap-1.5 transition-colors shadow-sm">
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 210.3H3v-3.572L16.732 3.732z" />
                </svg>
                <span>Editar</span>
              </button>

              <button
                onClick={() => handleAlterarStatus('Em andamento')}
                className="bg-[#22c55e] hover:bg-emerald-600 text-white px-5 py-2 rounded-lg font-black flex items-center gap-1.5 transition-colors shadow-sm"
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2.5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
                <span>Aprovar</span>
              </button>

              <button
                onClick={() => handleAlterarStatus('Em andamento')}
                className="bg-[#0f172a] hover:bg-slate-800 text-white px-4 py-2 rounded-lg font-black flex items-center gap-1.5 transition-colors shadow-sm"
              >
                <span>Alterar status</span>
              </button>

              <button
                onClick={() => handleAlterarStatus('Resolvida')}
                className="bg-[#7e22ce] hover:bg-purple-800 text-white px-4 py-2 rounded-lg font-black flex items-center gap-1.5 transition-colors shadow-sm"
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2.5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
                <span>Marcar como concluída</span>
              </button>

              <button className="border border-slate-300 hover:bg-slate-50 text-slate-800 px-4 py-2 rounded-lg font-bold flex items-center gap-1.5 transition-colors shadow-sm">
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M14 5l7 7m0 0l-7 7m7-7H3" />
                </svg>
                <span>Encaminhar</span>
              </button>
            </div>

          </div>
        </div>
      </div>
    </Layout>
  );
};

export default Demandas_gestor;