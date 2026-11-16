import { ERROS, type CodigoErro } from '@falacidadao/shared';

export class AppError extends Error {
    public readonly statusCode: number;
    public readonly codigo: string;
    public readonly isOperational: boolean;
    public readonly detalhes?: any;

    constructor(
        messageOrCode: string,
        statusCode?: number,
        codigoOrIsOperational?: string | boolean,
        detalhes?: any,
        isOperational = true
    ) {
        let op = isOperational;
        let cod: string | undefined;

        if (typeof codigoOrIsOperational === 'boolean') {
            op = codigoOrIsOperational;
        } else if (typeof codigoOrIsOperational === 'string') {
            cod = codigoOrIsOperational;
        }

        if (messageOrCode in ERROS && !statusCode) {
            const catalogo = ERROS[messageOrCode as CodigoErro];
            super(catalogo.mensagem);
            this.statusCode = catalogo.status;
            this.codigo = catalogo.codigo;
        } else {
            super(messageOrCode);
            this.statusCode = statusCode ?? 500;
            this.codigo = cod ?? AppError.deduzirCodigo(messageOrCode, this.statusCode);
        }

        this.detalhes = detalhes;
        this.isOperational = op;
        Error.captureStackTrace(this, this.constructor);
    }

    private static deduzirCodigo(msg: string, status: number): string {
        const lower = msg.toLowerCase();
        if (lower.includes('cpf')) {
            if (lower.includes('obrigatório') || lower.includes('não informado')) return ERROS.E_CPF_OBRIGATORIO.codigo;
            return ERROS.E_CPF_INVALIDO.codigo;
        }
        if (lower.includes('descrição') && lower.includes('obrigatór')) return ERROS.E_DESCRICAO_OBRIGATORIA.codigo;
        if (lower.includes('endereço') && lower.includes('obrigatór')) return ERROS.E_ENDERECO_OBRIGATORIO.codigo;
        if (lower.includes('não encontrada') || lower.includes('não encontrado') || status === 404) {
            if (lower.includes('cidadão')) return ERROS.E_CIDADAO_NAO_ENCONTRADO.codigo;
            return ERROS.E_DEMANDA_NAO_ENCONTRADA.codigo;
        }
        if (status === 401 || lower.includes('token') || lower.includes('não autorizado')) return ERROS.E_NAO_AUTORIZADO.codigo;
        if (status === 429) return ERROS.E_RATE_LIMIT.codigo;
        if (status === 409) return ERROS.E_IDEMPOTENCY_CONFLICT.codigo;
        return status >= 500 ? ERROS.E_INTERNO.codigo : 'E_REQUISICAO_INVALIDA';
    }
}
