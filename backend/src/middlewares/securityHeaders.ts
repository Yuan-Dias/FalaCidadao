import type { Request, Response, NextFunction } from 'express';

/**
 * Middleware de Hardening de Segurança HTTP:
 * Aplica cabeçalhos de defesa em profundidade (Clickjacking, Sniffing, XSS e Política de Permissões).
 */
export const securityHeaders = (req: Request, res: Response, next: NextFunction): void => {
    // Previne que o navegador tente adivinhar o MIME type (MIME sniffing)
    res.setHeader('X-Content-Type-Options', 'nosniff');

    // Previne que a aplicação seja renderizada em iframes de outros domínios (Clickjacking)
    res.setHeader('X-Frame-Options', 'DENY');

    // Desativa proteções legadas problemáticas de XSS em navegadores antigos
    res.setHeader('X-XSS-Protection', '0');

    // HSTS (HTTP Strict Transport Security) em ambiente de produção
    if (process.env.NODE_ENV === 'production') {
        res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
    }

    // Política de Referrer estrita
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

    // Permissions Policy para restringir APIs de hardware
    res.setHeader('Permissions-Policy', 'geolocation=(self), camera=(), microphone=()');

    next();
};
