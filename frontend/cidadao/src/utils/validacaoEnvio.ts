export interface EstadoLocalizacaoRascunho {
  modoEdicao: boolean;
  buscaTexto: string;
  pontoAtivo: { lat: number; lon: number } | null;
}

/**
 * Indica se há uma localização informada (texto manual, autocomplete ou GPS)
 * ainda em modo de edição e pendente de confirmação explícita pelo cidadão.
 */
export function possuiLocalizacaoPendente(estado: EstadoLocalizacaoRascunho): boolean {
  if (!estado.modoEdicao) return false;
  return estado.buscaTexto.trim().length > 0 || estado.pontoAtivo !== null;
}

export interface AlvoFocoLocalizacao {
  disabled?: boolean;
  hidden?: boolean | string;
  focus: () => void;
  scrollIntoView?: (options?: ScrollIntoViewOptions) => void;
}

/**
 * Seleciona o primeiro controle disponível e focável para orientar o cidadão
 * quando há localização pendente de confirmação (evita focar botão desabilitado
 * durante geocodificação reversa, redirecionando ao campo de busca).
 */
export function selecionarAlvoFocoLocalizacao<T extends AlvoFocoLocalizacao>(
  botaoConfirmar: T | null,
  campoBusca: T | null
): T | null {
  const estaDisponivel = (elemento: T | null): elemento is T =>
    elemento !== null && !elemento.disabled && !elemento.hidden;

  if (estaDisponivel(botaoConfirmar)) return botaoConfirmar;
  if (estaDisponivel(campoBusca)) return campoBusca;
  return null;
}

export interface ConfirmacaoProtocoloState {
  protocolo?: string;
  demanda?: {
    protocolo?: string;
    descricao?: string;
    endereco?: string | null;
    latitude?: number | null;
    longitude?: number | null;
    accuracy?: number | null;
    data_criacao?: string;
    setor?: string;
  };
}

// Formato real gerado pelo backend (protocoloService.ts): AAAANNNNNN (10 dígitos numéricos, sequência >= 1).
// Contempla também o formato legado de 12 dígitos suportado em format.ts (AAAAMMDDNNNN).
const REGEX_PROTOCOLO_REAL = /^(?:\d{4}(?!000000)\d{6}|\d{8}(?!0000)\d{4})$/;

function normalizarProtocoloSeValido(valor: unknown): string | null {
  if (typeof valor !== 'string') return null;
  const limpo = valor.trim();
  return REGEX_PROTOCOLO_REAL.test(limpo) ? limpo : null;
}

/**
 * Extrai o primeiro protocolo válido recebido via `location.state`
 * (avaliando `state.protocolo` e, em caso de ausência/invalidade, `state.demanda.protocolo`).
 * Retorna `null` quando nenhum valor compatível com o formato real está disponível.
 */
export function extrairProtocoloValido(
  state: ConfirmacaoProtocoloState | null | undefined
): string | null {
  return (
    normalizarProtocoloSeValido(state?.protocolo) ??
    normalizarProtocoloSeValido(state?.demanda?.protocolo)
  );
}
