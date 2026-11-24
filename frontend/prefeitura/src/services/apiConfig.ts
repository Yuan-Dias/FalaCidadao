/**
 * Utilitário central de resolução de URLs da API da Prefeitura.
 * 
 * Permite configurar uma URL base customizada para a API via variável de ambiente VITE_API_URL
 * (necessária em ambientes como a Vercel caso o backend esteja em outro domínio),
 * enquanto preserva o comportamento padrão de rotas relativas (/api) para desenvolvimento local com proxy do Vite.
 */
export const obterUrlApi = (endpoint: string): string => {
  const envUrl = (import.meta.env?.VITE_API_URL as string | undefined)?.trim();
  if (!envUrl) {
    return endpoint;
  }

  const base = envUrl.replace(/\/+$/, '');
  const endpointLimpo = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;

  // Se a base terminar com /api e o endpoint já começar com /api, evita duplicar /api/api
  if (base.endsWith('/api') && endpointLimpo.startsWith('/api')) {
    return `${base.slice(0, -4)}${endpointLimpo}`;
  }

  return `${base}${endpointLimpo}`;
};
