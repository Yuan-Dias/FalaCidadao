import { useState, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { cpfValido, formataCpf } from '../utils/cpf.js';
import { demandaService } from '../services/demandaService.js';
import { uploadService } from '../services/uploadService.js';
import { toastService } from '../services/toast.js';
import { SeletorLocalizacao, type LocalizacaoConfirmada } from '../components/SeletorLocalizacao.js';
import { CameraWebcam } from '../components/CameraWebcam.js';
import { selecionarAlvoFocoLocalizacao } from '../utils/validacaoEnvio.js';

const classeBotaoFoto =
  'w-full h-[76px] border-2 border-dashed border-slate-200 bg-slate-50 hover:bg-slate-100/70 rounded-xl flex flex-col items-center justify-center gap-1 text-slate-700 active:bg-slate-100 transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#288C4E] focus:ring-offset-1';

export default function RegistrarDemanda() {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const [webcamAberta, setWebcamAberta] = useState(false);
  const fecharWebcam = useCallback(() => setWebcamAberta(false), []);

  const [cpf, setCpf] = useState(() => {
    const salvo = demandaService.getCpfArmazenado();
    return salvo ? formataCpf(salvo) : '';
  });
  const [descricao, setDescricao] = useState('');

  // Localização consolidada confirmada pelo componente SeletorLocalizacao
  const [localizacao, setLocalizacao] = useState<LocalizacaoConfirmada | null>(null);
  const [localizacaoPendente, setLocalizacaoPendente] = useState(false);
  const [erroLocalizacao, setErroLocalizacao] = useState<string | null>(null);

  const handlePendenciaLocalizacaoChange = useCallback((pendente: boolean) => {
    setLocalizacaoPendente(pendente);
    if (!pendente) {
      setErroLocalizacao(null);
    }
  }, []);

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
   * Seleção e upload de foto (independente de localização).
   */
  const processarFoto = async (file: File) => {
    try {
      uploadService.validarArquivo(file);
    } catch (err) {
      toastService.warning(err instanceof Error ? err.message : 'Arquivo inválido.');
      return;
    }

    // Cria preview local imediato
    if (fotoPreview) URL.revokeObjectURL(fotoPreview);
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
      URL.revokeObjectURL(objectUrl); // libera a prévia da foto que falhou
      toastService.error('Falha ao enviar foto. Tente novamente ou envie sem anexo.');
      setFotoUrl(null);
      setUploadToken(null);
      setFotoPreview(null);
      setNomeArquivoFoto(null);
    } finally {
      setEnviandoFoto(false);
    }
  };

  // Usado pelos dois inputs: galeria e câmera do celular.
  const handleSelecionarFoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // permite escolher o mesmo arquivo de novo depois de remover
    if (file) void processarFoto(file);
  };

  // Celular (tela de toque) abre a câmera nativa; computador abre a janela da webcam.
  const abrirCamera = () => {
    if (window.matchMedia('(pointer: coarse)').matches) cameraInputRef.current?.click();
    else setWebcamAberta(true);
  };

  const handleRemoverFoto = () => {
    if (fotoPreview) {
      URL.revokeObjectURL(fotoPreview);
    }
    setFotoUrl(null);
    setUploadToken(null);
    setFotoPreview(null);
    setNomeArquivoFoto(null);
  };

  const handleEnviar = async (e: React.FormEvent) => {
    e.preventDefault();

    if (enviandoFoto) {
      toastService.warning('Aguarde o término do envio da foto para prosseguir.');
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

    if (localizacaoPendente) {
      setErroLocalizacao(
        'Confirme a localização antes de enviar: revise o endereço ou o ponto no mapa e clique em "Confirmar localização" ou "Confirmar endereço" (ou "Cancelar" para descartar).'
      );
      const botaoConfirmar = document.getElementById('btn-confirmar-localizacao') as HTMLButtonElement | null;
      const campoBusca = document.getElementById('seletor-endereco-busca') as HTMLInputElement | null;
      const alvo = selecionarAlvoFocoLocalizacao<HTMLElement & { disabled?: boolean }>(
        botaoConfirmar,
        campoBusca
      );
      alvo?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      alvo?.focus();
      return;
    }

    setEnviando(true);

    try {
      const res = await demandaService.criar({
        cpf: cpfLimpo,
        descricao: descricao.trim(),
        endereco: localizacao?.endereco ?? null,
        origem_endereco: localizacao?.origem_endereco ?? null,
        bairro: localizacao?.bairro ?? null,
        fotoUrl: fotoUrl ?? null,
        uploadToken: uploadToken ?? null,
        latitude: localizacao?.latitude ?? null,
        longitude: localizacao?.longitude ?? null,
        accuracy: localizacao?.accuracy ?? null,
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

          {/* Seletor Unificado de Localização (Autocomplete, GPS e Mapa Interativo) */}
          <SeletorLocalizacao
            valorInicial={localizacao}
            onConfirmar={(loc) => {
              setLocalizacao(loc);
              setErroLocalizacao(null);
            }}
            onRemover={() => {
              setLocalizacao(null);
              setErroLocalizacao(null);
            }}
            onPendenciaChange={handlePendenciaLocalizacaoChange}
            alertaPendencia={erroLocalizacao}
            desabilitado={enviando}
          />

          {/* Alerta amigável de incentivo caso não haja endereço nem GPS */}
          {!localizacao && (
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
              accept="image/jpeg,image/png,image/webp"
              onChange={handleSelecionarFoto}
              className="hidden"
            />
            <input
              type="file"
              ref={cameraInputRef}
              accept="image/*"
              capture="environment"
              onChange={handleSelecionarFoto}
              className="hidden"
            />
            {webcamAberta && (
              <CameraWebcam
                onFechar={fecharWebcam}
                onCapturar={(arquivo) => {
                  setWebcamAberta(false);
                  void processarFoto(arquivo);
                }}
              />
            )}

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
              <div className="flex flex-col gap-1.5">
              <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={abrirCamera}
                disabled={enviando}
                className={classeBotaoFoto}
              >
                <div className="w-9 h-9 rounded-full bg-slate-200 text-slate-600 flex items-center justify-center">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6.827 6.175A2.31 2.31 0 015.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 00-1.134-.175 2.31 2.31 0 01-1.64-1.055l-.822-1.316a2.192 2.192 0 00-1.736-1.039 48.774 48.774 0 00-5.232 0 2.192 2.192 0 00-1.736 1.039l-.821 1.316z" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 12.75a4.5 4.5 0 11-9 0 4.5 4.5 0 019 0zM18.75 10.5h.008v.008h-.008V10.5z" />
                  </svg>
                </div>
                <span className="text-[13px] font-bold text-[#0B2341]">Tirar foto</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={enviando}
                className={classeBotaoFoto}
              >
                <div className="w-9 h-9 rounded-full bg-slate-200 text-slate-600 flex items-center justify-center">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909M3.75 21h16.5A1.5 1.5 0 0021.75 19.5V4.5A1.5 1.5 0 0020.25 3H3.75A1.5 1.5 0 002.25 4.5v15A1.5 1.5 0 003.75 21zM14.25 8.25h.008v.008h-.008V8.25z" />
                  </svg>
                </div>
                <span className="text-[13px] font-bold text-[#0B2341]">Escolher da galeria</span>
              </button>
              </div>
              <span className="text-[11px] text-gray-400 text-center">Ajude a equipe visualizando o problema</span>
              </div>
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
            disabled={enviando || enviandoFoto}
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
