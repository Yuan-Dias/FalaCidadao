import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Layout } from '../Layout';
import { apiFetch } from '../services/sessao';

interface DashboardData {
  totalDemandas?: number;
  pendentes?: number;
  resolvidas?: number;
  emAndamento?: number;
}

interface Demanda {
  protocolo: string;
  titulo: string;
  categoria: string;
  bairro: string;
  data: string;
  status: 'Pendente' | 'Em andamento' | 'Resolvida';
  prioridade: 'Alta' | 'Média' | 'Baixa';
}

export const Home_gestor: React.FC = () => {
  const navigate = useNavigate();
  const [dashboardData, setDashboardData] = useState<DashboardData>({
    totalDemandas: 128,
    pendentes: 34,
    resolvidas: 72,
    emAndamento: 22
  });

  // Estados dos Filtros
  const [setorFiltro, setSetorFiltro] = useState('Todos');
  const [dataInicio, setDataInicio] = useState('');
  const [dataFim, setDataFim] = useState('');

  // Filtros aplicados para a tabela
  const [filtrosAtivos, setFiltrosAtivos] = useState({
    setor: 'Todos',
    inicio: '',
    fim: ''
  });

  const [paginaAtual, setPaginaAtual] = useState(1);
  const [itensPorPagina, setItensPorPagina] = useState(5);

  useEffect(() => {
    const fetchDashboard = async () => {
      try {
        const response = await apiFetch('/api/admin/dashboard');
        if (response.ok) {
          const data = await response.json();
          setDashboardData(data);
        }
      } catch (error) {
        console.error(error);
      }
    };
    fetchDashboard();
  }, []);

  const demandas: Demanda[] = [
    {
      protocolo: '#2024-1258',
      titulo: 'Falta de medicamento na UBS Central',
      categoria: 'Saúde',
      bairro: 'Centro',
      data: '20/05/2024',
      status: 'Pendente',
      prioridade: 'Alta'
    },
    {
      protocolo: '#2024-1257',
      titulo: 'Demora no atendimento da UBS',
      categoria: 'Saúde',
      bairro: 'São Pedro',
      data: '19/05/2024',
      status: 'Em andamento',
      prioridade: 'Média'
    },
    {
      protocolo: '#2024-1256',
      titulo: 'Solicitação de vacinação domiciliar',
      categoria: 'Saúde',
      bairro: 'Vila Nova',
      data: '18/05/2024',
      status: 'Pendente',
      prioridade: 'Alta'
    },
    {
      protocolo: '#2024-1254',
      titulo: 'Melhoria na estrutura da UBS',
      categoria: 'Saúde',
      bairro: 'Jardim América',
      data: '17/05/2024',
      status: 'Resolvida',
      prioridade: 'Baixa'
    }
  ];

  const handleAplicarFiltros = () => {
    setFiltrosAtivos({
      setor: setorFiltro,
      inicio: dataInicio,
      fim: dataFim
    });
  };

  const handleLimparFiltros = () => {
    setSetorFiltro('Todos');
    setDataInicio('');
    setDataFim('');
    setFiltrosAtivos({
      setor: 'Todos',
      inicio: '',
      fim: ''
    });
  };

  // Lógica de filtragem da tabela
  const demandasFiltradas = demandas.filter((item) => {
    const matchSetor =
      filtrosAtivos.setor === 'Todos' ||
      item.categoria.toLowerCase().includes(filtrosAtivos.setor.toLowerCase());

    let matchData = true;
    if (filtrosAtivos.inicio || filtrosAtivos.fim) {
      const [dia, mes, ano] = item.data.split('/');
      const itemDataObj = new Date(`${ano}-${mes}-${dia}`);

      if (filtrosAtivos.inicio) {
        matchData = matchData && itemDataObj >= new Date(filtrosAtivos.inicio);
      }
      if (filtrosAtivos.fim) {
        matchData = matchData && itemDataObj <= new Date(filtrosAtivos.fim);
      }
    }

    return matchSetor && matchData;
  });

  return (
    <Layout>
      <div className="space-y-6">
        {/* Cabeçalho superior da página */}
        <header className="flex justify-between items-center bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Bem-vindo, Gestor!</h1>
            <p className="text-sm text-slate-500">Visão geral das demandas do seu setor</p>
          </div>

          <div className="flex items-center gap-6">
            <div className="relative cursor-pointer">
              <div className="p-2 bg-slate-100 rounded-full text-slate-600 hover:bg-slate-200 transition-colors">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                </svg>
              </div>
              <span className="absolute -top-1 -right-1 bg-green-500 text-white text-xs font-bold rounded-full w-5 h-5 flex items-center justify-center border-2 border-white">
                3
              </span>
            </div>

            <div className="flex items-center gap-3 border-l border-slate-200 pl-6 cursor-pointer">
              <div className="w-10 h-10 rounded-full bg-slate-200 flex items-center justify-center text-slate-600 font-bold">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                </svg>
              </div>
              <div className="text-left">
                <p className="text-sm font-semibold text-slate-800">Marcos Souza</p>
                <p className="text-xs text-slate-500">Secretaria de Governo</p>
              </div>
              <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
              </svg>
            </div>
          </div>
        </header>

        {/* Cards de Resumo - ÍCONES COM FUNDO SÓLIDO E ÍCONE BRANCO */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          <div className="bg-white p-5 rounded-xl border border-slate-200 flex items-center gap-4 shadow-sm">
            <div className="w-12 h-12 rounded-full bg-blue-600 flex items-center justify-center text-white flex-shrink-0 shadow-sm">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <div>
              <span className="text-3xl font-extrabold text-slate-900">
                {dashboardData.totalDemandas ?? 128}
              </span>
              <p className="text-xs font-bold text-slate-700">Total de demandas</p>
              <p className="text-xs text-slate-400">Todos os setores</p>
            </div>
          </div>

          <div className="bg-white p-5 rounded-xl border border-slate-200 flex items-center gap-4 shadow-sm">
            <div className="w-12 h-12 rounded-full bg-amber-500 flex items-center justify-center text-white flex-shrink-0 shadow-sm">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div>
              <span className="text-3xl font-extrabold text-slate-900">
                {dashboardData.pendentes ?? 34}
              </span>
              <p className="text-xs font-bold text-slate-700">Pendentes</p>
              <p className="text-xs text-slate-400">Aguardando análise</p>
            </div>
          </div>

          <div className="bg-white p-5 rounded-xl border border-slate-200 flex items-center gap-4 shadow-sm">
            <div className="w-12 h-12 rounded-full bg-emerald-600 flex items-center justify-center text-white flex-shrink-0 shadow-sm">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div>
              <span className="text-3xl font-extrabold text-slate-900">
                {dashboardData.resolvidas ?? 72}
              </span>
              <p className="text-xs font-bold text-slate-700">Resolvidas</p>
              <p className="text-xs text-slate-400">Concluídas</p>
            </div>
          </div>

          <div className="bg-white p-5 rounded-xl border border-slate-200 flex items-center gap-4 shadow-sm">
            <div className="w-12 h-12 rounded-full bg-sky-500 flex items-center justify-center text-white flex-shrink-0 shadow-sm">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
            </div>
            <div>
              <span className="text-3xl font-extrabold text-slate-900">
                {dashboardData.emAndamento ?? 22}
              </span>
              <p className="text-xs font-bold text-slate-700">Em andamento</p>
              <p className="text-xs text-slate-400">Em execução</p>
            </div>
          </div>
        </div>

        {/* Gráficos e Métricas */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between">
            <h3 className="text-sm font-bold text-slate-800 mb-4">Demandas por setor</h3>
            <div className="flex items-center justify-between gap-4">
              <div className="w-32 h-32 rounded-full relative flex items-center justify-center flex-shrink-0"
                   style={{
                     background: 'conic-gradient(#38bdf8 0% 35%, #a855f7 35% 60%, #f97316 60% 83%, #ec4899 83% 92%, #e11d48 92% 96%, #22c55e 96% 100%)',
                     borderRadius: '50%'
                   }}>
                <div className="w-20 h-20 bg-white rounded-full"></div>
              </div>
              <div className="space-y-1.5 text-xs w-full">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-sky-400 flex-shrink-0"></span>
                  <span className="text-slate-600 font-medium">Saúde</span>
                  <span className="font-bold ml-auto text-slate-800">46 (35%)</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-purple-500 flex-shrink-0"></span>
                  <span className="text-slate-600 font-medium">Educação</span>
                  <span className="font-bold ml-auto text-slate-800">34 (25%)</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-orange-500 flex-shrink-0"></span>
                  <span className="text-slate-600 font-medium">Infraestrutura</span>
                  <span className="font-bold ml-auto text-slate-800">30 (23%)</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-pink-500 flex-shrink-0"></span>
                  <span className="text-slate-600 font-medium">Transporte</span>
                  <span className="font-bold ml-auto text-slate-800">22 (15%)</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-600 flex-shrink-0"></span>
                  <span className="text-slate-600 font-medium">Lazer</span>
                  <span className="font-bold ml-auto text-slate-800">13 (9%)</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 flex-shrink-0"></span>
                  <span className="text-slate-600 font-medium">Cultura</span>
                  <span className="font-bold ml-auto text-slate-800">10 (7%)</span>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between">
            <h3 className="text-sm font-bold text-slate-800 mb-4">Demandas por status</h3>
            <div className="flex items-center justify-between gap-4">
              <div className="w-32 h-32 rounded-full relative flex items-center justify-center flex-shrink-0"
                   style={{
                     background: 'conic-gradient(#a855f7 0% 37%, #ec4899 37% 55%, #f43f5e 55% 100%)',
                     borderRadius: '50%'
                   }}>
                <div className="w-20 h-20 bg-white rounded-full"></div>
              </div>
              <div className="space-y-3 text-xs w-full">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-purple-500 flex-shrink-0"></span>
                  <span className="text-slate-600 font-medium">Pendentes</span>
                  <span className="font-bold ml-auto text-slate-800">35 (37%)</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-pink-500 flex-shrink-0"></span>
                  <span className="text-slate-600 font-medium">Em andamento</span>
                  <span className="font-bold ml-auto text-slate-800">12 (18%)</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500 flex-shrink-0"></span>
                  <span className="text-slate-600 font-medium">Resolvidas</span>
                  <span className="font-bold ml-auto text-slate-800">40 (45%)</span>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between">
            <h3 className="text-sm font-bold text-slate-800 mb-2">Bairros com mais demandas</h3>
            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="w-24 text-slate-600 font-medium">Centro</span>
                <div className="flex-1 bg-slate-100 h-2 rounded-full overflow-hidden">
                  <div className="bg-emerald-500 h-full rounded-full w-[85%]"></div>
                </div>
                <span className="font-bold text-slate-800 w-4 text-right">28</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="w-24 text-slate-600 font-medium">São Pedro</span>
                <div className="flex-1 bg-slate-100 h-2 rounded-full overflow-hidden">
                  <div className="bg-emerald-500 h-full rounded-full w-[65%]"></div>
                </div>
                <span className="font-bold text-slate-800 w-4 text-right">21</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="w-24 text-slate-600 font-medium">Vila Nova</span>
                <div className="flex-1 bg-slate-100 h-2 rounded-full overflow-hidden">
                  <div className="bg-emerald-500 h-full rounded-full w-[50%]"></div>
                </div>
                <span className="font-bold text-slate-800 w-4 text-right">17</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="w-24 text-slate-600 font-medium">Jardim América</span>
                <div className="flex-1 bg-slate-100 h-2 rounded-full overflow-hidden">
                  <div className="bg-emerald-500 h-full rounded-full w-[40%]"></div>
                </div>
                <span className="font-bold text-slate-800 w-4 text-right">14</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="w-24 text-slate-600 font-medium">Santa Clara</span>
                <div className="flex-1 bg-slate-100 h-2 rounded-full overflow-hidden">
                  <div className="bg-emerald-500 h-full rounded-full w-[30%]"></div>
                </div>
                <span className="font-bold text-slate-800 w-4 text-right">11</span>
              </div>
            </div>
            <button className="text-xs text-sky-600 hover:underline font-semibold mt-2 text-left">
              Ver todos os bairros
            </button>
          </div>
        </div>

        {/* Filtros Funcionais com Calendário Nativo */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center gap-2 text-slate-800 font-bold text-sm">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
            </svg>
            <span>Filtrar demandas</span>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-3">
              <label className="text-xs font-medium text-slate-600 whitespace-nowrap">Filtrar por setor</label>
              <select
                value={setorFiltro}
                onChange={(e) => setSetorFiltro(e.target.value)}
                className="bg-slate-50 border border-slate-300 rounded-lg text-xs px-3 py-2 text-slate-700 outline-none focus:ring-2 focus:ring-green-500 cursor-pointer"
              >
                <option value="Todos">Todos os Setores</option>
                <option value="Saúde">Setor da Saúde</option>
                <option value="Educação">Setor da Educação</option>
                <option value="Infraestrutura">Setor de Infraestrutura</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <label className="text-xs font-medium text-slate-600 whitespace-nowrap">De</label>
              <input
                type="date"
                value={dataInicio}
                onChange={(e) => setDataInicio(e.target.value)}
                className="bg-slate-50 border border-slate-300 rounded-lg text-xs px-3 py-1.5 text-slate-700 outline-none focus:ring-2 focus:ring-green-500 cursor-pointer"
              />
              <label className="text-xs font-medium text-slate-600 whitespace-nowrap ml-1">Até</label>
              <input
                type="date"
                value={dataFim}
                onChange={(e) => setDataFim(e.target.value)}
                className="bg-slate-50 border border-slate-300 rounded-lg text-xs px-3 py-1.5 text-slate-700 outline-none focus:ring-2 focus:ring-green-500 cursor-pointer"
              />
            </div>

            <div className="flex items-center gap-3 ml-auto">
              <button
                onClick={handleAplicarFiltros}
                className="bg-[#22c55e] hover:bg-emerald-600 text-white font-medium text-xs px-5 py-2 rounded-lg transition-all shadow-sm"
              >
                Aplicar filtros
              </button>
              <button
                onClick={handleLimparFiltros}
                className="border border-slate-300 hover:bg-slate-50 text-slate-700 font-medium text-xs px-4 py-2 rounded-lg transition-all flex items-center gap-1.5"
              >
                <span>Limpar filtros</span>
                <svg className="w-3.5 h-3.5 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
              </button>
            </div>
          </div>
        </div>

        {/* Tabela de Demandas Recentes */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-5 border-b border-slate-200">
            <h3 className="text-sm font-bold text-slate-800">Demandas recentes do seu setor</h3>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-600">
              <thead className="bg-slate-50 text-slate-700 font-bold border-b border-slate-200">
                <tr>
                  <th className="p-4">Protocolo</th>
                  <th className="p-4">Título da demanda</th>
                  <th className="p-4">Categoria</th>
                  <th className="p-4">Bairro</th>
                  <th className="p-4">Data</th>
                  <th className="p-4">Status</th>
                  <th className="p-4">Prioridade</th>
                  <th className="p-4 text-center">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {demandasFiltradas.length > 0 ? (
                  demandasFiltradas.map((item, index) => (
                    <tr key={index} className="hover:bg-slate-50 transition-colors">
                      <td className="p-4 font-bold text-emerald-600">{item.protocolo}</td>
                      <td className="p-4 font-medium text-slate-800">{item.titulo}</td>
                      <td className="p-4">{item.categoria}</td>
                      <td className="p-4">{item.bairro}</td>
                      <td className="p-4">{item.data}</td>
                      <td className="p-4">
                        <span
                          className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border ${
                            item.status === 'Pendente'
                              ? 'bg-amber-50 text-amber-600 border-amber-200'
                              : item.status === 'Em andamento'
                              ? 'bg-sky-50 text-sky-600 border-sky-200'
                              : 'bg-emerald-50 text-emerald-600 border-emerald-200'
                          }`}
                        >
                          {item.status}
                        </span>
                      </td>
                      <td className="p-4">
                        <span
                          className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border ${
                            item.prioridade === 'Alta'
                              ? 'bg-rose-50 text-rose-600 border-rose-200'
                              : item.prioridade === 'Média'
                              ? 'bg-amber-50 text-amber-600 border-amber-200'
                              : 'bg-emerald-50 text-emerald-600 border-emerald-200'
                          }`}
                        >
                          {item.prioridade}
                        </span>
                      </td>
                      <td className="p-4 text-center">
                        <button
                          onClick={() => navigate('/demandas-gestor')}
                          className="p-1.5 text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors inline-flex items-center justify-center"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                            <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                          </svg>
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={8} className="p-6 text-center text-slate-400">
                      Nenhuma demanda encontrada com os filtros selecionados.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="p-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
            <span>Mostrando {demandasFiltradas.length} demanda(s)</span>

            <div className="flex items-center gap-1">
              <button
                onClick={() => setPaginaAtual((prev) => Math.max(prev - 1, 1))}
                className="p-1.5 border border-slate-200 rounded hover:bg-slate-50"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
                </svg>
              </button>
              {[1, 2, 3, 4, 5].map((num) => (
                <button
                  key={num}
                  onClick={() => setPaginaAtual(num)}
                  className={`px-3 py-1 rounded font-medium ${
                    paginaAtual === num ? 'bg-[#22c55e] text-white' : 'border border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {num}
                </button>
              ))}
              <button
                onClick={() => setPaginaAtual((prev) => Math.min(prev + 1, 5))}
                className="p-1.5 border border-slate-200 rounded hover:bg-slate-50"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                </svg>
              </button>
            </div>

            <select
              value={itensPorPagina}
              onChange={(e) => setItensPorPagina(Number(e.target.value))}
              className="bg-white border border-slate-300 rounded-lg px-2 py-1 text-slate-700 outline-none"
            >
              <option value={5}>5 por página</option>
              <option value={10}>10 por página</option>
              <option value={20}>20 por página</option>
            </select>
          </div>
        </div>
      </div>
    </Layout>
  );
};

export default Home_gestor;