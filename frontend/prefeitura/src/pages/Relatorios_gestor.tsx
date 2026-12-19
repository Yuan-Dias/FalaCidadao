import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Layout } from '../Layout';
import { apiFetch } from '../services/sessao';
import { descreverPerfil, usePerfil } from '../RotaProtegida';
import { STATUS_LABEL } from '../../../../shared/contracts/demandaStatus';
import { SETORES_MUNICIPAIS } from '../../../../shared/contracts/setores';
import { type Dashboard, CORES, fatias, porcento, paramsPeriodo, periodoAnterior, variacao, bairrosDoDashboard, barrasPorBairro } from '../utils/indicadores';

type Comparacao = 'periodo' | 'ano' | 'nenhum';

// Data de hoje no horário local, no formato do <input type="date"> (AAAA-MM-DD).
const hoje = () => new Date().toLocaleDateString('en-CA');
const inicioDoMes = () => `${hoje().slice(0, 8)}01`;
const formatar = (d: string) => d.split('-').reverse().join('/');
const filtroPadrao = () => ({ inicio: inicioDoMes(), fim: hoje(), comparar: 'periodo' as Comparacao, setor: '', bairro: '' });

export const Relatorios_gestor: React.FC = () => {
  const navigate = useNavigate();
  const perfil = usePerfil();
  const ehGestor = perfil.tipo === 'gestor';

  // Campos do formulário e o filtro efetivamente aplicado (muda só em "Gerar relatório").
  const [inicio, setInicio] = useState(inicioDoMes);
  const [fim, setFim] = useState(hoje);
  const [comparar, setComparar] = useState<Comparacao>('periodo');
  const [setor, setSetor] = useState('');
  const [bairro, setBairro] = useState('');
  const [aplicado, setAplicado] = useState(filtroPadrao);

  const [atual, setAtual] = useState<Dashboard | null>(null);
  const [anterior, setAnterior] = useState<Dashboard | null>(null);
  const [setoresVistos, setSetoresVistos] = useState<string[]>([]);
  const [bairrosVistos, setBairrosVistos] = useState<string[]>([]);
  const [erro, setErro] = useState('');
  const [tentativa, setTentativa] = useState(0);

  // Número da carga mais recente: resposta de filtro antigo é descartada.
  const ultima = useRef(0);

  const periodoComparado =
    aplicado.comparar === 'nenhum' ? null : periodoAnterior(aplicado.inicio, aplicado.fim, aplicado.comparar);

  useEffect(() => {
    const minha = ++ultima.current;
    const buscar = (i: string, f: string) =>
      apiFetch(`/api/admin/dashboard?${paramsPeriodo(aplicado.setor, i, f, aplicado.bairro)}`).then(async (r) => {
        const c = await r.json().catch(() => null);
        if (!r.ok || !c?.dados) throw new Error(c?.erro ?? 'Não foi possível gerar o relatório.');
        return c.dados as Dashboard;
      });
    const ant = aplicado.comparar === 'nenhum' ? null : periodoAnterior(aplicado.inicio, aplicado.fim, aplicado.comparar);

    Promise.all([buscar(aplicado.inicio, aplicado.fim), ant ? buscar(ant.inicio, ant.fim) : null])
      .then(([a, b]) => {
        if (minha !== ultima.current) return;
        setAtual(a);
        setAnterior(b);
        setErro('');
        if (!aplicado.setor && !aplicado.bairro) setSetoresVistos(Object.keys(a.porSetor ?? {}).filter((s) => s !== 'Sem setor'));
        if (!aplicado.setor && !aplicado.bairro) setBairrosVistos(bairrosDoDashboard(a));
      })
      .catch((e) => {
        if (minha !== ultima.current) return;
        setAtual(null);
        setAnterior(null);
        setErro(e instanceof Error ? e.message : 'Não foi possível gerar o relatório.');
      });
  }, [aplicado, tentativa]);

  const gerar = () => {
    if (!inicio || !fim) return setErro('Informe as duas datas do período.');
    if (fim < inicio) return setErro('A data final não pode ser antes da inicial.');
    setAtual(null);
    setAnterior(null);
    setErro('');
    setAplicado({ inicio, fim, comparar, setor: ehGestor ? setor : '', bairro });
  };

  const limpar = () => {
    const padrao = filtroPadrao();
    setInicio(padrao.inicio);
    setFim(padrao.fim);
    setComparar(padrao.comparar);
    setSetor('');
    setBairro('');
    setAtual(null);
    setAnterior(null);
    setErro('');
    setAplicado(padrao);
  };

  const rotuloComparacao = aplicado.comparar === 'ano' ? 'mesmo período do ano anterior' : 'período anterior';
  const nomeSetor = ehGestor ? aplicado.setor || 'Todos os setores' : perfil.setor ?? '';
  const opcoesSetor = [...new Set([...SETORES_MUNICIPAIS, ...setoresVistos])].sort((a, b) => a.localeCompare(b));

  const linhaVariacao = (a: number, b: number | undefined) => {
    if (b === undefined) return null;
    const v = variacao(a, b);
    if (v === null) return `Sem demandas no ${rotuloComparacao}`;
    return `${v > 0 ? '▲ +' : v < 0 ? '▼ ' : ''}${v}% vs. ${rotuloComparacao} (${b})`;
  };

  const cards = [
    { titulo: 'Total de demandas', chave: 'total', cor: 'bg-[#0284c7]', icone: 'M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z' },
    { titulo: 'Pendentes', chave: 'pendentes', cor: 'bg-[#d97706]', icone: 'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z' },
    { titulo: 'Resolvidas', chave: 'resolvidas', cor: 'bg-[#30a838]', icone: 'M5 13l4 4L19 7' },
    { titulo: 'Em andamento', chave: 'emAndamento', cor: 'bg-sky-500', icone: 'M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15' },
  ] as const;

  const statusGrafico = atual
    ? [
        { rotulo: STATUS_LABEL.PENDENTE, valor: atual.pendentes, cor: '#f59e0b' },
        { rotulo: STATUS_LABEL.EM_ANALISE, valor: atual.emAnalise, cor: '#a855f7' },
        { rotulo: STATUS_LABEL.EM_ANDAMENTO, valor: atual.emAndamento, cor: '#0ea5e9' },
        { rotulo: STATUS_LABEL.CONCLUIDA, valor: atual.resolvidas, cor: '#10b981' },
        { rotulo: STATUS_LABEL.CANCELADA, valor: atual.canceladas ?? 0, cor: '#94a3b8' },
      ]
    : [];
  const outrosStatus = atual ? atual.total - statusGrafico.reduce((s, i) => s + i.valor, 0) : 0;
  if (outrosStatus > 0) statusGrafico.push({ rotulo: 'Outros', valor: outrosStatus, cor: '#cbd5e1' });

  const setorGrafico = atual
    ? Object.entries(atual.porSetor ?? {})
        .sort((a, b) => b[1] - a[1])
        .map(([rotulo, v], i) => ({ rotulo, valor: v, cor: CORES[i % CORES.length] }))
    : [];

  const bairroGrafico = atual ? barrasPorBairro(atual.porBairro) : [];

  const campo = 'bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900 font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803d] focus-visible:ring-offset-1 cursor-pointer';

  return (
    <Layout>
      <div className="space-y-5 font-sans">
        {/* CABEÇALHO */}
        <header className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4 bg-white p-4 sm:p-5 rounded-xl border border-slate-300 shadow-sm">
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 flex flex-wrap items-center gap-x-2 gap-y-0.5 break-words">
              Relatórios: <span className="text-[#30a838]">{nomeSetor}</span>
            </h1>
            <p className="text-xs font-semibold text-slate-500">Acompanhe os dados e indicadores de demanda da sua área</p>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-4 sm:gap-6 pt-3 border-t border-slate-100 sm:pt-0 sm:border-t-0 sm:shrink-0 min-w-0 max-w-full print:hidden">
            <div className="relative cursor-pointer shrink-0" aria-hidden="true">
              <div className="p-2 bg-slate-100 rounded-full text-slate-600 hover:bg-slate-200 transition-colors">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                </svg>
              </div>
              <span className="absolute -top-1 -right-1 bg-[#30a838] text-white text-[10px] font-black rounded-full w-4 h-4 flex items-center justify-center border-2 border-white">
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

        {/* BARRA DE FILTROS */}
        <div className="bg-white p-4 rounded-xl border border-slate-300 shadow-sm flex flex-wrap items-end justify-between gap-4 print:hidden">
          <div className="flex flex-wrap items-end gap-4">
            <div>
              <span className="block text-[11px] font-extrabold text-slate-700 mb-1">Período</span>
              <div className="flex items-center gap-1.5">
                <label htmlFor="rel-inicio" className="sr-only">Data inicial</label>
                <input id="rel-inicio" type="date" value={inicio} onChange={(e) => setInicio(e.target.value)} className={campo} />
                <span className="text-slate-600 text-xs">até</span>
                <label htmlFor="rel-fim" className="sr-only">Data final</label>
                <input id="rel-fim" type="date" value={fim} onChange={(e) => setFim(e.target.value)} className={campo} />
              </div>
            </div>

            <div>
              <label htmlFor="rel-comparar" className="block text-[11px] font-extrabold text-slate-700 mb-1">Comparar com</label>
              <select id="rel-comparar" value={comparar} onChange={(e) => setComparar(e.target.value as Comparacao)} className={campo}>
                <option value="periodo">Período anterior</option>
                <option value="ano">Mesmo período do ano anterior</option>
                <option value="nenhum">Sem comparação</option>
              </select>
            </div>

            {ehGestor && (
              <div>
                <label htmlFor="rel-setor" className="block text-[11px] font-extrabold text-slate-700 mb-1">Setor</label>
                <select id="rel-setor" value={setor} onChange={(e) => setSetor(e.target.value)} className={`${campo} min-w-[160px]`}>
                  <option value="">Todos os setores</option>
                  {opcoesSetor.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label htmlFor="rel-bairro" className="block text-[11px] font-extrabold text-slate-700 mb-1">Bairro</label>
              <select id="rel-bairro" value={bairro} onChange={(e) => setBairro(e.target.value)} className={`${campo} min-w-[160px]`}>
                <option value="">Todos os bairros</option>
                {bairrosVistos.map((b) => (
                  <option key={b} value={b}>{b}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={limpar}
              className="border border-slate-300 hover:bg-slate-50 text-slate-800 font-extrabold text-xs px-4 py-2 rounded-lg transition-colors shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803d] focus-visible:ring-offset-2"
            >
              Limpar filtros
            </button>
            <button
              type="button"
              onClick={gerar}
              className="bg-[#30a838] hover:bg-[#25822b] text-white font-black text-xs px-5 py-2 rounded-lg transition-colors shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803d] focus-visible:ring-offset-2"
            >
              Gerar relatório
            </button>
          </div>
        </div>

        {/* AVISO DE ERRO */}
        {erro && (
          <div role="alert" className="bg-rose-50 border border-rose-200 text-rose-700 text-sm font-semibold p-4 rounded-xl flex items-center justify-between gap-3 print:hidden">
            <span>{erro}</span>
            <button type="button" onClick={() => { setErro(''); setTentativa((t) => t + 1); }} className="underline font-bold rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803d] focus-visible:ring-offset-2">
              Tentar novamente
            </button>
          </div>
        )}

        {/* PERÍODO DO RELATÓRIO (também sai na impressão) */}
        <p className="text-xs font-bold text-slate-600 px-1">
          Período: {formatar(aplicado.inicio)} a {formatar(aplicado.fim)}
          {periodoComparado && ` · Comparando com ${formatar(periodoComparado.inicio)} a ${formatar(periodoComparado.fim)}`}
          {ehGestor && ` · ${nomeSetor}`}
          {aplicado.bairro && ` · Bairro: ${aplicado.bairro}`}
        </p>

        {/* CARDS */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {cards.map((c) => (
            <div key={c.chave} className="bg-white p-4 rounded-xl border border-slate-300 shadow-sm flex items-center gap-3.5">
              <div className={`w-11 h-11 rounded-full ${c.cor} flex items-center justify-center text-white flex-shrink-0 shadow-sm`}>
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d={c.icone} />
                </svg>
              </div>
              <div>
                <p className="text-[11px] font-bold text-slate-700">{c.titulo}</p>
                <span className="text-2xl font-black text-slate-900 leading-tight block">{atual ? atual[c.chave] ?? 0 : '—'}</span>
                {atual && (
                  <p className="text-[10px] font-bold text-slate-500">{linhaVariacao(atual[c.chave] ?? 0, anterior ? anterior[c.chave] ?? 0 : undefined)}</p>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* GRÁFICOS */}
        <div className={`grid grid-cols-1 gap-4 ${ehGestor ? 'md:grid-cols-2' : ''}`}>
          <div className="bg-white p-4 rounded-xl border border-slate-300 shadow-sm">
            <h2 className="text-xs font-black text-slate-900 mb-3">Demandas por status</h2>
            {atual ? (
              <div className="flex items-center gap-4">
                <div
                  className="w-28 h-28 rounded-full flex items-center justify-center flex-shrink-0"
                  style={{ background: fatias(statusGrafico), borderRadius: '50%' }}
                  aria-hidden="true"
                >
                  <div className="w-16 h-16 bg-white rounded-full"></div>
                </div>
                <div className="space-y-2 text-[11px] w-full font-bold">
                  {statusGrafico.map((i) => (
                    <div key={i.rotulo} className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: i.cor }}></span>
                      <span className="text-slate-700">{i.rotulo}</span>
                      <span className="ml-auto text-slate-900 font-black">
                        {i.valor} ({porcento(i.valor, atual.total)}%)
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <p role="status" className="text-xs text-slate-600">{erro ? '—' : 'Carregando...'}</p>
            )}
            {atual && <p className="pt-3 border-t border-slate-100 mt-3 text-[10px] font-bold text-slate-500">Total: {atual.total} demandas</p>}
          </div>

          {ehGestor && (
            <div className="bg-white p-4 rounded-xl border border-slate-300 shadow-sm">
              <h2 className="text-xs font-black text-slate-900 mb-3">Demandas por setor</h2>
              {atual ? (
                setorGrafico.length ? (
                  <div className="space-y-2 text-[11px] font-bold">
                    {setorGrafico.map((i) => (
                      <div key={i.rotulo} className="flex items-center gap-2">
                        <span className="w-28 text-slate-700 truncate" title={i.rotulo}>{i.rotulo}</span>
                        <div className="flex-1 bg-slate-100 rounded-full h-2.5">
                          <div className="h-2.5 rounded-full" style={{ width: `${porcento(i.valor, atual.total)}%`, background: i.cor }}></div>
                        </div>
                        <span className="w-20 text-right text-slate-900 font-black">
                          {i.valor} ({porcento(i.valor, atual.total)}%)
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
          )}
        </div>

        {/* POR BAIRRO (todos os perfis; secretaria vê só o próprio setor) */}
        <div className="bg-white p-4 rounded-xl border border-slate-300 shadow-sm">
          <h2 className="text-xs font-black text-slate-900 mb-3">Demandas por bairro</h2>
          {atual ? (
            bairroGrafico.length ? (
              <div className="space-y-2 text-[11px] font-bold">
                {bairroGrafico.map((i) => (
                  <div key={i.rotulo} className="flex items-center gap-2">
                    <span className="w-40 text-slate-700 truncate" title={i.rotulo}>{i.rotulo}</span>
                    <div className="flex-1 bg-slate-100 rounded-full h-2.5">
                      <div className="h-2.5 rounded-full" style={{ width: `${porcento(i.valor, atual.total)}%`, background: i.cor }}></div>
                    </div>
                    <span className="w-20 text-right text-slate-900 font-black">
                      {i.valor} ({porcento(i.valor, atual.total)}%)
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

        {/* IMPRIMIR */}
        <div className="flex justify-end print:hidden">
          <button
            type="button"
            onClick={() => window.print()}
            disabled={!atual}
            className="border border-slate-400 hover:bg-slate-50 text-slate-900 font-extrabold text-xs px-5 py-2.5 rounded-lg transition-colors shadow-sm disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803d] focus-visible:ring-offset-2"
          >
            Imprimir / salvar PDF
          </button>
        </div>
      </div>
    </Layout>
  );
};

export default Relatorios_gestor;
