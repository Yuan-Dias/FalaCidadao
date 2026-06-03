import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';

export default function HomeDemandas() {
  const navigate = useNavigate();
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [selectedDemanda, setSelectedDemanda] = useState<any>(null);
  const [statusFiltro, setStatusFiltro] = useState<string>('Todos');
  const [isFilterDropdownOpen, setIsFilterDropdownOpen] = useState(false);

  const demandas = [
    {
      protocolo: "2024 0523 0001",
      titulo: "Buraco grande na via está dificultando o trânsito de veículos.",
      data: "23/05/2024 às 14:32",
      status: "Em andamento",
      statusColor: "bg-[#E6F4EA] text-[#137333] border border-[#CEEAD6]",
      bulletColor: "bg-[#137333]",
      endereco: "Av. Marechal Floriano, nº 450 - Centro",
      atualizacoes: [
        { data: "26/05/2024 às 09:15", titulo: "Equipe técnica enviada ao local", descricao: "A equipe de pavimentação foi escalada para realizar o reparo asfáltico emergencial." },
        { data: "24/05/2024 às 11:00", titulo: "Ordem de serviço emitida", descricao: "A solicitação foi aprovada pela secretaria de obras e entrou no cronograma de reparos." },
        { data: "23/05/2024 às 14:32", titulo: "Demanda registrada com sucesso", descricao: "O protocolo foi gerado e encaminhado para análise do setor responsável." }
      ]
    },
    {
      protocolo: "2024 0518 0007",
      titulo: "Iluminação pública com lâmpada queimada.",
      data: "18/05/2024 às 09:15",
      status: "Em análise",
      statusColor: "bg-[#FEF7E0] text-[#B06000] border border-[#FEEFC3]",
      bulletColor: "bg-[#FBBC04]",
      endereco: "Rua das Palmeiras, nº 12 - Jardim Alvorada",
      atualizacoes: [
        { data: "18/05/2024 às 09:15", titulo: "Análise de viabilidade técnica", descricao: "Setor de iluminação está verificando o circuito elétrico da região." }
      ]
    },
    {
      protocolo: "2024 0510 0012",
      titulo: "Solicitação de poda de árvore em calçada.",
      data: "10/05/2024 às 16:45",
      status: "Registrada",
      statusColor: "bg-[#E8F0FE] text-[#1A73E8] border border-[#D2E3FC]",
      bulletColor: "bg-[#1A73E8]",
      endereco: "Alameda dos Anjos, nº 88 - Vila Nova",
      atualizacoes: [
        { data: "10/05/2024 às 16:45", titulo: "Aguardando triagem", descricao: "A demanda aguarda a vistoria preventiva do departamento de meio ambiente." }
      ]
    },
    {
      protocolo: "2024 0502 0003",
      titulo: "Limpeza de lixo e entulho em terreno público.",
      data: "02/05/2024 às 11:20",
      status: "Concluída",
      statusColor: "bg-[#E6F4EA] text-[#137333] border border-[#CEEAD6]",
      bulletColor: "bg-[#137333]",
      endereco: "Rua Bahia, Esquina com Av. Pinheiros",
      atualizacoes: [
        { data: "05/05/2024 às 14:00", titulo: "Serviço concluído", descricao: "A remoção do entulho e a limpeza completa do terreno foram realizadas com sucesso." },
        { data: "03/05/2024 às 08:30", titulo: "Caminhões de coleta deslocados", descricao: "Iniciadas as atividades de limpeza urbana no local indicado." }
      ]
    },
    {
      protocolo: "2024 0425 0004",
      titulo: "Vazamento de água na rua principal.",
      data: "25/04/2024 às 08:30",
      status: "Concluída",
      statusColor: "bg-[#E6F4EA] text-[#137333] border border-[#CEEAD6]",
      bulletColor: "bg-[#137333]",
      endereco: "Av. Principal, nº 1012 - Distrito Industrial",
      atualizacoes: [
        { data: "25/04/2024 às 16:20", titulo: "Vazamento contido e reparado", descricao: "A equipe de saneamento concluiu a troca da tubulação danificada." }
      ]
    }
  ];

  const notificacoesPublicas = [
    { id: 1, setor: "Infraestrutura", texto: "Manutenção programada na rede de distribuição de água do Centro nesta quarta-feira." },
    { id: 2, setor: "Trânsito", texto: "Avenida Principal operando em meia pista para obras de recapeamento asfáltico." },
    { id: 3, setor: "Saúde", texto: "Campanha de vacinação estendida até o próximo sábado em todas as unidades básicas." }
  ];

  const opcoesFiltro = ['Todos', 'Registrada', 'Em análise', 'Em andamento', 'Concluída'];

  const demandasFiltradas = demandas.filter(d => statusFiltro === 'Todos' || d.status === statusFiltro);

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center font-sans antialiased text-slate-800 pb-28">
      <div className="w-full max-w-[360px] flex flex-col flex-1 mx-auto px-4 relative">
        
        <div className="w-full flex items-center justify-between py-5 bg-[#F8FAFC] sticky top-0 z-10">
          <div className="flex items-center gap-1.5 -ml-1">
            <button 
              onClick={() => navigate('/AcessarDemanda')} 
              className="text-[#0B2341] p-1 cursor-pointer active:opacity-60 transition-opacity"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
              </svg>
            </button>
            <h2 className="text-[20px] font-extrabold text-[#0B2341]">
              Minhas demandas
            </h2>
          </div>
          <button 
            onClick={() => setIsNotificationsOpen(true)} 
            className="text-slate-700 p-1 -mr-1 relative cursor-pointer active:opacity-60 transition-opacity"
          >
            <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full"></span>
            <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M14.857 17.082a23.848 23.848 0 005.454-1.31A8.967 8.967 0 0118 9.75v-.7V9A6 6 0 006 9v.75a8.967 8.967 0 01-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 01-5.714 0m5.714 0a3 3 0 11-5.714 0" />
            </svg>
          </button>
        </div>

        <div className="w-full flex flex-col transition-all duration-200">
          <div className="mb-5 px-1">
            <h1 className="text-[18px] font-bold text-[#0B2341]">Olá, João da Silva</h1>
            <p className="text-gray-400 text-[13px]">Aqui estão suas solicitações registradas.</p>
          </div>

          <div className="flex justify-center gap-10 mb-5 bg-white border border-slate-100 rounded-2xl py-4 w-full shadow-3xs">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-[#E6F4EA] text-[#137333] font-black text-[18px] flex items-center justify-center border border-[#CEEAD6]">
                5
              </div>
              <div className="flex flex-col text-[11px] leading-tight text-gray-400 font-bold uppercase tracking-wider">
                <span>Total de</span>
                <span>demandas</span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-[#FEF7E0] text-[#B06000] font-black text-[18px] flex items-center justify-center border border-[#FEEFC3]">
                2
              </div>
              <div className="flex flex-col text-[11px] leading-tight text-gray-400 font-bold uppercase tracking-wider">
                <span>Em</span>
                <span>andamento</span>
              </div>
            </div>
          </div>

          <div className="w-full h-[1px] bg-slate-100 mb-4"></div>

          <div className="w-full flex items-center justify-between mb-4 px-1 relative">
            <span className="text-[14px] font-bold text-[#0B2341]">
              Histórico {statusFiltro !== 'Todos' && <span className="text-[12px] font-normal text-emerald-600 bg-emerald-50 border border-emerald-100 px-2 py-0.5 rounded-md ml-1">{statusFiltro}</span>}
            </span>
            
            <div className="relative">
              <button 
                onClick={() => setIsFilterDropdownOpen(!isFilterDropdownOpen)}
                className="flex items-center gap-1.5 text-[#288C4E] font-bold text-[12px] bg-white border border-slate-200 px-3 py-1.5 rounded-full cursor-pointer active:bg-slate-50 transition-colors"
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

          <div className="flex flex-col gap-3">
            {demandasFiltradas.length > 0 ? (
              demandasFiltradas.map((item, index) => (
                <div 
                  key={index} 
                  onClick={() => setSelectedDemanda(item)}
                  className="w-full bg-white border border-slate-100 rounded-2xl p-4 shadow-3xs flex items-center justify-between gap-3 relative cursor-pointer hover:border-slate-200 hover:shadow-2xs transition-all"
                >
                  <div className="flex-1 flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                      <div className="flex flex-col">
                        <span className="text-[11px] text-gray-400">Protocolo</span>
                        <span className="text-[15px] font-extrabold text-[#0B2341] tracking-tight">{item.protocolo}</span>
                      </div>
                      <span className={`text-[11px] font-bold px-2.5 py-1 rounded-full flex items-center gap-1.5 ${item.statusColor}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${item.bulletColor}`}></span>
                        {item.status}
                      </span>
                    </div>
                    
                    <p className="text-[13px] text-slate-600 font-medium pr-2 leading-snug line-clamp-2">
                      {item.titulo}
                    </p>

                    <div className="text-[11px] text-gray-400 flex items-center gap-1.5 mt-1">
                      <svg className="w-3.5 h-3.5 text-gray-400" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5" />
                      </svg>
                      {item.data}
                    </div>
                  </div>

                  <svg className="w-5 h-5 text-gray-400 flex-shrink-0" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                  </svg>
                </div>
              ))
            ) : (
              <div className="text-center py-8 text-gray-400 text-[13px]">
                Nenhuma demanda encontrada com este status.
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
              <strong>Toque em uma demanda para ver os detalhes.</strong><br />Acompanhe o status e as atualizações da sua solicitação.
            </p>
          </div>
        </div>

      </div>

      <button 
        onClick={() => navigate('/RegistrarDemanda')}
        className="fixed bottom-24 right-6 w-14 h-14 bg-[#288C4E] text-white rounded-full shadow-lg flex items-center justify-center cursor-pointer active:scale-95 transition-all z-40 hover:bg-[#1f6d3d]"
      >
        <svg className="w-7 h-7" fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
        </svg>
      </button>

      <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-slate-100 h-20 px-8 flex items-center justify-around z-40 shadow-md">
        <button 
          onClick={() => {}} 
          className="flex flex-col items-center gap-1 relative h-full justify-center px-4 cursor-pointer text-[#288C4E]"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
          <span className="text-[11px] font-bold">Minhas demandas</span>
          <div className="absolute top-0 left-0 right-0 h-[3px] bg-[#288C4E] rounded-b-full"></div>
        </button>
        
        <button 
          onClick={() => navigate('/AvisosPrefeitura')} 
          className="flex flex-col items-center gap-1 relative h-full justify-center px-4 cursor-pointer transition-colors text-gray-400"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M15.536 8.464a5 5 0 010 7.072M17.914 18A9 9 0 105.106 5.106M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9" />
          </svg>
          <span className="text-[11px] font-bold">Avisos</span>
        </button>
      </nav>

      {isNotificationsOpen && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-end justify-center z-50">
          <div className="bg-white w-full max-w-[360px] rounded-t-3xl p-6 flex flex-col max-h-[85vh] shadow-xl overflow-y-auto overflow-x-hidden">
            <div className="flex items-center justify-between mb-6 sticky top-0 bg-white pb-2 z-10">
              <div className="flex flex-col">
                <span className="text-[11px] text-gray-400 font-medium">Mural Geral</span>
                <span className="text-[16px] font-black text-[#0B2341]">Avisos e Alertas</span>
              </div>
              <button onClick={() => setIsNotificationsOpen(false)} className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-gray-500 font-bold text-[14px] cursor-pointer">
                ✕
              </button>
            </div>

            <div className="flex flex-col gap-5 pr-1">
              <div className="flex flex-col gap-3">
                {notificacoesPublicas.map((notif) => (
                  <div key={notif.id} className="border-l-4 border-amber-500 bg-slate-50 p-4 rounded-r-xl border border-slate-100 flex flex-col gap-1">
                    <span className="text-[11px] font-bold text-amber-600 uppercase tracking-wider">{notif.setor}</span>
                    <p className="text-[13px] text-slate-700 font-medium leading-relaxed">{notif.texto}</p>
                  </div>
                ))}
              </div>

              <button 
                onClick={() => setIsNotificationsOpen(false)} 
                className="w-full bg-[#288C4E] text-white font-bold h-[50px] rounded-xl shadow-sm mt-4 active:bg-[#1f6d3d] transition-colors cursor-pointer"
              >
                Fechar avisos
              </button>
            </div>
          </div>
        </div>
      )}

      {selectedDemanda && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-end justify-center z-50">
          <div className="bg-white w-full max-w-[360px] rounded-t-3xl p-6 flex flex-col max-h-[85vh] shadow-xl overflow-y-auto overflow-x-hidden">
            <div className="flex items-center justify-between mb-6 sticky top-0 bg-white pb-2 z-10">
              <div className="flex flex-col">
                <span className="text-[11px] text-gray-400 font-medium">Protocolo</span>
                <span className="text-[16px] font-black text-[#0B2341]"> {selectedDemanda.protocolo}</span>
              </div>
              <button onClick={() => setSelectedDemanda(null)} className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-gray-500 font-bold text-[14px] cursor-pointer">
                ✕
              </button>
            </div>

            <div className="flex flex-col gap-5 pr-1">
              <div className="flex items-center justify-between bg-slate-50 p-3 rounded-xl border border-slate-100">
                <span className="text-[13px] font-bold text-[#0B2341]">Status Atual:</span>
                <span className={`text-[12px] font-bold px-3 py-1 rounded-full ${selectedDemanda.statusColor}`}>
                  {selectedDemanda.status}
                </span>
              </div>

              <div className="flex flex-col gap-1">
                <span className="text-[12px] font-bold text-gray-400">Detalhamento do problema</span>
                <p className="text-[14px] text-slate-700 leading-relaxed bg-slate-50/50 p-3 rounded-xl border border-slate-100">
                  {selectedDemanda.titulo}
                </p>
              </div>

              <div className="flex flex-col gap-1">
                <span className="text-[12px] font-bold text-gray-400">Localização informada</span>
                <div className="flex items-start gap-2 text-[13px] text-slate-700 bg-slate-50/50 p-3 rounded-xl border border-slate-100">
                  <svg className="w-4 h-4 text-gray-400 mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z" />
                  </svg>
                  <span>{selectedDemanda.endereco}</span>
                </div>
              </div>

              <div className="flex flex-col gap-2.5 mt-1">
                <span className="text-[13px] font-bold text-[#0B2341]">Histórico de Atualizações</span>
                <div className="flex flex-col gap-4 relative pl-3 before:content-[''] before:absolute before:left-[4px] before:top-2 before:bottom-2 before:w-[1.5px] before:bg-slate-200">
                  {selectedDemanda.atualizacoes?.map((att: any, idx: number) => (
                    <div key={idx} className="flex flex-col gap-0.5 relative">
                      <div className={`absolute -left-[12.5px] top-1.5 w-2 h-2 rounded-full border bg-white ${idx === 0 ? 'border-emerald-500 ring-2 ring-emerald-100' : 'border-slate-300'}`}></div>
                      <span className="text-[10px] text-gray-400 font-medium">{att.data}</span>
                      <h4 className="text-[13px] font-bold text-[#0B2341] leading-snug">{att.titulo}</h4>
                      <p className="text-[12px] text-slate-500 leading-normal">{att.descricao}</p>
                    </div>
                  ))}
                </div>
              </div>

              <button 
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