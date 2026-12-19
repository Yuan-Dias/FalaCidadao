import React from 'react';
import {
  StatusProcessamentoClassificacao,
  StatusRevisaoClassificacao,
  type SugestaoClassificacao
} from '../../../../shared/contracts/classificacaoSetor';

interface CardSugestaoClassificadorProps {
  statusProcessamento?: StatusProcessamentoClassificacao;
  sugestao?: SugestaoClassificacao;
  setorDefinitivo: string | null;
  ehGestor: boolean;
  salvando: boolean;
  onConfirmarSugestao?: (setor: string) => void;
}

const formatarData = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—';

export const CardSugestaoClassificador: React.FC<CardSugestaoClassificadorProps> = ({
  statusProcessamento,
  sugestao,
  setorDefinitivo,
  ehGestor,
  salvando,
  onConfirmarSugestao
}) => {
  // Restrição estrita de visibilidade: somente gestores têm acesso à ferramenta de triagem/sugestão
  if (!ehGestor) {
    return null;
  }

  // Se não houver status de processamento nem dados de sugestão (demanda pré-integração), não exibe o card
  if (!statusProcessamento && !sugestao) {
    return null;
  }

  const statusProc = statusProcessamento ?? sugestao?.statusProcessamento;
  const statusRev = sugestao?.statusRevisao;

  // 1. ESTADO: PENDENTE
  if (statusProc === StatusProcessamentoClassificacao.PENDENTE) {
    return (
      <div role="status" className="border border-slate-200 bg-slate-50/70 rounded-xl p-4 text-xs space-y-2">
        <div className="flex items-center gap-2 text-slate-700 font-extrabold">
          <svg className="w-4 h-4 text-slate-500 animate-spin" fill="none" viewBox="0 0 24 24" aria-hidden="true">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"></path>
          </svg>
          <span>Triagem de Setor</span>
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-200 text-slate-700">
            Aguardando Triagem
          </span>
        </div>
        <p className="text-slate-500 font-medium leading-relaxed">
          Esta manifestação aguarda a triagem automática de setor.
        </p>
      </div>
    );
  }

  // 2. ESTADO: PROCESSANDO
  if (statusProc === StatusProcessamentoClassificacao.PROCESSANDO) {
    return (
      <div role="status" className="border border-sky-200 bg-sky-50/60 rounded-xl p-4 text-xs space-y-2">
        <div className="flex items-center gap-2 text-sky-900 font-extrabold">
          <svg className="w-4 h-4 text-sky-600 animate-spin" fill="none" viewBox="0 0 24 24" aria-hidden="true">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"></path>
          </svg>
          <span>Triagem de Setor</span>
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-200 text-sky-800">
            Em Análise
          </span>
        </div>
        <p className="text-sky-700 font-medium leading-relaxed">
          Processando análise textual para apoio à triagem.
        </p>
      </div>
    );
  }

  // 3. ESTADO: ERRO
  if (statusProc === StatusProcessamentoClassificacao.ERRO) {
    return (
      <div role="alert" className="border border-amber-200 bg-amber-50/60 rounded-xl p-4 text-xs space-y-2">
        <div className="flex items-center gap-2 text-amber-900 font-extrabold">
          <svg className="w-4 h-4 text-amber-600 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
          <span>Triagem de Setor</span>
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-200 text-amber-800">
            Triagem Manual Necessária
          </span>
        </div>
        <p className="text-amber-700 font-medium leading-relaxed">
          Não foi possível gerar recomendação automática. Defina o setor responsável manualmente.
        </p>
      </div>
    );
  }

  // 4. ESTADO: ABSTENÇÃO
  if (statusProc === StatusProcessamentoClassificacao.ABSTENCAO) {
    return (
      <div className="border border-slate-200 bg-slate-50 rounded-xl p-4 text-xs space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-slate-900 font-extrabold">
            <svg className="w-4 h-4 text-slate-500 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span>Triagem de Setor</span>
          </div>
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-200 text-slate-700">
            Triagem Manual Requerida
          </span>
        </div>

        <p className="text-slate-600 font-medium leading-relaxed">
          O relato possui termos ambíguos ou índice de similaridade abaixo do limiar de segurança. Para garantir a precisão do fluxo operacional, a recomendação automática foi retida.
        </p>

        {sugestao?.score !== null && sugestao?.score !== undefined && (
          <div className="text-[11px] text-slate-500 font-medium">
            Maior similaridade detectada: <span className="font-bold text-slate-700">{sugestao.score.toFixed(3)}</span> (limiar mínimo exigido: 0,520)
          </div>
        )}

        <div className="pt-1 text-[11px] text-slate-600 font-semibold flex items-center gap-1.5">
          <svg className="w-3.5 h-3.5 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
          </svg>
          <span>Utilize o seletor de encaminhamento abaixo para definir o setor manualmente.</span>
        </div>
      </div>
    );
  }

  // 5. ESTADO: CONCLUIDA (Sugestão emitida com sucesso)
  const setorSugerido = sugestao?.setorSugerido ?? '—';
  const score = sugestao?.score ?? 0;
  const margem = sugestao?.margem ?? 0;
  const alternativas = sugestao?.alternativas ?? [];

  // Avaliação qualitativa da similaridade textual
  const afinidadeRotulo = score >= 0.70 ? 'Alta correlação textual' : 'Correlação textual moderada';
  const afinidadeClasse = score >= 0.70
    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
    : 'bg-sky-50 text-sky-700 border-sky-200';

  // Sub-estado 5.1: REVISÃO CONFIRMADA
  if (statusRev === StatusRevisaoClassificacao.CONFIRMADA) {
    return (
      <div className="border border-emerald-200 bg-emerald-50/40 rounded-xl p-4 text-xs space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-emerald-900 font-extrabold">
            <svg className="w-4 h-4 text-emerald-600 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2.5" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
            <span>Triagem de Setor</span>
          </div>
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
            Encaminhamento Confirmado
          </span>
        </div>

        <div className="bg-white/80 p-3 rounded-lg border border-emerald-100 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-slate-500 font-medium">Setor sugerido:</span>
            <span className="font-extrabold text-emerald-900">{setorSugerido}</span>
          </div>
          <div className="flex items-center justify-between text-[11px] text-slate-500">
            <span>Índice de similaridade:</span>
            <span className="font-bold text-slate-700">{score.toFixed(3)}</span>
          </div>
        </div>

        <div className="text-[11px] text-slate-500 font-medium space-y-0.5 border-t border-emerald-100 pt-2">
          {sugestao?.revisadoPor && (
            <p>Confirmado por: <span className="font-bold text-slate-700">{sugestao.revisadoPor}</span></p>
          )}
          {sugestao?.dataRevisao && (
            <p>Data da confirmação: <span className="font-bold text-slate-700">{formatarData(sugestao.dataRevisao)}</span></p>
          )}
        </div>
      </div>
    );
  }

  // Sub-estado 5.2: REVISÃO ALTERADA
  if (statusRev === StatusRevisaoClassificacao.ALTERADA) {
    return (
      <div className="border border-blue-200 bg-blue-50/40 rounded-xl p-4 text-xs space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-blue-900 font-extrabold">
            <svg className="w-4 h-4 text-blue-600 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
            </svg>
            <span>Triagem de Setor</span>
          </div>
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800 border border-blue-200">
            Setor Redefinido pelo Gestor
          </span>
        </div>

        <div className="bg-white/80 p-3 rounded-lg border border-blue-100 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-slate-500 font-medium">Sugestão técnica inicial:</span>
            <span className="font-bold text-slate-600 line-through">{setorSugerido}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-500 font-medium">Setor definitivo atribuído:</span>
            <span className="font-extrabold text-blue-900">{setorDefinitivo ?? '—'}</span>
          </div>
          <div className="flex items-center justify-between text-[11px] text-slate-500">
            <span>Índice de similaridade original:</span>
            <span className="font-bold text-slate-700">{score.toFixed(3)}</span>
          </div>
        </div>

        <div className="text-[11px] text-slate-500 font-medium space-y-0.5 border-t border-blue-100 pt-2">
          {sugestao?.revisadoPor && (
            <p>Redefinido por: <span className="font-bold text-slate-700">{sugestao.revisadoPor}</span></p>
          )}
          {sugestao?.dataRevisao && (
            <p>Data da alteração: <span className="font-bold text-slate-700">{formatarData(sugestao.dataRevisao)}</span></p>
          )}
        </div>
      </div>
    );
  }

  // Sub-estado 5.3: AGUARDANDO REVISÃO (Default para CONCLUIDA)
  return (
    <div className="border border-slate-300 bg-slate-50/70 rounded-xl p-4 text-xs space-y-3.5 shadow-sm">
      {/* Cabeçalho do Card */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5 text-slate-900 font-black">
          <div className="p-1.5 bg-slate-700 text-white rounded-lg shadow-sm">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
          </div>
          <div>
            <h2 className="text-xs font-black text-slate-800">Recomendação Técnica de Setor</h2>
            <p className="text-[10px] text-slate-500 font-semibold">Apoio à decisão de encaminhamento</p>
          </div>
        </div>
        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-100 text-amber-800 border border-amber-200">
          Aguardando Definição
        </span>
      </div>

      {/* Bloco de Destaque do Setor Sugerido */}
      <div className="bg-white p-3.5 rounded-xl border border-slate-200 space-y-2.5 shadow-sm">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Setor Sugerido</span>
          <span className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold border ${afinidadeClasse}`}>
            {afinidadeRotulo}
          </span>
        </div>

        <div className="flex items-baseline justify-between">
          <span className="text-base font-black text-slate-900 tracking-tight">{setorSugerido}</span>
          <div className="text-right">
            <span className="text-xs font-extrabold text-slate-800">Similaridade: {score.toFixed(3)}</span>
            {margem > 0 && (
              <span className="block text-[10px] font-bold text-emerald-600">Margem: +{margem.toFixed(3)}</span>
            )}
          </div>
        </div>

        {/* Alternativas textuais mais próximas */}
        {alternativas.length > 0 && (
          <div className="pt-2 border-t border-slate-100">
            <span className="text-[10px] font-bold text-slate-600 block mb-1">Outras alternativas avaliadas:</span>
            <div className="flex flex-wrap gap-1.5">
              {alternativas.map((alt) => (
                <span
                  key={alt.setor}
                  className="px-2 py-0.5 bg-slate-50 border border-slate-200 text-slate-600 rounded text-[10px] font-medium"
                >
                  {alt.setor} <strong className="text-slate-800">({alt.score.toFixed(2)})</strong>
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Ação Exclusiva para Gestor */}
      <div className="pt-1 space-y-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={salvando}
            onClick={() => onConfirmarSugestao?.(setorSugerido)}
            className="flex-1 bg-[#059669] hover:bg-[#047857] disabled:bg-slate-300 text-white py-2 px-3 rounded-lg font-black text-xs flex items-center justify-center gap-1.5 transition-colors shadow-sm cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803d] focus-visible:ring-offset-2"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2.5" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
            <span>Confirmar Setor Sugerido ({setorSugerido})</span>
          </button>
        </div>
        <p className="text-[10px] text-slate-500 font-medium text-center">
          Ou selecione outro setor oficial no seletor de encaminhamento abaixo.
        </p>
      </div>
    </div>
  );
};
