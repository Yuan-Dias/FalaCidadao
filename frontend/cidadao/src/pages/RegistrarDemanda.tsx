import { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { cpfValido, formataCpf } from '../utils/cpf.js';
import { demandaService } from '../services/demandaService.js';
import { uploadService } from '../services/uploadService.js';
import { toastService } from '../services/toast.js';
import { geocodificacaoService } from '../services/geocodificacaoService.js';

type StatusGps = 'nao_solicitado' | 'obtendo' | 'sucesso' | 'negado' | 'indisponivel';

export default function RegistrarDemanda() {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [cpf, setCpf] = useState(() => {
    const salvo = demandaService.getCpfArmazenado();
    return salvo ? formataCpf(salvo) : '';
  });
  const [descricao, setDescricao] = useState('');
  const [endereco, setEndereco] = useState('');
  const [origemEndereco, setOrigemEndereco] = useState<'manual' | 'geocodificacao' | null>(null);

  // Estados de Geolocalização (GPS)
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [accuracy, setAccuracy] = useState<number | null>(null);
  const [statusGps, setStatusGps] = useState<StatusGps>('nao_solicitado');
  const [mensagemGps, setMensagemGps] = useState<string | null>(null);
  const [geocodificando, setGeocodificando] = useState(false);

  const [enviando, setEnviando] = useState(false);
  const [erroCpf, setErroCpf] = useState<string | null>(null);

  // Estados de upload de anexo (foto opcional)
  const [fotoUrl, setFotoUrl] = useState<string | null>(null);
  const [uploadToken, setUploadToken] = useState<string | null>(null);
  const [fotoPreview, setFotoPreview] = useState<string | null>(null);
  const [nomeArquivoFoto, setNomeArquivoFoto] = useState<string | null>(null);
  const [enviandoFoto, setEnviandoFoto] = useState(false);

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
   * Solicita a localização do dispositivo mediante ação explícita do cidadão.
   * Não presume que a localização atual é da foto e não insere erros no campo de endereço.
   */
  const handleSolicitarLocalizacao = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setStatusGps('indisponivel');
      setMensagemGps('Geolocalização não é suportada pelo seu dispositivo ou navegador.');
      toastService.warning('Geolocalização não é suportada por este dispositivo.');
      return;
    }

    setStatusGps('obtendo');
    setMensagemGps(null);

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lon = pos.coords.longitude;
        const acc = typeof pos.coords.accuracy === 'number' ? pos.coords.accuracy : null;

        setLatitude(lat);
        setLongitude(lon);
        setAccuracy(acc);
        setStatusGps('sucesso');
        setMensagemGps(
          acc !== null
            ? `Localização obtida com precisão estimada de ±${Math.round(acc)}m.`
            : 'Localização obtida com sucesso.'
        );
        toastService.success('Localização GPS capturada com sucesso!');

        // Se o cidadão ainda não preencheu o endereço, tenta sugerir via geocodificação reversa
        if (!endereco.trim() || origemEndereco === 'geocodificacao') {
          setGeocodificando(true);
          try {
            const enderecoSugerido = await geocodificacaoService.obterEnderecoPorCoordenadas(lat, lon);
            if (enderecoSugerido) {
              setEndereco(enderecoSugerido);
              setOrigemEndereco('geocodificacao');
              toastService.info('Endereço sugerido com base nas coordenadas. Você pode editá-lo se desejar.');
            }
          } finally {
            setGeocodificando(false);
          }
        }
      },
      (err) => {
        if (err.code === 1) {
          // Permissão negada pelo usuário
          setStatusGps('negado');
          setMensagemGps('Permissão de localização não concedida. O registro pode continuar normalmente.');
          toastService.warning('Permissão de GPS negada. Você pode digitar o endereço manualmente se desejar.');
        } else {
          // Falha de sinal ou timeout
          setStatusGps('indisponivel');
          setMensagemGps('Sinal de GPS indisponível no momento. Você pode continuar ou digitar o endereço.');
          toastService.warning('Não foi possível obter o sinal GPS no momento.');
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  /**
   * Permite ao cidadão remover as coordenadas capturadas.
   */
  const handleRemoverLocalizacao = () => {
    setLatitude(null);
    setLongitude(null);
    setAccuracy(null);
    setStatusGps('nao_solicitado');
    setMensagemGps(null);
    if (origemEndereco === 'geocodificacao') {
      setEndereco('');
      setOrigemEndereco(null);
    }
  };

  /**
   * Monitora alterações manuais no campo de endereço.
   */
  const handleEnderecoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setEndereco(val);
    setOrigemEndereco(val.trim().length > 0 ? 'manual' : null);
  };

  /**
   * Seleção e upload de foto (independente de localização).
   */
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

    // Cria preview local imediato
    const objectUrl = URL.createObjectURL(file);
    setFotoPreview(objectUrl);
    setNomeArquivoFoto(file.name);
    setEnviandoFoto(true);

    try {
      const resultadoUpload = await uploadService.uploadFoto(file);
      setFotoUrl(resultadoUpload.url);
      setUploadToken(resultadoUpload.uploadToken);
      toastService.success('Foto enviada com sucesso!');
    } catch {
      toastService.error('Falha ao enviar foto. Tente novamente ou envie sem anexo.');
      setFotoUrl(null);
      setUploadToken(null);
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
    setUploadToken(null);
    setFotoPreview(null);
    setNomeArquivoFoto(null);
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

    if (statusGps === 'obtendo') {
      toastService.warning('Aguarde a obtenção da localização ou cancele antes de enviar.');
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

    const enderecoLimpo = endereco.trim().length > 0 ? endereco.trim() : null;

    setEnviando(true);

    try {
      const res = await demandaService.criar({
        cpf: cpfLimpo,
        descricao: descricao.trim(),
        endereco: enderecoLimpo,
        origem_endereco: enderecoLimpo ? (origemEndereco ?? 'manual') : null,
        fotoUrl: fotoUrl ?? null,
        uploadToken: uploadToken ?? null,
        latitude,
        longitude,
        accuracy,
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

  const semLocalizacao = !latitude && !endereco.trim();

  return (
    <div className="min-h-screen bg-white flex flex-col items-center px-4 py-4 font-sans antialiased text-slate-800 pb-8">
      <div className="w-full max-w-[360px] flex flex-col flex-1 mx-auto">
        
        {/* Header com botão de voltar */}
        <div className="w-full flex items-center mb-6 py-2">
          <button 
            type="button"
            onClick={() => navigate(-1)} 
            className="text-slate-800 p-1 -ml-1 cursor-pointer hover:bg-gray-100 rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-[#288C4E]"
            disabled={enviando}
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

        {/* Título e Subtítulo */}
        <div className="mb-6">
          <h1 className="text-[18px] font-bold text-[#0B2341] mb-1">Descreva o problema ou solicitação</h1>
          <p className="text-gray-400 text-[13px]">Preencha os detalhes. A localização física e fotos são opcionais.</p>
        </div>

        {/* Formulário */}
        <form onSubmit={handleEnviar} className="w-full flex flex-col flex-1 gap-5">
          
          {/* CPF */}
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
              disabled={enviando}
              required 
            />
            {erroCpf ? (
              <span id="erro-cpf" role="alert" className="text-[12px] text-red-500 px-1 font-medium">{erroCpf}</span>
            ) : (
              <span className="text-[11px] text-gray-400 flex items-center gap-1.5 px-1 mt-0.5">
                <svg className="w-3.5 h-3.5 text-gray-400" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
                </svg>
                Seu CPF é utilizado apenas para identificar e acompanhar sua demanda.
              </span>
            )}
          </div>

          {/* Descrição */}
          <div className="flex flex-col gap-1.5 relative">
            <label htmlFor="descricao-field" className="text-[13px] font-bold text-[#0B2341]">Descrição da demanda <span className="text-red-500">*</span></label>
            <textarea 
              id="descricao-field"
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              placeholder="Descreva aqui o problema ou solicitação de forma detalhada..." 
              aria-required="true"
              className="w-full h-[120px] border border-gray-200 rounded-xl p-4 pb-7 text-[15px] focus:outline-none focus:ring-2 focus:ring-[#288C4E] focus:ring-offset-1 focus:border-[#288C4E] resize-none" 
              maxLength={500} 
              disabled={enviando}
              required 
            />
            <span className="absolute bottom-2 right-3 text-[11px] text-gray-400">{descricao.length}/500</span>
          </div>

          {/* Seção de Geolocalização (Ação Explícita) */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <label className="text-[13px] font-bold text-[#0B2341]">Localização geográfica</label>
              <span className="text-[11px] font-medium text-gray-400">Opcional</span>
            </div>
            <p className="text-gray-400 text-[12px] -mt-1">
              Capture as coordenadas do local atual para facilitar o atendimento.
            </p>

            {statusGps === 'obtendo' ? (
              <div className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3.5 flex items-center gap-3">
                <svg className="w-5 h-5 text-[#288C4E] animate-spin flex-shrink-0" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path>
                </svg>
                <div className="flex flex-col">
                  <span className="text-[13px] font-bold text-[#0B2341]">Obtendo coordenadas do dispositivo...</span>
                  <span className="text-[11px] text-gray-400">Aguardando sinal de satélite ou rede</span>
                </div>
              </div>
            ) : statusGps === 'sucesso' && latitude !== null && longitude !== null ? (
              <div className="w-full bg-[#F4F9F5] border border-[#E8F3EB] rounded-xl p-3 flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0 flex-1">
                  <div className="w-8 h-8 rounded-lg bg-emerald-100 text-[#288C4E] flex items-center justify-center flex-shrink-0 mt-0.5">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z" />
                    </svg>
                  </div>
                  <div className="flex flex-col min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-bold text-[#288C4E] uppercase tracking-wider">Localização capturada</span>
                      {accuracy !== null && (
                        <span className="text-[10px] bg-emerald-100/70 text-emerald-800 px-1.5 py-0.2 rounded font-medium">
                          ±{Math.round(accuracy)}m
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-slate-600 font-mono mt-0.5">
                      {latitude.toFixed(5)}, {longitude.toFixed(5)}
                    </span>
                    {mensagemGps && (
                      <span className="text-[11px] text-slate-500 mt-0.5">{mensagemGps}</span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleRemoverLocalizacao}
                  disabled={enviando}
                  className="p-1.5 text-gray-400 hover:text-red-500 rounded-lg cursor-pointer transition-colors focus:outline-none focus:ring-2 focus:ring-red-400"
                  title="Remover coordenadas"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={handleSolicitarLocalizacao}
                  disabled={enviando}
                  className="w-full h-[46px] border border-emerald-300 bg-emerald-50/50 hover:bg-emerald-50 active:bg-emerald-100 rounded-xl flex items-center justify-center gap-2 text-[#0B2341] transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#288C4E]"
                >
                  <svg className="w-4 h-4 text-[#288C4E]" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z" />
                  </svg>
                  <span className="text-[13px] font-bold">Usar minha localização atual</span>
                </button>

                {statusGps === 'negado' && (
                  <div className="bg-amber-50 border border-amber-200 rounded-lg p-2.5 flex items-start gap-2">
                    <svg className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
                    </svg>
                    <span className="text-[11px] text-amber-800 leading-tight">
                      Permissão negada. Você pode preencher o endereço manualmente abaixo.
                    </span>
                  </div>
                )}

                {statusGps === 'indisponivel' && (
                  <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5 flex items-start gap-2">
                    <svg className="w-4 h-4 text-slate-500 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
                    </svg>
                    <span className="text-[11px] text-slate-600 leading-tight">
                      GPS indisponível no momento. O registro pode continuar normalmente.
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Campo de Endereço Textual (Editável pelo Cidadão) */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="endereco-field" className="text-[13px] font-bold text-[#0B2341]">
                Endereço da ocorrência
              </label>
              <span className="text-[11px] font-medium text-gray-400">Opcional</span>
            </div>

            <div className="relative w-full">
              <input
                id="endereco-field"
                type="text"
                value={endereco}
                onChange={handleEnderecoChange}
                placeholder="Ex: Rua das Flores, 123, Centro"
                disabled={enviando || geocodificando}
                className="w-full h-[50px] border border-gray-200 rounded-xl px-4 text-[14px] focus:outline-none focus:ring-2 focus:ring-[#288C4E] focus:ring-offset-1 focus:border-[#288C4E] transition-colors"
              />
              {geocodificando && (
                <div className="absolute right-3 top-3.5 flex items-center gap-1.5 text-emerald-600">
                  <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path>
                  </svg>
                  <span className="text-[10px] font-medium">Buscando endereço...</span>
                </div>
              )}
            </div>

            {origemEndereco === 'geocodificacao' && (
              <span className="text-[11px] text-emerald-700 flex items-center gap-1 px-1">
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                </svg>
                Endereço sugerido a partir do GPS. Você pode editá-lo caso necessário.
              </span>
            )}
            {origemEndereco === 'manual' && (
              <span className="text-[11px] text-slate-500 px-1">
                Endereço informado manualmente.
              </span>
            )}
          </div>

          {/* Alerta amigável de incentivo caso não haja endereço nem GPS */}
          {semLocalizacao && (
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex items-start gap-2.5">
              <svg className="w-4 h-4 text-slate-400 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M11.25 11.25l.041-.02a.75.75 0 011.063.852l-.708 2.836a.75.75 0 001.063.853l.041-.021M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9-3.75h.008v.008H12V8.25z" />
              </svg>
              <p className="text-[11px] text-slate-500 leading-tight">
                <strong>Dica:</strong> Se a demanda ocorrer em uma via pública ou local físico específico, informar o endereço ou GPS agiliza a vistoria da equipe municipal.
              </p>
            </div>
          )}

          {/* Campo de Foto (Opcional e Independente de GPS) */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <label className="text-[13px] font-bold text-[#0B2341]">Foto da ocorrência</label>
              <span className="text-[11px] font-medium text-gray-400">Opcional</span>
            </div>

            <input 
              type="file"
              ref={fileInputRef}
              accept="image/*"
              onChange={handleSelecionarFoto}
              className="hidden"
            />

            {fotoPreview ? (
              <div className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 flex items-center justify-between gap-3">
                <img 
                  src={fotoPreview} 
                  alt="Pré-visualização" 
                  className="w-14 h-14 object-cover rounded-lg border border-slate-200 flex-shrink-0" 
                />
                <div className="flex flex-col flex-1 min-w-0">
                  <span className="text-[13px] font-bold text-slate-800 truncate">
                    {nomeArquivoFoto || 'Foto anexada'}
                  </span>
                  {enviandoFoto ? (
                    <span className="text-[11px] text-emerald-600 font-medium flex items-center gap-1.5 mt-0.5">
                      <svg className="w-3.5 h-3.5 animate-spin" viewBox="0 0 24 24" fill="none">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path>
                      </svg>
                      Enviando foto...
                    </span>
                  ) : (
                    <span className="text-[11px] text-emerald-600 font-medium flex items-center gap-1 mt-0.5">
                      <svg className="w-3.5 h-3.5 text-emerald-600" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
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
                  className="p-2 text-gray-400 hover:text-red-500 rounded-lg cursor-pointer transition-colors focus:outline-none focus:ring-2 focus:ring-red-400"
                  title="Remover foto"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
                  </svg>
                </button>
              </div>
            ) : (
              <button 
                type="button" 
                onClick={() => fileInputRef.current?.click()}
                disabled={enviando}
                className="w-full h-[85px] border-2 border-dashed border-slate-200 bg-slate-50 hover:bg-slate-100/70 rounded-xl flex flex-col items-center justify-center gap-1.5 text-slate-700 active:bg-slate-100 transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#288C4E] focus:ring-offset-1"
              >
                <div className="w-9 h-9 rounded-full bg-slate-200 text-slate-600 flex items-center justify-center">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6.827 6.175A2.31 2.31 0 015.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 00-1.134-.175 2.31 2.31 0 01-1.64-1.055l-.822-1.316a2.192 2.192 0 00-1.736-1.039 48.774 48.774 0 00-5.232 0 2.192 2.192 0 00-1.736 1.039l-.821 1.316z" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 12.75a4.5 4.5 0 11-9 0 4.5 4.5 0 019 0zM18.75 10.5h.008v.008h-.008V10.5z" />
                  </svg>
                </div>
                <div className="flex flex-col items-center">
                  <span className="text-[13px] font-bold text-[#0B2341]">Tirar foto / Anexar</span>
                  <span className="text-[11px] text-gray-400">Ajude a equipe visualizando o problema</span>
                </div>
              </button>
            )}
          </div>

          {/* Box de triagem inteligente */}
          <div className="w-full bg-[#F4F9F5] border border-gray-100 rounded-xl p-3 flex gap-3 items-center">
            <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center flex-shrink-0 text-[#288C4E] shadow-2xs">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 21l8.954-8.955c.44-.439.115-1.285-.514-1.285H14.25V3L5.293 11.954c-.452.453-.131 1.296.514 1.296h4.006z" />
              </svg>
            </div>
            <div className="flex flex-col">
              <span className="text-[13px] font-bold text-[#0B2341]">Setor identificado automaticamente</span>
              <p className="text-gray-400 text-[11px] leading-tight">O setor competente é classificado de forma inteligente com base na descrição da manifestação.</p>
            </div>
          </div>

          {/* Botão de Envio */}
          <button 
            type="submit" 
            disabled={enviando || enviandoFoto || statusGps === 'obtendo'}
            className="w-full bg-[#288C4E] text-white font-bold h-[50px] rounded-xl shadow-sm mt-2 hover:bg-[#1f6d3d] active:bg-[#18532f] focus:outline-none focus:ring-2 focus:ring-[#288C4E] focus:ring-offset-2 transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {enviando ? (
              <>
                <svg className="w-5 h-5 animate-spin" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path>
                </svg>
                <span>Enviando demanda...</span>
              </>
            ) : (
              <span>Enviar demanda</span>
            )}
          </button>

        </form>
      </div>
    </div>
  );
}
