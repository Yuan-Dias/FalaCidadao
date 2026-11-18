export interface ErroCatalogoItem {
    status: number;
    codigo: string;
    mensagem: string;
}

export const ERROS = {
    E_CPF_INVALIDO: {
        status: 400,
        codigo: 'E_CPF_INVALIDO',
        mensagem: 'CPF inválido.'
    },
    E_CPF_OBRIGATORIO: {
        status: 400,
        codigo: 'E_CPF_OBRIGATORIO',
        mensagem: 'CPF é obrigatório.'
    },
    E_ENDERECO_OBRIGATORIO: {
        status: 400,
        codigo: 'E_ENDERECO_OBRIGATORIO',
        mensagem: 'Endereço é obrigatório.'
    },
    E_DESCRICAO_OBRIGATORIA: {
        status: 400,
        codigo: 'E_DESCRICAO_OBRIGATORIA',
        mensagem: 'Descrição é obrigatória.'
    },
    E_CIDADAO_NAO_ENCONTRADO: {
        status: 404,
        codigo: 'E_CIDADAO_NAO_ENCONTRADO',
        mensagem: 'Cidadão não encontrado.'
    },
    E_DEMANDA_NAO_ENCONTRADA: {
        status: 404,
        codigo: 'E_DEMANDA_NAO_ENCONTRADA',
        mensagem: 'Demanda não encontrada.'
    },
    E_RATE_LIMIT: {
        status: 429,
        codigo: 'E_RATE_LIMIT',
        mensagem: 'Muitas tentativas. Tente novamente mais tarde.'
    },
    E_NAO_AUTORIZADO: {
        status: 401,
        codigo: 'E_NAO_AUTORIZADO',
        mensagem: 'Token de autenticação não fornecido ou inválido.'
    },
    E_INTERNO: {
        status: 500,
        codigo: 'E_INTERNO',
        mensagem: 'Erro interno do servidor.'
    },
    E_IDEMPOTENCY_CONFLICT: {
        status: 409,
        codigo: 'E_IDEMPOTENCY_CONFLICT',
        mensagem: 'Operação em processamento ou chave de idempotência já utilizada.'
    },
    E_FOTO_OBRIGATORIA: {
        status: 400,
        codigo: 'E_FOTO_OBRIGATORIA',
        mensagem: 'A fotografia capturada pela câmera é obrigatória.'
    },
    E_COORDENADAS_OBRIGATORIAS: {
        status: 400,
        codigo: 'E_COORDENADAS_OBRIGATORIAS',
        mensagem: 'Localização GPS é obrigatória para o registro.'
    },
    E_COORDENADAS_INVALIDAS: {
        status: 400,
        codigo: 'E_COORDENADAS_INVALIDAS',
        mensagem: 'Coordenadas geográficas inválidas ou fora dos limites permitidos.'
    },
    E_UPLOAD_EXPIRADO: {
        status: 400,
        codigo: 'E_UPLOAD_EXPIRADO',
        mensagem: 'Token de fotografia expirado, inválido ou já utilizado.'
    },
    E_ARQUIVO_INVALIDO: {
        status: 400,
        codigo: 'E_ARQUIVO_INVALIDO',
        mensagem: 'Arquivo inválido. Formato não suportado ou conteúdo corrompido.'
    },
    E_GEOCODIFICACAO_FALHOU: {
        status: 400,
        codigo: 'E_GEOCODIFICACAO_FALHOU',
        mensagem: 'Não foi possível identificar o endereço a partir da localização. Tente novamente em local aberto.'
    },
    E_PRECISAO_INSUFICIENTE: {
        status: 400,
        codigo: 'E_PRECISAO_INSUFICIENTE',
        mensagem: 'Precisão do sinal GPS insuficiente (margem de erro superior ao limite permitido de 200 metros).'
    }
} as const;

export type CodigoErro = keyof typeof ERROS;

export interface RespostaErroPadrao {
    sucesso: false;
    codigo: string;
    mensagem: string;
    detalhes?: any;
}
