import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Layout } from '../Layout';
import { descreverPerfil, usePerfil } from '../RotaProtegida';

export const Relatorios_gestor: React.FC = () => {
  const navigate = useNavigate();
  const perfil = usePerfil();

  
  const [dataInicio, setDataInicio] = useState('2024-05-01');
  const [dataFim, setDataFim] = useState('2024-05-31');
  const [compararCom, setCompararCom] = useState('Periodo anterior');
  const [bairroFiltro, setBairroFiltro] = useState('Todos');

  
  const [mensagemFeedback, setMensagemFeedback] = useState<string | null>(null);

  
  const handleLimparFiltros = () => {
    setDataInicio('2024-05-01');
    setDataFim('2024-05-31');
    setCompararCom('Periodo anterior');
    setBairroFiltro('Todos');
    setMensagemFeedback('Filtros restaurados para o padrão.');
    setTimeout(() => setMensagemFeedback(null), 3000);
  };

  
  const handleGerarRelatorio = () => {
    setMensagemFeedback('Relatório atualizado com os parâmetros selecionados!');
    setTimeout(() => setMensagemFeedback(null), 3000);
  };


  const handleImprimir = () => {
    window.print();
  };

  const handleExportarPDF = () => {
    window.print();
  };

  return (
    <Layout>
      <div className="space-y-5 font-sans">
        {/* CABEÇALHO */}
        <header className="flex justify-between items-center bg-white p-5 rounded-xl border border-slate-300 shadow-sm">
          <div>
            <h1 className="text-2xl font-black text-slate-900 flex items-center gap-2">
              Relatórios do setor: <span className="text-[#30a838]">Saúde</span>
            </h1>
            <p className="text-xs font-semibold text-slate-500">
              Acompanhe os dados e indicadores de demanda da sua área
            </p>
          </div>

          <div className="flex items-center gap-6">
            <div className="relative cursor-pointer">
              <div className="p-2 bg-slate-100 rounded-full text-slate-600 hover:bg-slate-200 transition-colors">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                </svg>
              </div>
              <span className="absolute -top-1 -right-1 bg-[#30a838] text-white text-[10px] font-black rounded-full w-4 h-4 flex items-center justify-center border-2 border-white">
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
                <p className="text-xs font-bold text-slate-900">{perfil.nome ?? perfil.email}</p>
                <p className="text-[11px] font-medium text-slate-500">{descreverPerfil(perfil)}</p>
              </div>
              <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
              </svg>
            </div>
          </div>
        </header>

        {/* MENSAGEM DE FEEDBACK */}
        {mensagemFeedback && (
          <div className="bg-[#eaf6eb] border-2 border-[#30a838] text-[#25822b] p-3 rounded-xl font-bold text-xs flex items-center justify-between shadow-sm">
            <span>{mensagemFeedback}</span>
            <button onClick={() => setMensagemFeedback(null)} className="text-slate-500 hover:text-black">
              ✕
            </button>
          </div>
        )}

        {/* BARRA DE FILTROS SUPERIOR */}
        <div className="bg-white p-4 rounded-xl border border-slate-300 shadow-sm flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-4">
            <div>
              <label className="block text-[11px] font-extrabold text-slate-700 mb-1">Período</label>
              <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-300 rounded-lg px-3 py-1.5 text-xs text-slate-900 font-bold">
                <input
                  type="date"
                  value={dataInicio}
                  onChange={(e) => setDataInicio(e.target.value)}
                  className="bg-transparent outline-none cursor-pointer"
                />
                <span className="text-slate-400 font-normal">até</span>
                <input
                  type="date"
                  value={dataFim}
                  onChange={(e) => setDataFim(e.target.value)}
                  className="bg-transparent outline-none cursor-pointer"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-extrabold text-slate-700 mb-1">Comparar com</label>
              <select
                value={compararCom}
                onChange={(e) => setCompararCom(e.target.value)}
                className="bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900 font-bold outline-none cursor-pointer"
              >
                <option value="Periodo anterior">Periodo anterior</option>
                <option value="Ano anterior">Ano anterior</option>
                <option value="Sem comparacao">Sem comparação</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-extrabold text-slate-700 mb-1">Bairro</label>
              <select
                value={bairroFiltro}
                onChange={(e) => setBairroFiltro(e.target.value)}
                className="bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900 font-bold outline-none cursor-pointer min-w-[140px]"
              >
                <option value="Todos">Todos</option>
                <option value="Centro">Centro</option>
                <option value="São Pedro">São Pedro</option>
                <option value="Vila Nova">Vila Nova</option>
                <option value="Jardim América">Jardim América</option>
                <option value="Santa Clara">Santa Clara</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={handleLimparFiltros}
              className="border border-slate-300 hover:bg-slate-50 text-slate-800 font-extrabold text-xs px-4 py-2 rounded-lg transition-colors flex items-center gap-1.5 shadow-sm"
            >
              <span>Limpar filtros</span>
              <svg className="w-3.5 h-3.5 text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
            </button>

            <button
              onClick={handleGerarRelatorio}
              className="bg-[#30a838] hover:bg-[#25822b] text-white font-black text-xs px-5 py-2 rounded-lg transition-colors flex items-center gap-2 shadow-sm"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              <span>Gerar relatório</span>
            </button>
          </div>
        </div>

        {/* CARDS DE RESUMO / INDICADORES (4 CARDS DO FIGMA) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white p-4 rounded-xl border border-slate-300 shadow-sm flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-full bg-[#0284c7] flex items-center justify-center text-white flex-shrink-0 shadow-sm">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <div>
              <p className="text-[11px] font-bold text-slate-700">Total de demandas</p>
              <span className="text-2xl font-black text-slate-900 leading-tight block">128</span>
              <p className="text-[10px] font-extrabold text-[#30a838]">+ 18% <span className="font-normal text-slate-500">em relação ao período anterior</span></p>
            </div>
          </div>

          <div className="bg-white p-4 rounded-xl border border-slate-300 shadow-sm flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-full bg-[#d97706] flex items-center justify-center text-white flex-shrink-0 shadow-sm">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div>
              <p className="text-[11px] font-bold text-slate-700">Pendentes</p>
              <span className="text-2xl font-black text-slate-900 leading-tight block">34</span>
              <p className="text-[10px] font-extrabold text-[#30a838]">- 8% <span className="font-normal text-slate-500">em relação ao período anterior</span></p>
            </div>
          </div>

          <div className="bg-white p-4 rounded-xl border border-slate-300 shadow-sm flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-full bg-[#30a838] flex items-center justify-center text-white flex-shrink-0 shadow-sm">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2.5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <div>
              <p className="text-[11px] font-bold text-slate-700">Resolvidas</p>
              <span className="text-2xl font-black text-slate-900 leading-tight block">72</span>
              <p className="text-[10px] font-extrabold text-[#30a838]">+ 25% <span className="font-normal text-slate-500">em relação ao período anterior</span></p>
            </div>
          </div>

          <div className="bg-white p-4 rounded-xl border border-slate-300 shadow-sm flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-full bg-[#0284c7] flex items-center justify-center text-white flex-shrink-0 shadow-sm">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div>
              <p className="text-[11px] font-bold text-slate-700">Tempo médio de resolução</p>
              <span className="text-2xl font-black text-slate-900 leading-tight block">5,2 dias</span>
              <p className="text-[10px] font-extrabold text-[#30a838]">- 1,2 dias <span className="font-normal text-slate-500">em relação ao período anterior</span></p>
            </div>
          </div>
        </div>

        {/* SEÇÃO DO MEIO: 3 GRÁFICOS (DONUT, BARRAS CATEGORIA, BARRAS TOP 5) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          
          {/* 1. Demandas por status (Donut) */}
          <div className="bg-white p-4 rounded-xl border border-slate-300 shadow-sm flex flex-col justify-between">
            <h3 className="text-xs font-black text-slate-900 mb-3">Demandas por status</h3>
            
            <div className="flex items-center justify-between gap-3">
              {/* Gráfico de Rosca (Conic Gradient) */}
              <div
                className="w-28 h-28 rounded-full relative flex items-center justify-center flex-shrink-0"
                style={{
                  background: 'conic-gradient(#7e22ce 0% 26.6%, #ec4899 26.6% 43.8%, #f43f5e 43.8% 100%)',
                  borderRadius: '50%'
                }}
              >
                <div className="w-16 h-16 bg-white rounded-full"></div>
              </div>

              {/* Legenda Lateral */}
              <div className="space-y-2 text-[11px] w-full font-bold">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#7e22ce] flex-shrink-0"></span>
                  <span className="text-slate-700">Pendentes</span>
                  <span className="ml-auto text-slate-900 font-black">34 (26,6%)</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#ec4899] flex-shrink-0"></span>
                  <span className="text-slate-700">Em andamento</span>
                  <span className="ml-auto text-slate-900 font-black">22 (17,2%)</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#f43f5e] flex-shrink-0"></span>
                  <span className="text-slate-700">Resolvidas</span>
                  <span className="ml-auto text-slate-900 font-black">72 (56,2%)</span>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 mt-3 text-[10px] font-bold text-slate-500">
              Total: 128 demandas
            </div>
          </div>

          {/* 2. Demandas por categoria (Barras Verdes) */}
          <div className="bg-white p-4 rounded-xl border border-slate-300 shadow-sm flex flex-col justify-between">
            <h3 className="text-xs font-black text-slate-900 mb-2">Demandas por categoria</h3>
            
            <div className="space-y-2 text-[11px] font-bold">
              <div className="flex items-center gap-2">
                <span className="w-20 text-slate-700 font-semibold">Consultas</span>
                <div className="flex-1 bg-slate-100 h-2.5 rounded-full overflow-hidden">
                  <div className="bg-[#30a838] h-full rounded-full w-[29.7%]"></div>
                </div>
                <span className="text-slate-900 font-black w-14 text-right">38 (29,7%)</span>
              </div>

              <div className="flex items-center gap-2">
                <span className="w-20 text-slate-700 font-semibold">Medicamentos</span>
                <div className="flex-1 bg-slate-100 h-2.5 rounded-full overflow-hidden">
                  <div className="bg-[#30a838] h-full rounded-full w-[19.5%]"></div>
                </div>
                <span className="text-slate-900 font-black w-14 text-right">25 (19,5%)</span>
              </div>

              <div className="flex items-center gap-2">
                <span className="w-20 text-slate-700 font-semibold">Exames</span>
                <div className="flex-1 bg-slate-100 h-2.5 rounded-full overflow-hidden">
                  <div className="bg-[#30a838] h-full rounded-full w-[15.6%]"></div>
                </div>
                <span className="text-slate-900 font-black w-14 text-right">20 (15,6%)</span>
              </div>

              <div className="flex items-center gap-2">
                <span className="w-20 text-slate-700 font-semibold">Estrutura</span>
                <div className="flex-1 bg-slate-100 h-2.5 rounded-full overflow-hidden">
                  <div className="bg-[#30a838] h-full rounded-full w-[14.1%]"></div>
                </div>
                <span className="text-slate-900 font-black w-14 text-right">18 (14,1%)</span>
              </div>

              <div className="flex items-center gap-2">
                <span className="w-20 text-slate-700 font-semibold">Outros</span>
                <div className="flex-1 bg-slate-100 h-2.5 rounded-full overflow-hidden">
                  <div className="bg-[#30a838] h-full rounded-full w-[21.1%]"></div>
                </div>
                <span className="text-slate-900 font-black w-14 text-right">27 (21,1%)</span>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 mt-2 text-[10px] font-bold text-slate-500">
              Total: 128 demandas
            </div>
          </div>

          {/* 3. Demandas por bairro (Top 5) (Barras Azuis) */}
          <div className="bg-white p-4 rounded-xl border border-slate-300 shadow-sm flex flex-col justify-between">
            <h3 className="text-xs font-black text-slate-900 mb-2">Demandas por bairro (Top 5)</h3>
            
            <div className="space-y-2 text-[11px] font-bold">
              <div className="flex items-center gap-2">
                <span className="w-24 text-slate-700 font-semibold">Centro</span>
                <div className="flex-1 bg-slate-100 h-2.5 rounded-full overflow-hidden">
                  <div className="bg-[#3b82f6] h-full rounded-full w-[85%]"></div>
                </div>
                <span className="text-slate-900 font-black w-6 text-right">28</span>
              </div>

              <div className="flex items-center gap-2">
                <span className="w-24 text-slate-700 font-semibold">São Pedro</span>
                <div className="flex-1 bg-slate-100 h-2.5 rounded-full overflow-hidden">
                  <div className="bg-[#3b82f6] h-full rounded-full w-[65%]"></div>
                </div>
                <span className="text-slate-900 font-black w-6 text-right">21</span>
              </div>

              <div className="flex items-center gap-2">
                <span className="w-24 text-slate-700 font-semibold">Vila Nova</span>
                <div className="flex-1 bg-slate-100 h-2.5 rounded-full overflow-hidden">
                  <div className="bg-[#3b82f6] h-full rounded-full w-[50%]"></div>
                </div>
                <span className="text-slate-900 font-black w-6 text-right">17</span>
              </div>

              <div className="flex items-center gap-2">
                <span className="w-24 text-slate-700 font-semibold">Jardim América</span>
                <div className="flex-1 bg-slate-100 h-2.5 rounded-full overflow-hidden">
                  <div className="bg-[#3b82f6] h-full rounded-full w-[40%]"></div>
                </div>
                <span className="text-slate-900 font-black w-6 text-right">14</span>
              </div>

              <div className="flex items-center gap-2">
                <span className="w-24 text-slate-700 font-semibold">Santa Clara</span>
                <div className="flex-1 bg-slate-100 h-2.5 rounded-full overflow-hidden">
                  <div className="bg-[#3b82f6] h-full rounded-full w-[30%]"></div>
                </div>
                <span className="text-slate-900 font-black w-6 text-right">11</span>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 mt-2 text-[10px] font-bold text-slate-500">
              Total: 91 demandas
            </div>
          </div>

        </div>

        {/* SEÇÃO INFERIOR: TABELA DE BAIRROS + GRÁFICO DE LINHA */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          
          {/* Tabela de Bairros (6/12) */}
          <div className="lg:col-span-6 bg-white rounded-xl border border-slate-300 p-4 shadow-sm space-y-3">
            <h3 className="text-xs font-black text-slate-900">Demandas por bairro</h3>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs font-bold text-slate-800">
                <thead className="bg-slate-50 text-slate-600 font-extrabold border-b border-slate-200">
                  <tr>
                    <th className="p-2">Bairro</th>
                    <th className="p-2 text-center">Pendentes</th>
                    <th className="p-2 text-center">Em andamento</th>
                    <th className="p-2 text-center">Resolvidas</th>
                    <th className="p-2 text-center">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr className="hover:bg-slate-50">
                    <td className="p-2 font-bold text-slate-900">Centro</td>
                    <td className="p-2 text-center">10</td>
                    <td className="p-2 text-center">8</td>
                    <td className="p-2 text-center">28</td>
                    <td className="p-2 text-center font-black">46</td>
                  </tr>
                  <tr className="hover:bg-slate-50">
                    <td className="p-2 font-bold text-slate-900">São Pedro</td>
                    <td className="p-2 text-center">6</td>
                    <td className="p-2 text-center">4</td>
                    <td className="p-2 text-center">21</td>
                    <td className="p-2 text-center font-black">31</td>
                  </tr>
                  <tr className="hover:bg-slate-50">
                    <td className="p-2 font-bold text-slate-900">Vila Nova</td>
                    <td className="p-2 text-center">5</td>
                    <td className="p-2 text-center">3</td>
                    <td className="p-2 text-center">17</td>
                    <td className="p-2 text-center font-black">25</td>
                  </tr>
                  <tr className="hover:bg-slate-50">
                    <td className="p-2 font-bold text-slate-900">Jardim América</td>
                    <td className="p-2 text-center">4</td>
                    <td className="p-2 text-center">2</td>
                    <td className="p-2 text-center">14</td>
                    <td className="p-2 text-center font-black">20</td>
                  </tr>
                  <tr className="hover:bg-slate-50">
                    <td className="p-2 font-bold text-slate-900">Santa Clara</td>
                    <td className="p-2 text-center">3</td>
                    <td className="p-2 text-center">2</td>
                    <td className="p-2 text-center">11</td>
                    <td className="p-2 text-center font-black">16</td>
                  </tr>
                  <tr className="hover:bg-slate-50">
                    <td className="p-2 font-bold text-slate-900">Outros</td>
                    <td className="p-2 text-center">6</td>
                    <td className="p-2 text-center">3</td>
                    <td className="p-2 text-center">9</td>
                    <td className="p-2 text-center font-black">18</td>
                  </tr>
                  <tr className="bg-slate-100 font-black border-t-2 border-slate-300">
                    <td className="p-2 text-slate-900">Total</td>
                    <td className="p-2 text-center">34</td>
                    <td className="p-2 text-center">22</td>
                    <td className="p-2 text-center">72</td>
                    <td className="p-2 text-center text-[#30a838]">128</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Gráfico de Linha: Evolução por Semana (6/12) */}
          <div className="lg:col-span-6 bg-white rounded-xl border border-slate-300 p-4 shadow-sm flex flex-col justify-between space-y-3">
            <h3 className="text-xs font-black text-slate-900">Evolução de demandas (por semana)</h3>

            {/* Renderização de Gráfico SVG de Linha Verdadeiro */}
            <div className="w-full h-44 relative flex items-end">
              <svg className="w-full h-full overflow-visible" viewBox="0 0 400 120">
                {/* Linhas de Grade de Fundo */}
                <line x1="0" y1="20" x2="400" y2="20" stroke="#f1f5f9" strokeWidth="1" />
                <line x1="0" y1="50" x2="400" y2="50" stroke="#f1f5f9" strokeWidth="1" />
                <line x1="0" y1="80" x2="400" y2="80" stroke="#f1f5f9" strokeWidth="1" />
                <line x1="0" y1="110" x2="400" y2="110" stroke="#f1f5f9" strokeWidth="1" />

                {/* Linha do Gráfico */}
                <polyline
                  fill="none"
                  stroke="#30a838"
                  strokeWidth="3"
                  points="30,85 110,75 190,50 270,75 360,25"
                />

                {/* Pontos Marcadores Verdes */}
                <circle cx="30" cy="85" r="5" fill="white" stroke="#30a838" strokeWidth="3" />
                <circle cx="110" cy="75" r="5" fill="white" stroke="#30a838" strokeWidth="3" />
                <circle cx="190" cy="50" r="5" fill="white" stroke="#30a838" strokeWidth="3" />
                <circle cx="270" cy="75" r="5" fill="white" stroke="#30a838" strokeWidth="3" />
                <circle cx="360" cy="25" r="5" fill="white" stroke="#30a838" strokeWidth="3" />
              </svg>
            </div>

            {/* Eixo X - Datas */}
            <div className="flex justify-between text-[10px] font-bold text-slate-500 px-2 pt-1 border-t border-slate-100">
              <span>28/04 - 04/05</span>
              <span>05/05 - 11/05</span>
              <span>12/05 - 18/05</span>
              <span>19/05 - 25/05</span>
              <span>26/05 - 31/05</span>
            </div>

            {/* Legenda do Gráfico */}
            <div className="flex items-center justify-center gap-2 pt-2 text-[11px] font-bold text-slate-700">
              <span className="w-3 h-3 rounded-full bg-[#30a838]"></span>
              <span>Total de demandas</span>
            </div>
          </div>

        </div>

        {/* RODAPÉ: BARRA INFORMATIVA E BOTÕES DE EXPORTAÇÃO */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
          {/* Caixa Informativa */}
          <div className="bg-white border border-slate-300 rounded-xl px-4 py-3 flex items-center gap-3 text-xs font-extrabold text-slate-800 flex-1 shadow-sm">
            <div className="w-5 h-5 rounded-full border-2 border-slate-700 flex items-center justify-center text-slate-800 text-xs font-black flex-shrink-0">
              i
            </div>
            <span>Relatório referente ao período de 01/05/2024 até 31/05/2024 do setor Saúde</span>
          </div>

          {/* Botões Imprimir e Exportar PDF */}
          <div className="flex items-center gap-3">
            <button
              onClick={handleImprimir}
              className="bg-white border border-slate-400 hover:bg-slate-50 text-slate-900 font-extrabold text-xs px-5 py-3 rounded-xl transition-colors flex items-center gap-2 shadow-sm"
            >
              <svg className="w-4 h-4 text-slate-800" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
              </svg>
              <span>Imprimir</span>
            </button>

            <button
              onClick={handleExportarPDF}
              className="bg-[#30a838] hover:bg-[#25822b] text-white font-black text-xs px-6 py-3 rounded-xl transition-colors flex items-center gap-2 shadow-sm"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
              <span>Exportar PDF</span>
            </button>
          </div>
        </div>

      </div>
    </Layout>
  );
};

export default Relatorios_gestor;