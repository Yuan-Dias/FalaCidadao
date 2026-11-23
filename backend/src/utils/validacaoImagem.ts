import { AppError } from './AppError.js';

export interface ResultadoValidacaoImagem {
    valido: boolean;
    mimeReal: 'image/jpeg' | 'image/png' | 'image/webp' | null;
    extensaoRecomendada: '.jpg' | '.png' | '.webp' | null;
    motivo?: string;
}

/**
 * Inspeciona os Magic Numbers (assinatura binária nos primeiros bytes do buffer)
 * para garantir que o arquivo é genuinamente uma imagem JPEG, PNG ou WEBP,
 * impedindo ataques de extensão mascarada (ex: script executável com extensão .jpg).
 */
export function detectarTipoImagemReal(buffer: Buffer): ResultadoValidacaoImagem {
    if (!buffer || buffer.length < 12) {
        return {
            valido: false,
            mimeReal: null,
            extensaoRecomendada: null,
            motivo: 'Arquivo corrompido ou menor que o cabeçalho mínimo exigido (12 bytes).'
        };
    }

    // 1. JPEG: Inicia com FF D8 FF
    if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
        return {
            valido: true,
            mimeReal: 'image/jpeg',
            extensaoRecomendada: '.jpg'
        };
    }

    // 2. PNG: Inicia com 89 50 4E 47 0D 0A 1A 0A
    if (
        buffer[0] === 0x89 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x4e &&
        buffer[3] === 0x47 &&
        buffer[4] === 0x0d &&
        buffer[5] === 0x0a &&
        buffer[6] === 0x1a &&
        buffer[7] === 0x0a
    ) {
        return {
            valido: true,
            mimeReal: 'image/png',
            extensaoRecomendada: '.png'
        };
    }

    // 3. WEBP: Formato RIFF (bytes 0..3: 'RIFF', bytes 8..11: 'WEBP')
    // 'R'=0x52, 'I'=0x49, 'F'=0x46, 'F'=0x46
    // 'W'=0x57, 'E'=0x45, 'B'=0x42, 'P'=0x50
    if (
        buffer[0] === 0x52 &&
        buffer[1] === 0x49 &&
        buffer[2] === 0x46 &&
        buffer[3] === 0x46 &&
        buffer[8] === 0x57 &&
        buffer[9] === 0x45 &&
        buffer[10] === 0x42 &&
        buffer[11] === 0x50
    ) {
        return {
            valido: true,
            mimeReal: 'image/webp',
            extensaoRecomendada: '.webp'
        };
    }

    return {
        valido: false,
        mimeReal: null,
        extensaoRecomendada: null,
        motivo: 'Assinatura binária incompatível. Apenas imagens JPEG, PNG ou WEBP autênticas são permitidas.'
    };
}

/**
 * Valida o arquivo completo: tamanho máximo (10MB), tipo declarado e assinatura binária real.
 */
export function validarArquivoImagem(
    buffer: Buffer,
    tipoMimeDeclarado: string,
    tamanhoMaximoBytes: number = 10 * 1024 * 1024 // 10MB
): { mimeReal: string; extensao: string } {
    if (!buffer || buffer.length === 0) {
        throw new AppError('Nenhum dado de arquivo recebido.', 400, 'E_REQUISICAO_INVALIDA');
    }

    if (buffer.length > tamanhoMaximoBytes) {
        throw new AppError(
            `Tamanho do arquivo excede o limite máximo permitido de ${Math.round(tamanhoMaximoBytes / (1024 * 1024))}MB.`,
            400,
            'E_REQUISICAO_INVALIDA'
        );
    }

    const tiposPermitidos = ['image/jpeg', 'image/png', 'image/webp'];
    const mimeNormalizado = (tipoMimeDeclarado || '').toLowerCase().trim();

    if (!tiposPermitidos.includes(mimeNormalizado)) {
        throw new AppError(
            `Formato de arquivo não suportado (${tipoMimeDeclarado}). Formatos aceitos: JPG, PNG, WEBP.`,
            400,
            'E_REQUISICAO_INVALIDA'
        );
    }

    const resultadoBinario = detectarTipoImagemReal(buffer);
    if (!resultadoBinario.valido || !resultadoBinario.mimeReal || !resultadoBinario.extensaoRecomendada) {
        throw new AppError(
            resultadoBinario.motivo || 'O conteúdo do arquivo não corresponde a uma imagem válida.',
            400,
            'E_REQUISICAO_INVALIDA'
        );
    }

    const mimeDetectado = resultadoBinario.mimeReal;
    const ehEquivalenteJpeg = (mimeNormalizado === 'image/jpeg' || mimeNormalizado === 'image/jpg') && mimeDetectado === 'image/jpeg';
    if (!ehEquivalenteJpeg && mimeNormalizado !== mimeDetectado) {
        throw new AppError(
            `O conteúdo binário do arquivo (${mimeDetectado}) diverge do formato declarado (${mimeNormalizado}).`,
            400,
            'E_REQUISICAO_INVALIDA'
        );
    }

    return {
        mimeReal: resultadoBinario.mimeReal,
        extensao: resultadoBinario.extensaoRecomendada
    };
}
