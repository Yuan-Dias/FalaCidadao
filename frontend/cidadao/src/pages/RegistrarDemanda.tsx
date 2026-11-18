import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { cpfValido, formataCpf } from '../utils/cpf.js';
import { demandaService } from '../services/demandaService.js';
import { uploadService } from '../services/uploadService.js';
import { toastService } from '../services/toast.js';
import CameraCapture, { type DadosCapturaGps } from '../components/CameraCapture.js';
import { REGRAS_DEMANDA } from '@falacidadao/shared';

export default function RegistrarDemanda() {
  const navigate = useNavigate();

  const [cpf, setCpf] = useState(() => {
    const salvo = demandaService.getCpfArmazenado();
    return salvo ? formataCpf(salvo) : '';
  });
  const [descricao, setDescricao] = useState('');
  const [endereco, setEndereco] = useState('');
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [precisao, setPrecisao] = useState<number | null>(null);
  const [uploadToken, setUploadToken] = useState<string | null>(null);
  const [geoToken, setGeoToken] = useState<string | null>(null);
  const [fotoPreview, setFotoPreview] = useState<string | null>(null);

  const [cameraAberta, setCameraAberta] = useState(false);
  const [processandoCaptura, setProcessandoCaptura] = useState(false);
  const [etapaStatus, setEtapaStatus] = useState<string>('');
  const [erroBloqueante, setErroBloqueante] = useState<string | null>(null);

  const [enviando, setEnviando] = useState(false);
  const [erroCpf, setErroCpf] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (fotoPreview) {
        URL.revokeObjectURL(fotoPreview);
      }
    };
  }, [fotoPreview]);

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
   * Disparado após a captura do frame na câmera acoplado à localização GPS fresca (Seção 7).
   * Invalida qualquer dado de captura anterior e processa a geocodificação e upload seguro.
   */
  const handleFotoCapturada = async (fotoBlob: Blob, dadosGps: DadosCapturaGps) => {
    setCameraAberta(false);
    setProcessandoCaptura(true);
    setErroBloqueante(null);

    // Invalidação imediata de dados anteriores para evitar inconsistências
    if (fotoPreview) {
      URL.revokeObjectURL(fotoPreview);
    }
    setFotoPreview(null);
    setUploadToken(null);
    setGeoToken(null);
    setEndereco('');

    setLatitude(dadosGps.latitude);
    setLongitude(dadosGps.longitude);
    setPrecisao(dadosGps.precisao);

    setEtapaStatus('Identificando endereço oficial pelo GPS...');

    try {
      // 1. Geocodificação reversa oficial com emissão de evidência (geoToken)
      const geoRes = await demandaService.geocodificarReversa(dadosGps.latitude, dadosGps.longitude);
      setEndereco(geoRes.endereco);
      setGeoToken(geoRes.geoToken);

      // 2. Upload e reprocessamento seguro da foto no backend com emissão de uploadToken
      setEtapaStatus('Enviando e higienizando fotografia no servidor...');
      const uploadRes = await uploadService.uploadFoto(fotoBlob);
      setUploadToken(uploadRes.uploadToken);

      const previewUrl = URL.createObjectURL(fotoBlob);
      setFotoPreview(previewUrl);

      setProcessandoCaptura(false);
      toastService.success('Fotografia e localização vinculadas com sucesso!');
    } catch (err: any) {
      // Falha atômica: se qualquer etapa falhar, todos os dados vinculados são cancelados
      setProcessandoCaptura(false);
      setLatitude(null);
      setLongitude(null);
      setPrecisao(null);
      setEndereco('');
      setUploadToken(null);
      setGeoToken(null);
      setFotoPreview(null);
      setErroBloqueante(err?.message || 'Falha ao processar foto e localização. Tente fotografar novamente.');
      toastService.error('Falha ao vincular foto e localização.');
    }
  };

  /**
   * Ao remover a fotografia, todas as coordenadas e tokens vinculados são obrigatoriamente invalidados.
   */
  const handleRemoverFoto = () => {
    if (fotoPreview) {
      URL.revokeObjectURL(fotoPreview);
    }
    setUploadToken(null);
    setGeoToken(null);
    setFotoPreview(null);
    setLatitude(null);
    setLongitude(null);
    setPrecisao(null);
    setEndereco('');
    setErroBloqueante(null);
    toastService.info('Fotografia e localização vinculada foram removidas.');
  };

  const handleEnviar = async (e: React.FormEvent) => {
    e.preventDefault();

    if (processandoCaptura) {
      toastService.warning('Aguarde a conclusão da captura da foto e localização.');
      return;
    }

    const cpfLimpo = cpf.replace(/\D/g, '');
    if (!cpfValido(cpfLimpo)) {
      setErroCpf('Informe um CPF válido para prosseguir.');
      toastService.error('CPF inválido. Verifique os dígitos informados.');
      return;
    }

    if (!descricao.trim() || descricao.trim().length < REGRAS_DEMANDA.DESCRICAO_MIN_CHARS) {
      toastService.warning(`Descreva o problema com no mínimo ${REGRAS_DEMANDA.DESCRICAO_MIN_CHARS} caracteres.`);
      return;
    }

    if (descricao.trim().length > REGRAS_DEMANDA.DESCRICAO_MAX_CHARS) {
      toastService.warning(`A descrição excede o limite máximo de ${REGRAS_DEMANDA.DESCRICAO_MAX_CHARS} caracteres.`);
      return;
    }

    if (!uploadToken || !fotoPreview) {
      toastService.error('A fotografia capturada pela câmera é estritamente obrigatória.');
      return;
    }

    if (latitude === null || longitude === null || !geoToken) {
      toastService.error('Localização GPS válida e endereço oficial são estritamente obrigatórios.');
      return;
    }

    setEnviando(true);

    try {
      const res = await demandaService.criar({
        cpf: cpfLimpo,
        descricao: descricao.trim(),
        endereco: endereco.trim(),
        uploadToken,
        geoToken,
        latitude,
        longitude,
        precisao: precisao ?? undefined,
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

  const podeSubmeter = Boolean(
    cpfValido(cpf.replace(/\D/g, '')) &&
    descricao.trim().length >= REGRAS_DEMANDA.DESCRICAO_MIN_CHARS &&
    descricao.trim().length <= REGRAS_DEMANDA.DESCRICAO_MAX_CHARS &&
    uploadToken &&
    geoToken &&
    fotoPreview &&
    latitude !== null &&
    longitude !== null &&
    !processandoCaptura &&
    !enviando
  );

  return (
    <div className="min-h-screen bg-white flex flex-col items-center px-4 py-4 font-sans antialiased text-slate-800 pb-8">
      <div className="w-full max-w-[360px] flex flex-col flex-1 mx-auto">
        
        {/* Header com botão de voltar */}
        <div className="w-full flex items-center mb-6 py-2">
          <button 
            type="button"
            onClick={() => navigate(-1)} 
            className="text-slate-800 p-1 -ml-1 cursor-pointer hover:bg-gray-100 rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-[#288C4E]"
            disabled={enviando || processandoCaptura}
            aria-label="Voltar"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
            </svg>
          </button>
          <h2 className="text-[17px] font-bold text-[#0B2341] mx-auto pr-6">
            Registrar demanda
          </h2>
        </div>

        {/* Barra de Progresso */}
        <div className="w-full bg-gray-100 h-[3px] rounded-full mb-6">
          <div className="bg-[#288C4E] h-[3px] w-1/2 rounded-full"></div>
        </div>

        {/* Título e Subtítulo Informativo */}
        <div className="mb-6">
          <h1 className="text-[18px] font-bold text-[#0B2341] mb-1">Fotografe e descreva a ocorrência</h1>
          <p className="text-slate-500 text-[13px] leading-relaxed">
            Aponte a câmera para o problema. A foto e a localização exata serão vinculadas automaticamente no momento da captura.
          </p>
        </div>

        {/* Formulário */}
        <form onSubmit={handleEnviar} className="w-full flex flex-col flex-1 gap-5">
          
          {/* Campo CPF */}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="cpf-field" className="text-[13px] font-bold text-[#0B2341]">CPF <span className="text-red-500">*</span></label>
            <input 
              id="cpf-field"
              type="text" 
              inputMode="numeric"
              autoComplete="off"
              value={cpf}
              onChange={handleCpfChange}
              placeholder="000.000.000-00" 
              aria-required="true"
              aria-invalid={!!erroCpf}
              aria-describedby={erroCpf ? "erro-cpf" : undefined}
              className={`w-full h-[50px] border rounded-xl px-4 text-[15px] focus:outline-none focus:ring-2 focus:ring-[#288C4E] focus:ring-offset-1 transition-colors ${
                erroCpf ? 'border-red-500 focus:border-red-600 focus:ring-red-400' : 'border-gray-200 focus:border-[#288C4E]'
              }`} 
              disabled={enviando || processandoCaptura}
              required 
            />
            {erroCpf ? (
              <span id="erro-cpf" role="alert" className="text-[12px] text-red-500 px-1 font-medium">{erroCpf}</span>
            ) : (
              <span className="text-[11px] text-slate-500 flex items-center gap-1.5 px-1 mt-0.5">
                <svg className="w-3.5 h-3.5 text-slate-400" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
                </svg>
                Utilizado para identificar e acompanhar suas manifestações.
              </span>
            )}
          </div>

          {/* Campo de Descrição (5 a 500 caracteres) */}
          <div className="flex flex-col gap-1.5 relative">
            <label htmlFor="descricao-field" className="text-[13px] font-bold text-[#0B2341]">Descrição da demanda <span className="text-red-500">*</span></label>
            <textarea 
              id="descricao-field"
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              placeholder="Descreva aqui o problema de forma detalhada..." 
              aria-required="true"
              className="w-full h-[120px] border border-gray-200 rounded-xl p-4 pb-7 text-[15px] focus:outline-none focus:ring-2 focus:ring-[#288C4E] focus:ring-offset-1 focus:border-[#288C4E] resize-none" 
              maxLength={REGRAS_DEMANDA.DESCRICAO_MAX_CHARS} 
              disabled={enviando || processandoCaptura}
              required 
            />
            <span className="absolute bottom-2 right-3 text-[11px] text-slate-400">
              {descricao.length}/{REGRAS_DEMANDA.DESCRICAO_MAX_CHARS}
            </span>
          </div>

          {/* Seção da Fotografia Obrigatória com Câmera ao Vivo */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <label className="text-[13px] font-bold text-[#0B2341]">Fotografia da ocorrência <span className="text-red-500">*</span></label>
              <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-100">
                Câmera ao vivo
              </span>
            </div>
            <p className="text-slate-500 text-[12px] -mt-0.5">Fotografe o local diretamente pelo aplicativo para validar o registro.</p>

            {processandoCaptura ? (
              <div className="w-full bg-emerald-50/50 border border-emerald-200 rounded-xl p-4 flex flex-col items-center gap-2.5 text-center shadow-3xs animate-pulse">
                <svg className="w-6 h-6 text-[#288C4E] animate-spin" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path>
                </svg>
                <div className="flex flex-col">
                  <span className="text-[13px] font-bold text-[#0B2341]">{etapaStatus}</span>
                  <span className="text-[11px] text-slate-500">Mantenha o aparelho firme e não saia da tela</span>
                </div>
              </div>
            ) : fotoPreview ? (
              <div className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 flex items-center justify-between gap-3 shadow-3xs">
                <img 
                  src={fotoPreview} 
                  alt="Foto capturada" 
                  className="w-16 h-16 object-cover rounded-xl border border-slate-200 flex-shrink-0" 
                />
                <div className="flex flex-col flex-1 min-w-0">
                  <span className="text-[13px] font-bold text-slate-800 flex items-center gap-1.5">
                    <svg className="w-4 h-4 text-emerald-600" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                    </svg>
                    Foto vinculada ao GPS
                  </span>
                  <span className="text-[11px] text-slate-500 truncate mt-0.5">
                    {endereco || 'Coordenadas validadas'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleRemoverFoto}
                  disabled={enviando}
                  className="p-2 text-slate-400 hover:text-red-500 rounded-lg cursor-pointer transition-colors focus:outline-none focus:ring-2 focus:ring-red-400"
                  title="Remover foto e repetir captura"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
                  </svg>
                </button>
              </div>
            ) : (
              <button 
                type="button" 
                onClick={() => setCameraAberta(true)}
                disabled={enviando || processandoCaptura}
                className="w-full h-[100px] border-2 border-dashed border-emerald-300 bg-emerald-50/40 hover:bg-emerald-50 rounded-xl flex flex-col items-center justify-center gap-1.5 text-slate-700 active:bg-emerald-100 transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#288C4E] focus:ring-offset-1"
              >
                <div className="w-10 h-10 rounded-full bg-emerald-100 text-[#288C4E] flex items-center justify-center">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6.827 6.175A2.31 2.31 0 015.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 00-1.134-.175 2.31 2.31 0 01-1.64-1.055l-.822-1.316a2.192 2.192 0 00-1.736-1.039 48.774 48.774 0 00-5.232 0 2.192 2.192 0 00-1.736 1.039l-.821 1.316z" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 12.75a4.5 4.5 0 11-9 0 4.5 4.5 0 019 0zM18.75 10.5h.008v.008h-.008V10.5z" />
                  </svg>
                </div>
                <div className="flex flex-col items-center">
                  <span className="text-[13px] font-bold text-[#0B2341]">Acionar câmera ao vivo</span>
                  <span className="text-[11px] text-emerald-700 font-medium">Foto e coordenadas capturadas na hora</span>
                </div>
              </button>
            )}

            {erroBloqueante && (
              <div className="bg-red-50 border border-red-200 rounded-xl p-3 flex items-start gap-2.5 text-red-700 mt-1">
                <svg className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
                </svg>
                <div className="flex flex-col">
                  <span className="text-[12px] font-bold leading-tight">Atenção</span>
                  <span className="text-[12px] leading-snug mt-0.5">{erroBloqueante}</span>
                </div>
              </div>
            )}
          </div>

          {/* Painel de Localização Identificada */}
          <div className="flex flex-col gap-1.5">
            <label className="text-[13px] font-bold text-[#0B2341]">Endereço identificado pelo GPS</label>

            {endereco && latitude && longitude ? (
              <div className="w-full bg-[#F4F9F5] border border-[#E8F3EB] rounded-xl p-3.5 flex items-start gap-3 shadow-3xs">
                <div className="w-8 h-8 rounded-lg bg-emerald-100 text-[#288C4E] flex items-center justify-center flex-shrink-0 mt-0.5">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z" />
                  </svg>
                </div>
                <div className="flex flex-col min-w-0 flex-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-[#288C4E] uppercase tracking-wider">Geocodificação Oficial</span>
                    {precisao && (
                      <span className="text-[10px] font-medium text-emerald-700 bg-emerald-100/60 px-1.5 py-0.5 rounded">
                        Precisão: ~{Math.round(precisao)}m
                      </span>
                    )}
                  </div>
                  <span className="text-[13px] font-semibold text-slate-800 leading-snug mt-0.5 break-words">{endereco}</span>
                  <span className="text-[10px] text-slate-400 mt-1 font-mono">
                    Coordenadas: {latitude.toFixed(5)}, {longitude.toFixed(5)}
                  </span>
                </div>
              </div>
            ) : (
              <div className="w-full bg-slate-50 border border-dashed border-slate-200 rounded-xl p-3.5 flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-400 flex items-center justify-center flex-shrink-0">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z" />
                  </svg>
                </div>
                <div className="flex flex-col">
                  <span className="text-[12px] font-bold text-slate-700">Aguardando fotografia com a câmera</span>
                  <span className="text-[11px] text-slate-500">O endereço oficial será obtido automaticamente durante a foto.</span>
                </div>
              </div>
            )}
          </div>

          <div className="w-full bg-[#F4F9F5] border border-gray-100 rounded-xl p-3 flex gap-3 items-center">
            <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center flex-shrink-0 text-[#288C4E] shadow-2xs">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 21l8.954-8.955c.44-.439.115-1.285-.514-1.285H14.25V3L5.293 11.954c-.452.453-.131 1.296.514 1.296h4.006z" />
              </svg>
            </div>
            <div className="flex flex-col">
              <span className="text-[13px] font-bold text-[#0B2341]">Setor sugerido automaticamente</span>
              <p className="text-slate-500 text-[11px] leading-tight">O setor competente da prefeitura será direcionado com base na sua descrição.</p>
            </div>
          </div>

          {/* Botão de Envio com Bloqueio Estrito */}
          <button 
            type="submit" 
            disabled={!podeSubmeter}
            className="w-full bg-[#288C4E] text-white font-bold h-[52px] rounded-xl shadow-sm mt-3 hover:bg-[#1f6d3d] active:bg-[#18532f] focus:outline-none focus:ring-2 focus:ring-[#288C4E] focus:ring-offset-2 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {enviando ? (
              <>
                <svg className="w-5 h-5 animate-spin" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path>
                </svg>
                <span>Registrando manifestação...</span>
              </>
            ) : (
              <span>Enviar demanda</span>
            )}
          </button>

        </form>
      </div>

      {/* Modal Viewfinder de Câmera ao Vivo */}
      <CameraCapture
        isOpen={cameraAberta}
        onCapture={handleFotoCapturada}
        onClose={() => setCameraAberta(false)}
      />
    </div>
  );
}
