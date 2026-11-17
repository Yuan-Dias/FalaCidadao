import { useState, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { cpfValido } from '../utils/cpf.js';
import { demandaService } from '../services/demandaService.js';
import { uploadService } from '../services/uploadService.js';
import { toastService } from '../services/toast.js';

export default function RegistrarDemanda() {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [cpf, setCpf] = useState(() => {
    const salvo = demandaService.getCpfArmazenado() || '';
    if (salvo && salvo.length === 11) {
      return salvo.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
    }
    return '';
  });
  const [descricao, setDescricao] = useState('');
  const [endereco, setEndereco] = useState('');
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [obtendoLocalizacao, setObtendoLocalizacao] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erroCpf, setErroCpf] = useState<string | null>(null);

  // Estados de upload de anexo
  const [fotoUrl, setFotoUrl] = useState<string | null>(null);
  const [fotoPreview, setFotoPreview] = useState<string | null>(null);
  const [nomeArquivoFoto, setNomeArquivoFoto] = useState<string | null>(null);
  const [enviandoFoto, setEnviandoFoto] = useState(false);

  // Cálculo de progresso dinâmico do formulário
  const isCpfOk = useMemo(() => {
    const limpo = cpf.replace(/\D/g, '');
    return limpo.length === 11 && cpfValido(limpo);
  }, [cpf]);

  const isFotoOk = useMemo(() => {
    return Boolean(fotoPreview || fotoUrl);
  }, [fotoPreview, fotoUrl]);

  const isDescricaoOk = useMemo(() => {
    return descricao.trim().length >= 10;
  }, [descricao]);

  const progresso = useMemo(() => {
    let p = 15;
    if (isCpfOk) p += 25;
    if (isFotoOk) p += 30;
    if (isDescricaoOk) p += 30;
    return p;
  }, [isCpfOk, isFotoOk, isDescricaoOk]);

  const prontoParaEnviar = isCpfOk && isFotoOk && isDescricaoOk && !enviandoFoto && !obtendoLocalizacao;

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

  /**
   * Captura automática da localização via GPS do dispositivo quando a foto é tirada/selecionada.
   */
  const handleObterLocalizacaoAutomatica = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      toastService.warning('Geolocalização não é suportada pelo seu dispositivo.');
      if (!endereco) {
        setEndereco('Localização aproximada (dispositivo sem GPS)');
      }
      return;
    }

    setObtendoLocalizacao(true);

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lon = pos.coords.longitude;
        setLatitude(lat);
        setLongitude(lon);

        // Tenta obter o nome legível da rua via geocodificação reversa
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&zoom=18&addressdetails=1`,
            {
              headers: { 'Accept-Language': 'pt-BR' },
              signal: AbortSignal.timeout(3500),
            }
          );

          if (res.ok) {
            const data = await res.json();
            if (data && data.display_name) {
              const road = data.address?.road || data.address?.suburb || '';
              const city = data.address?.city || data.address?.town || data.address?.municipality || '';
              const shortAddress = road && city ? `${road}, ${city}` : data.display_name;
              setEndereco(shortAddress);
              setObtendoLocalizacao(false);
              toastService.success('Localização capturada automaticamente com a foto!');
              return;
            }
          }
        } catch {
          // Fallback silencioso para coordenadas
        }

        setEndereco(`Localização GPS (${lat.toFixed(5)}, ${lon.toFixed(5)})`);
        setObtendoLocalizacao(false);
        toastService.success('Coordenadas GPS capturadas automaticamente!');
      },
      (err) => {
        setObtendoLocalizacao(false);
        if (err.code === 1) {
          toastService.warning('Permissão de GPS necessária para registrar a localização da foto.');
          setEndereco('Localização do anexo (permissão GPS não concedida)');
        } else {
          toastService.warning('Não foi possível obter o sinal GPS do dispositivo no momento.');
          setEndereco('Localização aproximada da foto');
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const handleSelecionarFoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const file = files[0];
    if (!file) return;

    try {
      uploadService.validarArquivo(file);
    } catch (err: any) {
      toastService.warning(err.message || 'Arquivo inválido.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    // Puxa a localização automática imediatamente ao anexar/tirar a foto
    handleObterLocalizacaoAutomatica();

    // Cria preview local imediato
    const objectUrl = URL.createObjectURL(file);
    setFotoPreview(objectUrl);
    setNomeArquivoFoto(file.name);
    setEnviandoFoto(true);

    try {
      const url = await uploadService.uploadFoto(file);
      setFotoUrl(url);
      toastService.success('Foto enviada com sucesso!');
    } catch {
      toastService.error('Falha ao enviar foto. Tente novamente ou envie sem anexo.');
      setFotoUrl(null);
      setFotoPreview(null);
      setNomeArquivoFoto(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    } finally {
      setEnviandoFoto(false);
    }
  };

  const handleRemoverFoto = () => {
    if (fotoPreview) {
      URL.revokeObjectURL(fotoPreview);
    }
    setFotoUrl(null);
    setFotoPreview(null);
    setNomeArquivoFoto(null);
    setEndereco('');
    setLatitude(null);
    setLongitude(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleEnviar = async (e: React.FormEvent) => {
    e.preventDefault();

    if (enviandoFoto) {
      toastService.warning('Aguarde o término do envio da foto para prosseguir.');
      return;
    }

    if (obtendoLocalizacao) {
      toastService.warning('Aguarde a captura automática da localização GPS.');
      return;
    }

    const cpfLimpo = cpf.replace(/\D/g, '');
    if (!cpfValido(cpfLimpo)) {
      setErroCpf('Informe um CPF válido para prosseguir.');
      toastService.error('CPF inválido. Verifique os dígitos informados.');
      return;
    }

    if (!descricao.trim()) {
      toastService.warning('Descreva o problema ou solicitação.');
      return;
    }

    // Garante que a foto e localização estejam presentes
    let enderecoFinal = endereco.trim();
    if (!enderecoFinal) {
      if (!fotoUrl && !fotoPreview) {
        toastService.warning('Tire ou anexe uma foto da ocorrência para capturar a localização.');
        fileInputRef.current?.click();
        return;
      }
      enderecoFinal = 'Localização registrada via foto';
    }

    setEnviando(true);

    try {
      const res = await demandaService.criar({
        cpf: cpfLimpo,
        descricao: descricao.trim(),
        endereco: enderecoFinal,
        fotoUrl: fotoUrl ?? null,
        latitude,
        longitude,
      });

      toastService.success('Demanda registrada com sucesso!');
      navigate('/ConfirmacaoProtocolo', {
        state: {
          protocolo: res.protocolo,
          demanda: res.dados,
        },
      });
    } catch {
      setEnviando(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center px-4 py-4 font-sans antialiased text-slate-800 pb-12">
      <div className="w-full max-w-[380px] flex flex-col flex-1 mx-auto animate-fade-in">
        
        {/* Header com botão de voltar */}
        <div className="w-full flex items-center justify-between mb-4 py-2">
          <button 
            type="button"
            onClick={() => navigate(-1)} 
            className="text-slate-800 p-2 -ml-2 cursor-pointer hover:bg-slate-200/60 rounded-xl transition-all focus:outline-none focus:ring-2 focus:ring-[#288C4E] active:scale-95"
            disabled={enviando}
            aria-label="Voltar"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
            </svg>
          </button>
          <h2 className="text-[18px] font-black text-[#0B2341]">
            Nova Demanda
          </h2>
          <div className="w-8"></div>
        </div>

        {/* Barra de Progresso Dinâmica */}
        <div className="w-full bg-white border border-slate-200/80 rounded-2xl p-3.5 mb-5 shadow-2xs">
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 mb-2">
            <span>Progresso da solicitação</span>
            <span className="text-[#288C4E] font-black">{progresso}%</span>
          </div>
          <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
            <div 
              className="bg-gradient-to-r from-[#21844C] to-[#288C4E] h-2 rounded-full transition-all duration-300 ease-out"
              style={{ width: `${progresso}%` }}
            ></div>
          </div>
          <div className="flex items-center justify-between text-[10px] text-gray-400 mt-2 px-0.5">
            <span className={isCpfOk ? 'text-[#288C4E] font-bold flex items-center gap-0.5' : ''}>
              {isCpfOk ? '✓ CPF' : '• CPF'}
            </span>
            <span className={isFotoOk ? 'text-[#288C4E] font-bold flex items-center gap-0.5' : ''}>
              {isFotoOk ? '✓ Foto & GPS' : '• Foto & GPS'}
            </span>
            <span className={isDescricaoOk ? 'text-[#288C4E] font-bold flex items-center gap-0.5' : ''}>
              {isDescricaoOk ? '✓ Descrição' : '• Descrição'}
            </span>
          </div>
        </div>

        {/* Formulário Principal */}
        <form onSubmit={handleEnviar} className="w-full flex flex-col flex-1 gap-4">
          
          {/* Card 1: CPF */}
          <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-2xs flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <label htmlFor="cpf-field" className="text-[13px] font-bold text-[#0B2341] flex items-center gap-1.5">
                <span>1. Seu CPF</span>
                <span className="text-red-500 font-bold">*</span>
              </label>
              {isCpfOk && (
                <span className="text-[11px] font-bold text-[#288C4E] bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                  Válido ✓
                </span>
              )}
            </div>

            <input 
              id="cpf-field"
              type="text" 
              value={cpf}
              onChange={handleCpfChange}
              placeholder="000.000.000-00" 
              aria-required="true"
              aria-invalid={!!erroCpf}
              aria-describedby={erroCpf ? "erro-cpf" : undefined}
              className={`w-full h-[48px] border rounded-xl px-4 text-[15px] font-medium focus:outline-none focus:ring-2 focus:ring-[#288C4E] focus:ring-offset-1 transition-all ${
                erroCpf ? 'border-red-500 bg-red-50/20 focus:border-red-600 focus:ring-red-400' : isCpfOk ? 'border-emerald-300 bg-emerald-50/20' : 'border-slate-200 bg-slate-50/50 focus:border-[#288C4E]'
              }`} 
              disabled={enviando}
              required 
            />
            {erroCpf ? (
              <span id="erro-cpf" role="alert" className="text-[12px] text-red-500 font-medium">{erroCpf}</span>
            ) : (
              <span className="text-[11px] text-gray-400 flex items-center gap-1">
                🔒 Seus dados são protegidos e mascarados conforme a LGPD.
              </span>
            )}
          </div>

          {/* Card 2: Foto com Localização Automática */}
          <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-2xs flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <div className="flex flex-col">
                <label className="text-[13px] font-bold text-[#0B2341] flex items-center gap-1.5">
                  <span>2. Foto & Localização</span>
                  <span className="text-red-500 font-bold">*</span>
                </label>
                <span className="text-[11px] text-gray-400">O GPS é capturado na hora em que você fotografa</span>
              </div>
              {isFotoOk && !enviandoFoto && (
                <span className="text-[11px] font-bold text-[#288C4E] bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                  Pronto ✓
                </span>
              )}
            </div>

            <input 
              type="file"
              ref={fileInputRef}
              accept="image/*"
              onChange={handleSelecionarFoto}
              className="hidden"
            />

            {fotoPreview ? (
              <div className="w-full bg-emerald-50/40 border border-emerald-200/70 rounded-xl p-3 flex items-center justify-between gap-3 animate-fade-in">
                <img 
                  src={fotoPreview} 
                  alt="Pré-visualização" 
                  className="w-16 h-16 object-cover rounded-xl border border-emerald-200 flex-shrink-0 shadow-2xs" 
                />
                <div className="flex flex-col flex-1 min-w-0">
                  <span className="text-[13px] font-bold text-slate-800 truncate">
                    {nomeArquivoFoto || 'Foto registrada'}
                  </span>
                  {enviandoFoto ? (
                    <span className="text-[11px] text-emerald-700 font-medium flex items-center gap-1.5 mt-0.5">
                      <svg className="w-3.5 h-3.5 animate-spin" viewBox="0 0 24 24" fill="none">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path>
                      </svg>
                      Enviando imagem...
                    </span>
                  ) : (
                    <span className="text-[11px] text-emerald-700 font-bold flex items-center gap-1 mt-0.5">
                      <svg className="w-3.5 h-3.5 text-emerald-700" fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                      </svg>
                      Foto anexada com sucesso
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={handleRemoverFoto}
                  disabled={enviando || enviandoFoto}
                  className="p-2 text-slate-400 hover:text-red-500 rounded-xl cursor-pointer transition-colors active:scale-95"
                  title="Trocar ou remover foto"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
                  </svg>
                </button>
              </div>
            ) : (
              <button 
                type="button" 
                onClick={() => {
                  handleObterLocalizacaoAutomatica();
                  fileInputRef.current?.click();
                }}
                disabled={enviando}
                className="w-full h-[105px] border-2 border-dashed border-[#288C4E]/40 bg-emerald-50/30 hover:bg-emerald-50/60 rounded-2xl flex flex-col items-center justify-center gap-1 text-slate-700 active:scale-[0.99] transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#288C4E]"
              >
                <div className="w-11 h-11 rounded-2xl bg-emerald-100/80 text-[#288C4E] flex items-center justify-center shadow-3xs mb-0.5">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6.827 6.175A2.31 2.31 0 015.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 00-1.134-.175 2.31 2.31 0 01-1.64-1.055l-.822-1.316a2.192 2.192 0 00-1.736-1.039 48.774 48.774 0 00-5.232 0 2.192 2.192 0 00-1.736 1.039l-.821 1.316z" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 12.75a4.5 4.5 0 11-9 0 4.5 4.5 0 019 0zM18.75 10.5h.008v.008h-.008V10.5z" />
                  </svg>
                </div>
                <span className="text-[13px] font-black text-[#0B2341]">Tirar foto ou escolher arquivo</span>
                <span className="text-[11px] text-emerald-800 font-semibold">📍 Puxa endereço e GPS na mesma hora</span>
              </button>
            )}

            {/* Status do GPS */}
            {obtendoLocalizacao ? (
              <div className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 flex items-center gap-3">
                <svg className="w-5 h-5 text-[#288C4E] animate-spin flex-shrink-0" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path>
                </svg>
                <div className="flex flex-col">
                  <span className="text-[12px] font-bold text-[#0B2341]">Obtendo coordenadas GPS...</span>
                  <span className="text-[10px] text-gray-400">Identificando o local exato da foto</span>
                </div>
              </div>
            ) : endereco ? (
              <div className="w-full bg-[#F4F9F5] border border-[#E8F3EB] rounded-xl p-3 flex items-start justify-between gap-2.5">
                <div className="flex items-start gap-2.5 min-w-0 flex-1">
                  <div className="w-7 h-7 rounded-lg bg-emerald-100 text-[#288C4E] flex items-center justify-center flex-shrink-0 mt-0.5">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z" />
                    </svg>
                  </div>
                  <div className="flex flex-col min-w-0 flex-1">
                    <span className="text-[10px] font-black text-[#288C4E] uppercase tracking-wider">Local GPS Confirmado</span>
                    <span className="text-[12px] font-semibold text-slate-800 leading-snug mt-0.5 break-words">{endereco}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleObterLocalizacaoAutomatica}
                  title="Recapturar sinal GPS"
                  disabled={obtendoLocalizacao || enviando}
                  className="text-gray-400 hover:text-[#288C4E] p-1.5 rounded-lg cursor-pointer transition-colors"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99" />
                  </svg>
                </button>
              </div>
            ) : null}
          </div>

          {/* Card 3: Descrição da Demanda */}
          <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-2xs flex flex-col gap-2 relative">
            <div className="flex items-center justify-between">
              <label htmlFor="descricao-field" className="text-[13px] font-bold text-[#0B2341] flex items-center gap-1.5">
                <span>3. Descrição do Problema</span>
                <span className="text-red-500 font-bold">*</span>
              </label>
              <span className={`text-[11px] font-bold ${descricao.length >= 10 ? 'text-[#288C4E]' : 'text-gray-400'}`}>
                {descricao.length}/500
              </span>
            </div>

            <textarea 
              id="descricao-field"
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              placeholder="Descreva o que está acontecendo (ex: buraco na via, lâmpada queimada, vazamento de água)..." 
              aria-required="true"
              className="w-full h-[115px] border border-slate-200 bg-slate-50/50 rounded-xl p-3.5 text-[14px] leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#288C4E] focus:ring-offset-1 focus:border-[#288C4E] resize-none transition-all" 
              maxLength={500} 
              disabled={enviando}
              required 
            />
          </div>

          {/* Dica do Setor Automático */}
          <div className="w-full bg-[#F4F9F5] border border-[#E8F3EB] rounded-2xl p-3 flex gap-3 items-center shadow-3xs">
            <div className="w-9 h-9 bg-white rounded-xl flex items-center justify-center flex-shrink-0 text-[#288C4E] shadow-2xs">
              ⚡
            </div>
            <div className="flex flex-col">
              <span className="text-[12px] font-bold text-[#0B2341]">Triagem inteligente</span>
              <p className="text-gray-500 text-[11px] leading-tight">O setor correto (Iluminação, Obras, Limpeza, etc.) será direcionado automaticamente.</p>
            </div>
          </div>

          {/* Botão de Envio Principal */}
          <button 
            type="submit" 
            disabled={enviando || enviandoFoto || obtendoLocalizacao}
            className={`w-full font-black h-[54px] rounded-2xl shadow-md mt-2 flex items-center justify-center gap-2.5 transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#288C4E] focus:ring-offset-2 ${
              prontoParaEnviar
                ? 'bg-gradient-to-r from-[#21844C] to-[#288C4E] hover:from-[#1b6b3e] hover:to-[#21844C] text-white active:scale-[0.98] shadow-lg'
                : 'bg-slate-800 text-white hover:bg-slate-900 active:scale-[0.98]'
            } disabled:opacity-60 disabled:cursor-not-allowed`}
          >
            {enviando ? (
              <>
                <svg className="w-5 h-5 animate-spin" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path>
                </svg>
                <span>Registrando na Prefeitura...</span>
              </>
            ) : (
              <>
                <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 12L3.269 3.126A59.768 59.768 0 0121.485 12 59.77 59.77 0 013.27 20.876L5.999 12zm0 0h7.5" />
                </svg>
                <span>Enviar Demanda</span>
              </>
            )}
          </button>

        </form>
      </div>
    </div>
  );
}
