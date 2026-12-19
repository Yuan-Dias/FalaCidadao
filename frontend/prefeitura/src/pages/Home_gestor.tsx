import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Layout } from '../Layout';
import { descreverPerfil, usePerfil } from '../RotaProtegida';
import { apiFetch } from '../services/sessao';
import { type DemandaStatus, STATUS_LABEL } from '../../../../shared/contracts/demandaStatus';
import { type Dashboard, CORES, fatias, porcento, paramsPeriodo, bairrosDoDashboard, barrasPorBairro } from '../utils/indicadores';

interface DemandaRecente {
  id: string;
  protocolo: string;
  descricao: string;
  setor: string | null;
  endereco: string | null;
  status: DemandaStatus;
  data_criacao: string;
}

const corStatus = (status: DemandaStatus) =>
  status === 'PENDENTE'
    ? 'bg-amber-50 text-amber-800 border-amber-200'
    : status === 'CONCLUIDA'
    ? 'bg-emerald-50 text-emerald-600 border-emerald-200'
    : status === 'CANCELADA'
    ? 'bg-slate-100 text-slate-600 border-slate-200'
    : 'bg-sky-50 text-sky-800 border-sky-200';

export const Home_gestor: React.FC = () => {
  const navigate = useNavigate();
  const perfil = usePerfil();
  const ehGestor = perfil.tipo === 'gestor';

  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [recentes, setRecentes] = useState<DemandaRecente[] | null>(null);
  const [erro, setErro] = useState('');

  // Campos do formulário de filtro e o filtro efetivamente aplicado.
  const [setorFiltro, setSetorFiltro] = useState('');
  const [bairroFiltro, setBairroFiltro] = useState('');
  const [dataInicio, setDataInicio] = useState('');
  const [dataFim, setDataFim] = useState('');
  const [aplicado, setAplicado] = useState({ setor: '', bairro: '', inicio: '', fim: '' });
  const [itensPorPagina, setItensPorPagina] = useState(5);
  const [setoresDisponiveis, setSetoresDisponiveis] = useState<string[]>([]);
  const [bairrosDisponiveis, setBairrosDisponiveis] = useState<string[]>([]);
  const [tentativa, setTentativa] = useState(0);

  // Número da carga mais recente: resposta de filtro antigo é descartada.
  const ultimaCarga = useRef(0);

  const [erroLista, setErroLista] = useState('');
  const ultimaLista = useRef(0);

  // Indicadores e gráficos: dependem só do filtro aplicado.
  useEffect(() => {
    const minha = ++ultimaCarga.current;
    apiFetch(`/api/admin/dashboard?${paramsPeriodo(aplicado.setor, aplicado.inicio, aplicado.fim, aplicado.bairro)}`)
      .then(async (r) => {
        const c = await r.json().catch(() => null);
        if (minha !== ultimaCarga.current) return;
        if (!r.ok || !c?.dados) throw new Error(c?.erro ?? 'Não foi possível carregar os indicadores.');
        setDashboard(c.dados);
        setErro('');
        // Listas dos filtros: só sem filtro de setor/bairro, para um filtro não encolher as opções do outro.
        if (!aplicado.setor && !aplicado.bairro) setSetoresDisponiveis(Object.keys(c.dados.porSetor ?? {}).filter((s) => s !== 'Sem setor').sort());
        // Lista do filtro de bairro: bairros com demanda (sem filtro de bairro aplicado).
        if (!aplicado.setor && !aplicado.bairro) setBairrosDisponiveis(bairrosDoDashboard(c.dados));
      })
      .catch((e) => {
        if (minha !== ultimaCarga.current) return;
        setDashboard(null);
        setErro(e instanceof Error ? e.message : 'Não foi possível carregar os indicadores.');
      });
  }, [aplicado, tentativa]);

  // Tabela de recentes: trocar 5/10/20 refaz só esta busca.
  useEffect(() => {
    const minha = ++ultimaLista.current;
    const q = new URLSearchParams(paramsPeriodo(aplicado.setor, aplicado.inicio, aplicado.fim, aplicado.bairro));
    q.set('limite', String(itensPorPagina));
    apiFetch(`/api/admin/demandas?${q}`)
      .then(async (r) => {
        const c = await r.json().catch(() => null);
        if (minha !== ultimaLista.current) return;
        if (!r.ok || !Array.isArray(c?.dados)) throw new Error(c?.erro ?? 'Não foi possível carregar as demandas recentes.');
        setRecentes(c.dados);
        setErroLista('');
      })
      .catch((e) => {
        if (minha !== ultimaLista.current) return;
        setRecentes(null);
        setErroLista(e instanceof Error ? e.message : 'Não foi possível carregar as demandas recentes.');
      });
  }, [aplicado, itensPorPagina, tentativa]);

  const handleAplicarFiltros = () => {
    setDashboard(null);
    setRecentes(null);
    setAplicado({ setor: ehGestor ? setorFiltro : '', bairro: bairroFiltro, inicio: dataInicio, fim: dataFim });
  };

  const handleLimparFiltros = () => {
    setSetorFiltro('');
    setBairroFiltro('');
    setDataInicio('');
    setDataFim('');
    setDashboard(null);
    setRecentes(null);
    setAplicado({ setor: '', bairro: '', inicio: '', fim: '' });
  };

  const valor = (n: number | undefined) => (dashboard ? n ?? 0 : '—');

  const statusGrafico = dashboard
    ? [
        { rotulo: STATUS_LABEL.PENDENTE, valor: dashboard.pendentes, cor: '#f59e0b' },
        { rotulo: STATUS_LABEL.EM_ANALISE, valor: dashboard.emAnalise, cor: '#a855f7' },
        { rotulo: STATUS_LABEL.EM_ANDAMENTO, valor: dashboard.emAndamento, cor: '#0ea5e9' },
        { rotulo: STATUS_LABEL.CONCLUIDA, valor: dashboard.resolvidas, cor: '#10b981' },
        { rotulo: STATUS_LABEL.CANCELADA, valor: dashboard.canceladas ?? 0, cor: '#94a3b8' },
      ]
    : [];
  const outrosStatus = dashboard ? dashboard.total - statusGrafico.reduce((s, i) => s + i.valor, 0) : 0;
  if (outrosStatus > 0) statusGrafico.push({ rotulo: 'Outros', valor: outrosStatus, cor: '#cbd5e1' });
  const setorGrafico = dashboard
    ? Object.entries(dashboard.porSetor ?? {})
        .sort((a, b) => b[1] - a[1])
        .map(([rotulo, v], i) => ({ rotulo, valor: v, cor: CORES[i % CORES.length] }))
    : [];
  // Os 8 bairros com mais demandas; o resto vira "Outros bairros".
  const bairroGrafico = dashboard ? barrasPorBairro(dashboard.porBairro, 8) : [];

  const legenda = (itens: { rotulo: string; valor: number; cor: string }[]) => (
    <div className="space-y-1.5 text-xs w-full">
      {itens.map((i) => (
        <div key={i.rotulo} className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: i.cor }}></span>
          <span className="text-slate-600 font-medium">{i.rotulo}</span>
          <span className="font-bold ml-auto text-slate-800">
            {i.valor} ({porcento(i.valor, dashboard?.total ?? 0)}%)
          </span>
        </div>
      ))}
    </div>
  );

  const rosca = (itens: { valor: number; cor: string }[]) => (
    <div
      className="w-32 h-32 rounded-full relative flex items-center justify-center flex-shrink-0"
      style={{ background: fatias(itens), borderRadius: '50%' }}
      aria-hidden="true"
    >
      <div className="w-20 h-20 bg-white rounded-full"></div>
    </div>
  );

  const cards = [
    { titulo: 'Total de demandas', sub: ehGestor ? aplicado.setor || 'Todos os setores' : perfil.setor ?? '', valor: valor(dashboard?.total), cor: 'bg-blue-600', icone: 'M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z' },
    { titulo: 'Pendentes', sub: 'Aguardando análise', valor: valor(dashboard?.pendentes), cor: 'bg-amber-500', icone: 'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z' },
    { titulo: 'Resolvidas', sub: 'Concluídas', valor: valor(dashboard?.resolvidas), cor: 'bg-emerald-600', icone: 'M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z' },
    { titulo: 'Em andamento', sub: 'Em execução', valor: valor(dashboard?.emAndamento), cor: 'bg-sky-500', icone: 'M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15' },
  ];

  return (
    <Layout>
      <div className="space-y-6">
        {/* Cabeçalho superior da página */}
        <header className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4 bg-white p-4 sm:p-6 rounded-xl border border-slate-200 shadow-sm">
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 break-words">Bem-vindo, {perfil.nome ?? 'Gestor'}!</h1>
            <p className="text-sm text-slate-500">Visão geral das demandas do seu setor</p>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-4 sm:gap-6 pt-3 border-t border-slate-100 sm:pt-0 sm:border-t-0 sm:shrink-0 min-w-0 max-w-full">
            <div className="relative cursor-pointer shrink-0" aria-hidden="true">
              <div className="p-2 bg-slate-100 rounded-full text-slate-600 hover:bg-slate-200 transition-colors">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                </svg>
              </div>
              <span className="absolute -top-1 -right-1 bg-green-500 text-white text-xs font-bold rounded-full w-5 h-5 flex items-center justify-center border-2 border-white">
                3
              </span>
            </div>

            <button
              type="button"
              onClick={() => navigate('/perfil-gestor')}
              aria-label={`Acessar perfil de ${perfil.nome ?? perfil.email}, ${descreverPerfil(perfil)}`}
              className="flex items-center gap-3 sm:border-l sm:border-slate-200 sm:pl-6 py-1 px-1 rounded-lg min-w-0 max-w-full text-left cursor-pointer hover:opacity-80 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803d] focus-visible:ring-offset-2"
            >
              <span className="w-10 h-10 rounded-full bg-slate-200 flex items-center justify-center text-slate-600 font-bold shrink-0">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                </svg>
              </span>
              <span className="text-left min-w-0">
                <span className="block text-sm font-semibold text-slate-800 truncate">{perfil.nome ?? perfil.email}</span>
                <span className="block text-xs text-slate-500 truncate">{descreverPerfil(perfil)}</span>
              </span>
              <svg className="w-4 h-4 text-slate-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
              </svg>
            </button>
          </div>
        </header>

        {(erro || erroLista) && (
          <div role="alert" className="bg-rose-50 border border-rose-200 text-rose-700 text-sm font-semibold p-4 rounded-xl flex items-center justify-between gap-3">
            <span>{erro || erroLista}</span>
            <button type="button" onClick={() => { setErro(''); setErroLista(''); setTentativa((t) => t + 1); }} className="underline font-bold rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803d] focus-visible:ring-offset-2">
              Tentar novamente
            </button>
          </div>
        )}

        {/* Cards de Resumo */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {cards.map((c) => (
            <div key={c.titulo} className="bg-white p-5 rounded-xl border border-slate-200 flex items-center gap-4 shadow-sm">
              <div className={`w-12 h-12 rounded-full ${c.cor} flex items-center justify-center text-white flex-shrink-0 shadow-sm`}>
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d={c.icone} />
                </svg>
              </div>
              <div>
                <span className="text-3xl font-extrabold text-slate-900">{c.valor}</span>
                <p className="text-xs font-bold text-slate-700">{c.titulo}</p>
                <p className="text-xs text-slate-600">{c.sub}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Gráficos */}
        <div className={`grid grid-cols-1 gap-5 md:grid-cols-2 ${ehGestor ? 'xl:grid-cols-3' : ''}`}>
          {ehGestor && (
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
              <h2 className="text-sm font-bold text-slate-800 mb-4">Demandas por setor</h2>
              {dashboard ? (
                <div className="flex items-center justify-between gap-4">
                  {rosca(setorGrafico)}
                  {setorGrafico.length ? legenda(setorGrafico) : <p className="text-xs text-slate-600">Nenhuma demanda no período.</p>}
                </div>
              ) : (
                <p role="status" className="text-xs text-slate-600">{erro ? '—' : 'Carregando...'}</p>
              )}
            </div>
          )}

          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
            <h2 className="text-sm font-bold text-slate-800 mb-4">Demandas por status</h2>
            {dashboard ? (
              <div className="flex items-center justify-between gap-4">
                {rosca(statusGrafico)}
                {legenda(statusGrafico)}
              </div>
            ) : (
              <p role="status" className="text-xs text-slate-600">{erro ? '—' : 'Carregando...'}</p>
            )}
          </div>

          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
            <h2 className="text-sm font-bold text-slate-800 mb-4">Demandas por bairro</h2>
            {dashboard ? (
              bairroGrafico.length ? (
                <div className="space-y-2 text-xs">
                  {bairroGrafico.map((i) => (
                    <div key={i.rotulo} className="flex items-center gap-2">
                      <span className="w-28 text-slate-600 font-medium truncate" title={i.rotulo}>{i.rotulo}</span>
                      <div className="flex-1 bg-slate-100 rounded-full h-2.5">
                        <div className="h-2.5 rounded-full" style={{ width: `${porcento(i.valor, dashboard.total)}%`, background: i.cor }}></div>
                      </div>
                      <span className="w-16 text-right font-bold text-slate-800">
                        {i.valor} ({porcento(i.valor, dashboard.total)}%)
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-600">Nenhuma demanda no período.</p>
              )
            ) : (
              <p role="status" className="text-xs text-slate-600">{erro ? '—' : 'Carregando...'}</p>
            )}
          </div>
        </div>

        {/* Filtros */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center gap-2 text-slate-800 font-bold text-sm">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
            </svg>
            <span>Filtrar demandas</span>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            {ehGestor && (
              <div className="flex items-center gap-3">
                <label htmlFor="home-filtro-setor" className="text-xs font-medium text-slate-600 whitespace-nowrap">Filtrar por setor</label>
                <select
                  id="home-filtro-setor"
                  value={setorFiltro}
                  onChange={(e) => setSetorFiltro(e.target.value)}
                  className="bg-slate-50 border border-slate-300 rounded-lg text-xs px-3 py-2 text-slate-700 outline-none focus:ring-2 focus:ring-green-500 cursor-pointer"
                >
                  <option value="">Todos os setores</option>
                  {setoresDisponiveis.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
            )}

            <div className="flex items-center gap-3">
              <label htmlFor="home-filtro-bairro" className="text-xs font-medium text-slate-600 whitespace-nowrap">Filtrar por bairro</label>
              <select
                id="home-filtro-bairro"
                value={bairroFiltro}
                onChange={(e) => setBairroFiltro(e.target.value)}
                className="bg-slate-50 border border-slate-300 rounded-lg text-xs px-3 py-2 text-slate-700 outline-none focus:ring-2 focus:ring-green-500 cursor-pointer"
              >
                <option value="">Todos os bairros</option>
                {bairrosDisponiveis.map((b) => (
                  <option key={b} value={b}>{b}</option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="home-data-inicio" className="text-xs font-medium text-slate-600 whitespace-nowrap">De</label>
              <input
                id="home-data-inicio"
                type="date"
                value={dataInicio}
                onChange={(e) => setDataInicio(e.target.value)}
                className="bg-slate-50 border border-slate-300 rounded-lg text-xs px-3 py-1.5 text-slate-700 outline-none focus:ring-2 focus:ring-green-500 cursor-pointer"
              />
              <label htmlFor="home-data-fim" className="text-xs font-medium text-slate-600 whitespace-nowrap ml-1">Até</label>
              <input
                id="home-data-fim"
                type="date"
                value={dataFim}
                onChange={(e) => setDataFim(e.target.value)}
                className="bg-slate-50 border border-slate-300 rounded-lg text-xs px-3 py-1.5 text-slate-700 outline-none focus:ring-2 focus:ring-green-500 cursor-pointer"
              />
            </div>

            <div className="flex items-center gap-3 ml-auto">
              <button
                type="button"
                onClick={handleAplicarFiltros}
                className="bg-[#22c55e] hover:bg-emerald-600 text-white font-medium text-xs px-5 py-2 rounded-lg transition-all shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803d] focus-visible:ring-offset-2"
              >
                Aplicar filtros
              </button>
              <button
                type="button"
                onClick={handleLimparFiltros}
                className="border border-slate-300 hover:bg-slate-50 text-slate-700 font-medium text-xs px-4 py-2 rounded-lg transition-all flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803d] focus-visible:ring-offset-2"
              >
                <span>Limpar filtros</span>
                <svg className="w-3.5 h-3.5 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
              </button>
            </div>
          </div>
        </div>

        {/* Tabela de Demandas Recentes */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-5 border-b border-slate-200">
            <h2 className="text-sm font-bold text-slate-800">
              {ehGestor ? 'Demandas recentes' : 'Demandas recentes do seu setor'}
            </h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-600">
              <thead className="bg-slate-50 text-slate-700 font-bold border-b border-slate-200">
                <tr>
                  <th scope="col" className="p-4">Protocolo</th>
                  <th scope="col" className="p-4">Descrição</th>
                  <th scope="col" className="p-4">Setor</th>
                  <th scope="col" className="p-4">Endereço</th>
                  <th scope="col" className="p-4">Data</th>
                  <th scope="col" className="p-4">Status</th>
                  <th scope="col" className="p-4 text-center">Abrir</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {recentes === null ? (
                  <tr>
                    <td colSpan={7} className="p-6 text-center text-slate-600">{erroLista ? '—' : <span role="status">Carregando...</span>}</td>
                  </tr>
                ) : recentes.length > 0 ? (
                  recentes.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                      <td className="p-4 font-bold text-emerald-600">{item.protocolo}</td>
                      <td className="p-4 font-medium text-slate-800 max-w-xs truncate">{item.descricao}</td>
                      <td className="p-4">{item.setor ?? 'Não definido'}</td>
                      <td className="p-4 max-w-[12rem] truncate">{item.endereco ?? 'Não informado'}</td>
                      <td className="p-4 whitespace-nowrap">{new Date(item.data_criacao).toLocaleDateString('pt-BR')}</td>
                      <td className="p-4">
                        <span className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border ${corStatus(item.status)}`}>
                          {STATUS_LABEL[item.status] ?? item.status}
                        </span>
                      </td>
                      <td className="p-4 text-center">
                        <button
                          type="button"
                          onClick={() => navigate(`/demandas-gestor?id=${encodeURIComponent(item.id)}`)}
                          aria-label={`Abrir demanda ${item.protocolo}`}
                          className="p-1.5 text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors inline-flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803d] focus-visible:ring-offset-1"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2" aria-hidden="true">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                            <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                          </svg>
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={7} className="p-6 text-center text-slate-600">
                      Nenhuma demanda encontrada com os filtros selecionados.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="p-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
            <button type="button" onClick={() => navigate('/demandas-gestor')} className="text-sky-700 hover:underline font-semibold rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803d] focus-visible:ring-offset-2">
              Ver todas as demandas
            </button>

            <select
              aria-label="Quantidade de demandas recentes"
              value={itensPorPagina}
              onChange={(e) => setItensPorPagina(Number(e.target.value))}
              className="bg-white border border-slate-300 rounded-lg px-2 py-1 text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803d] focus-visible:ring-offset-1"
            >
              <option value={5}>5 recentes</option>
              <option value={10}>10 recentes</option>
              <option value={20}>20 recentes</option>
            </select>
          </div>
        </div>
      </div>
    </Layout>
  );
};

export default Home_gestor;
