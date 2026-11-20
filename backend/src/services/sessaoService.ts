import type { CredenciaisSessao } from '../models/sessaoModel.js';
import { AppError } from '../utils/AppError.js';
import { getSecureTokenBaseUrl, isEmulatorMode } from '../config/firebase.js';

const isObject = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

export const validarCredenciaisSessao = (
    token: unknown,
    refreshToken: unknown,
    expiresIn: unknown
): CredenciaisSessao => {
    const segundos = typeof expiresIn === 'string' || typeof expiresIn === 'number'
        ? Number(expiresIn)
        : NaN;

    if (
        typeof token !== 'string' || !token.trim() ||
        typeof refreshToken !== 'string' || !refreshToken.trim() ||
        !Number.isFinite(segundos) || segundos <= 0
    ) {
        throw new AppError('O serviço de autenticação retornou uma sessão inválida.', 502);
    }

    return { token, refreshToken, expiresIn: segundos };
};

export const renovarSessaoFirebase = async (
    refreshToken: string
): Promise<CredenciaisSessao> => {
    const apiKey = process.env.FIREBASE_API_KEY || (isEmulatorMode ? 'fake-emulator-api-key' : undefined);
    if (!apiKey) {
        throw new AppError('Configuração da API Key não encontrada.', 500);
    }

    const tokenBaseUrl = getSecureTokenBaseUrl();
    let response: Response;
    try {
        response = await fetch(
            `${tokenBaseUrl}/v1/token?key=${encodeURIComponent(apiKey)}`,
            {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: new URLSearchParams({
                    grant_type: 'refresh_token',
                    refresh_token: refreshToken
                }).toString(),
                signal: AbortSignal.timeout(10000)
            }
        );
    } catch {
        throw new AppError('Não foi possível conectar ao serviço de autenticação. Tente novamente.', 503);
    }

    const data: unknown = await response.json().catch(() => null);
    if (!isObject(data)) {
        throw new AppError('O serviço de autenticação retornou uma resposta inválida.', 502);
    }

    if (!response.ok) {
        const codigo = isObject(data.error) && typeof data.error.message === 'string'
            ? data.error.message
            : '';

        if (response.status === 429 || codigo === 'TOO_MANY_ATTEMPTS_TRY_LATER') {
            throw new AppError('Muitas tentativas de renovação. Tente novamente mais tarde.', 429);
        }

        if ([
            'TOKEN_EXPIRED',
            'USER_DISABLED',
            'USER_NOT_FOUND',
            'INVALID_REFRESH_TOKEN',
            'PROJECT_NUMBER_MISMATCH'
        ].includes(codigo)) {
            throw new AppError('Sua sessão não pode ser renovada. Faça login novamente.', 401);
        }

        throw new AppError('O serviço de autenticação não conseguiu renovar a sessão.', 502);
    }

    return validarCredenciaisSessao(
        data.id_token,
        data.refresh_token,
        data.expires_in
    );
};
