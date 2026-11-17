import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { cpfValido, formataCpf } from '../utils/cpf.js';
import { demandaService } from '../services/demandaService.js';
import { toastService } from '../services/toast.js';

export default function AcessarDemanda() {
  const navigate = useNavigate();
  const [cpf, setCpf] = useState(() => {
    const salvo = demandaService.getCpfArmazenado();
    return salvo ? formataCpf(salvo) : '';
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

  const handleAcessar = async (e: React.FormEvent) => {
    e.preventDefault();

    const cpfLimpo = cpf.replace(/\D/g, '');
    if (!cpfValido(cpfLimpo)) {
      setErroCpf('Informe um CPF válido para prosseguir.');
      toastService.error('CPF inválido. Verifique os dígitos informados.');
      return;
    }

    setCarregando(true);

    try {
      // Registra ou recupera cidadão no backend
      await demandaService.registrarCidadao(cpfLimpo);
      navigate('/HomeDemandas', { state: { cpf: cpfLimpo } });
    } catch {
      setCarregando(false);
    }
  };

  return (
    <div className="min-h-screen bg-white flex flex-col items-center px-6 py-6 font-sans antialiased text-slate-800">
      <div className="w-full max-w-[360px] flex flex-col flex-1 mx-auto">
        
        <div className="w-full flex items-center justify-between mb-8 relative py-2">
          <button 
            type="button"
            onClick={() => navigate('/')} 
            aria-label="Voltar para a página inicial"
            className="text-slate-800 p-1 -ml-1 cursor-pointer hover:bg-gray-100 rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-[#288C4E]"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
            </svg>
          </button>
          <h2 className="text-[17px] font-bold text-[#0B2341]">
            Acessar minhas demandas
          </h2>
          <div className="w-6"></div>
        </div>

        <div className="flex flex-col items-center text-center mb-8">
          <div className="w-16 h-16 bg-[#F4F9F5] rounded-2xl flex items-center justify-center mb-6 shadow-3xs">
            <svg className="w-8 h-8 text-[#288C4E]" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
            </svg>
          </div>
          <h1 className="text-[20px] font-extrabold text-[#0B2341] mb-2 tracking-tight">
            Acompanhe suas demandas
          </h1>
          <p className="text-gray-400 text-[14px] leading-relaxed max-w-[270px]">
            Informe o CPF utilizado no registro para visualizar suas manifestações em andamento.
          </p>
        </div>

        <form onSubmit={handleAcessar} className="w-full flex flex-col flex-1">
          <div className="w-full bg-[#F8FAFC] border border-gray-100 rounded-3xl p-6 mb-6 shadow-xs">
            <div className="flex flex-col gap-2">
              <label htmlFor="cpf-input" className="text-[14px] font-bold text-[#0B2341]">CPF <span className="text-red-500">*</span></label>
              <input 
                id="cpf-input"
                type="text" 
                inputMode="numeric"
                autoComplete="off"
                value={cpf}
                onChange={handleCpfChange}
                placeholder="000.000.000-00" 
                aria-required="true"
                aria-invalid={!!erroCpf}
                aria-describedby={erroCpf ? "erro-cpf" : undefined}
                className={`w-full h-[54px] bg-white border rounded-xl px-4 text-[16px] focus:outline-none focus:ring-2 focus:ring-[#288C4E] focus:ring-offset-1 transition-colors ${
                  erroCpf ? 'border-red-500 focus:border-red-600 focus:ring-red-400' : 'border-gray-200 focus:border-[#288C4E]'
                }`}
                disabled={carregando}
                required
              />
              {erroCpf ? (
                <span id="erro-cpf" role="alert" className="text-[12px] text-red-500 font-medium">{erroCpf}</span>
              ) : (
                <div className="flex items-center gap-2 mt-2">
                  <svg className="w-4 h-4 text-[#288C4E]" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
                  </svg>
                  <span className="text-[11px] text-gray-400 font-medium">
                    Seus dados estão protegidos por criptografia.
                  </span>
                </div>
              )}
            </div>
          </div>

          <button 
            type="submit" 
            disabled={carregando}
            className="w-full bg-[#288C4E] hover:bg-[#1f6d3d] active:bg-[#18532f] text-white font-bold h-[56px] rounded-xl flex items-center justify-center gap-3 shadow-sm transition-all cursor-pointer mb-6 disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {carregando ? (
              <>
                <svg className="w-5 h-5 animate-spin" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path>
                </svg>
                <span className="text-[16px]">Localizando demandas...</span>
              </>
            ) : (
              <>
                <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 10.5V6.75a4.5 4.5 0 119 0v3.75M3.75 21.75h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H3.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
                </svg>
                <span className="text-[16px]">Acessar minhas demandas</span>
              </>
            )}
          </button>
        </form>

        <div className="w-full bg-[#F8FAFC] border-2 border-emerald-100 rounded-xl p-4 flex gap-4 mt-auto shadow-sm">
          <div className="flex-shrink-0 flex items-start mt-0.5">
            <svg className="w-6 h-6 text-[#288C4E]" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M11.25 11.25l.041-.02a.75.75 0 011.063.852l-.708 2.836a.75.75 0 001.063.853l.041-.021M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9-3.75h.008v.008H12V8.25z" />
            </svg>
          </div>
          <div className="flex flex-col">
            <span className="text-[14px] font-bold text-gray-700 mb-1">Por que precisamos do CPF?</span>
            <p className="text-[12px] text-gray-500 leading-relaxed">
              Utilizamos seu CPF exclusivamente para localizar as manifestações que você registrou e garantir a sua privacidade.
            </p>
          </div>
        </div>

      </div>
    </div>
  );
}
