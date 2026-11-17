import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { cpfValido, mascararCpf } from '../utils/cpf.js';
import { demandaService } from '../services/demandaService.js';
import { toastService } from '../services/toast.js';

export default function AcessarDemanda() {
  const navigate = useNavigate();
  const cpfSalvo = demandaService.getCpfArmazenado();
  const [cpf, setCpf] = useState(() => {
    if (cpfSalvo && cpfSalvo.length === 11) {
      return cpfSalvo.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
    }
    return '';
  });
  const [carregando, setCarregando] = useState(false);
  const [erroCpf, setErroCpf] = useState<string | null>(null);

  const handleCpfChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let value = e.target.value.replace(/\D/g, '');
    if (value.length > 11) value = value.slice(0, 11);

    if (value.length === 11) {
      if (!cpfValido(value)) {
        setErroCpf('CPF inválido. Verifique os números informados.');
      } else {
        setErroCpf(null);
      }
    } else {
      setErroCpf(null);
    }

    if (value.length <= 11) {
      value = value.replace(/(\d{3})(\d)/, '$1.$2');
      value = value.replace(/(\d{3})(\d)/, '$1.$2');
      value = value.replace(/(\d{3})(\d{1,2})$/, '$1-$2');
    }
    setCpf(value);
  };

  const handleAcessarComCpf = async (cpfParaAcessar: string) => {
    const cpfLimpo = cpfParaAcessar.replace(/\D/g, '');
    if (!cpfValido(cpfLimpo)) {
      setErroCpf('Informe um CPF válido para prosseguir.');
      toastService.error('CPF inválido. Verifique os dígitos informados.');
      return;
    }

    setCarregando(true);

    try {
      await demandaService.registrarCidadao(cpfLimpo);
      navigate('/HomeDemandas', { state: { cpf: cpfLimpo } });
    } catch {
      setCarregando(false);
    }
  };

  const handleAcessar = (e: React.FormEvent) => {
    e.preventDefault();
    handleAcessarComCpf(cpf);
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-white via-[#F8FAFC] to-[#F1F5F9] flex flex-col items-center px-5 py-6 font-sans antialiased text-slate-800">
      <div className="w-full max-w-[390px] flex flex-col flex-1 mx-auto animate-fade-in">
        
        {/* Header */}
        <div className="w-full flex items-center justify-between mb-6 py-2">
          <button 
            type="button"
            onClick={() => navigate('/')} 
            aria-label="Voltar para a página inicial"
            className="text-slate-800 p-2 -ml-2 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer active:scale-95"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
            </svg>
          </button>
          <h2 className="text-[17px] font-black text-[#0B2341]">
            Identificação do Cidadão
          </h2>
          <div className="w-8"></div>
        </div>

        {/* Hero */}
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-16 h-16 bg-[#F4F9F5] border border-emerald-100 rounded-2xl flex items-center justify-center mb-4 shadow-3xs text-2xl">
            📋
          </div>
          <h1 className="text-[22px] font-black text-[#0B2341] mb-1.5 tracking-tight">
            Consulte suas Demandas
          </h1>
          <p className="text-slate-500 text-[13px] leading-relaxed max-w-[280px]">
            Informe seu CPF para consultar o andamento oficial de todas as suas solicitações.
          </p>
        </div>

        {/* Card de Atalho de Sessão se houver CPF Salvo */}
        {cpfSalvo && cpfSalvo.length === 11 && (
          <div className="w-full bg-emerald-50/70 border border-emerald-200/80 rounded-2xl p-4 mb-4 flex items-center justify-between gap-3 shadow-2xs">
            <div className="flex flex-col min-w-0">
              <span className="text-[11px] font-bold text-emerald-800 uppercase tracking-wider">Acesso Rápido</span>
              <span className="text-[14px] font-black text-slate-800 font-mono truncate">{mascararCpf(cpfSalvo)}</span>
            </div>
            <button
              type="button"
              onClick={() => handleAcessarComCpf(cpfSalvo)}
              disabled={carregando}
              className="bg-[#288C4E] hover:bg-[#1f6d3d] text-white font-bold text-[12px] px-3.5 py-2 rounded-xl transition-all cursor-pointer shadow-xs active:scale-95 flex-shrink-0"
            >
              Entrar direto →
            </button>
          </div>
        )}

        {/* Formulário com CPF */}
        <form onSubmit={handleAcessar} className="w-full flex flex-col flex-1">
          <div className="w-full bg-white border border-slate-200/80 rounded-3xl p-5 mb-5 shadow-xs">
            <div className="flex flex-col gap-2">
              <label htmlFor="cpf-input" className="text-[13px] font-bold text-[#0B2341] flex items-center gap-1">
                <span>Digitar CPF</span>
                <span className="text-red-500 font-bold">*</span>
              </label>
              
              <div className="relative">
                <input 
                  id="cpf-input"
                  type="text" 
                  value={cpf}
                  onChange={handleCpfChange}
                  placeholder="000.000.000-00" 
                  aria-required="true"
                  aria-invalid={!!erroCpf}
                  aria-describedby={erroCpf ? "erro-cpf" : undefined}
                  className={`w-full h-[52px] border rounded-2xl px-4 text-[16px] font-medium tracking-wide focus:outline-none focus:ring-2 focus:ring-[#288C4E] focus:ring-offset-1 transition-all ${
                    erroCpf ? 'border-red-500 bg-red-50/20 focus:border-red-600 focus:ring-red-400' : 'border-slate-200 bg-slate-50/50 focus:border-[#288C4E]'
                  }`} 
                  disabled={carregando}
                  required 
                />
              </div>

              {erroCpf ? (
                <span id="erro-cpf" role="alert" className="text-[12px] text-red-500 font-medium px-1">{erroCpf}</span>
              ) : (
                <span className="text-[11px] text-gray-400 px-1 mt-0.5">
                  🛡️ Consulta segura: seus dados são cifrados em conformidade com a LGPD.
                </span>
              )}
            </div>

            <button 
              type="submit" 
              disabled={carregando}
              className="w-full bg-gradient-to-r from-[#21844C] to-[#288C4E] hover:from-[#1b6b3e] hover:to-[#21844C] text-white font-black h-[52px] rounded-2xl shadow-md mt-5 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {carregando ? (
                <>
                  <svg className="w-5 h-5 animate-spin" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path>
                  </svg>
                  <span>Buscando manifestações...</span>
                </>
              ) : (
                <span>Acessar Painel</span>
              )}
            </button>
          </div>

          {/* Dica de Acompanhamento */}
          <div className="w-full bg-white/70 border border-slate-200/60 rounded-2xl p-4 flex gap-3 items-center mt-auto shadow-3xs">
            <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center text-sm font-bold flex-shrink-0">
              ℹ
            </div>
            <p className="text-[12px] text-slate-500 leading-snug">
              Não lembra se registrou? Informe seu CPF e consulte todas as demandas ligadas a você.
            </p>
          </div>

        </form>
      </div>
    </div>
  );
}
