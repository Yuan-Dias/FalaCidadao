# RELATÓRIO DE PREPARAÇÃO DOS FRONTENDS PARA HOSPEDAGEM NA VERCEL

**Projeto:** Fala Cidadão  
**Data:** 23/11/2026  
**Branch:** `feature/configuracao-ambientes-firebase`  
**Projetos Preparados:**  
1. `frontend/cidadao` (Portal do Cidadão - React 19 + Vite 8 + PWA)  
2. `frontend/prefeitura` (Portal de Gestão Municipal - React 19 + Vite 8)

---

## 1. RESUMO EXECUTIVO

Os dois frontends do ecossistema Fala Cidadão foram preparados e homologados para hospedagem estática distribuída na borda (*Vercel Edge Network*).

As correções eliminaram o acoplamento a URLs locais em produção, tornaram as conexões com o backend 100% configuráveis por variáveis de ambiente padronizadas (`VITE_API_URL` e `VITE_CIDADAO_URL`), adicionaram fallback de roteamento SPA via `vercel.json` e preservaram integralmente o fluxo de desenvolvimento local e os testes existentes.

---

## 2. ARQUIVOS MODIFICADOS E CRIADOS

### A. Frontend Cidadão (`frontend/cidadao`)

1. **`frontend/cidadao/vercel.json` (Criado):**
   - Configura a regra canônica de `rewrites` da Vercel (`"source": "/(.*)"`, `"destination": "/index.html"`).
   - *Justificativa:* Garante que rotas diretas do React Router (`/demandas`, `/acessar`, `/registrar`, `/confirmacao`) e recargas de página (F5) não resultem em erro `404 Not Found`.
2. **`frontend/cidadao/src/services/api.ts` (Modificado):**
   - Implementada a função `resolverBaseUrl()` que normaliza `import.meta.env.VITE_API_URL`.
   - *Justificativa:* Caso o operador configure na Vercel a raiz do backend com ou sem o sufixo `/api` (ex: `https://meu-backend.vercel.app` ou `https://meu-backend.vercel.app/api`), a chamada garante o sufixo correto `/api`, evitando duplicações ou rotas quebradas. Mantém `/api` como fallback para desenvolvimento local.
3. **`frontend/cidadao/vite.config.ts` (Modificado):**
   - Proxy do Vite atualizado para `process.env.API_PROXY_TARGET || 'http://localhost:3000'`.
   - *Justificativa:* Permite customizar a porta de proxy no ambiente local via variável sem alterar o código.
4. **`frontend/cidadao/.env.example` (Modificado):**
   - Documentadas as instruções de `VITE_API_URL` para ambiente local vs. produção na Vercel.

### B. Frontend Prefeitura (`frontend/prefeitura`)

1. **`frontend/prefeitura/vercel.json` (Criado):**
   - Configura o fallback de roteamento SPA da Vercel para `/index.html`.
   - *Justificativa:* Permite acesso direto e refresh em rotas protegidas e profundas (`/login`, `/home-gestor`, `/demandas-gestor`, `/relatorios-gestor`, `/perfil-gestor`).
2. **`frontend/prefeitura/src/services/apiConfig.ts` (Criado):**
   - Módulo utilitário com `obterUrlApi(endpoint: string): string`.
   - *Justificativa:* Resolve a URL da API dinamicamente a partir de `import.meta.env.VITE_API_URL`. Se a variável não estiver definida (cenário de desenvolvimento local), devolve a rota relativa original (ex: `/api/auth/login`), mantendo o funcionamento nativo do proxy do Vite. Se definida em produção, anexa a URL base do backend de forma segura.
3. **`frontend/prefeitura/src/services/authService.ts` (Modificado):**
   - A função `enviar` agora passa a URL por `obterUrlApi(url)`.
   - *Justificativa:* Assegura que login, recuperação de senha e perfil alcancem a API configurada em produção.
4. **`frontend/prefeitura/src/services/sessao.ts` (Modificado):**
   - O helper `apiFetch` e a rotina de renovação de token `renovar` utilizam `obterUrlApi(url)`.
   - *Justificativa:* Garante que todas as chamadas autenticadas de gestão respeitem o endereço da API remota.
5. **`frontend/prefeitura/src/pages/Postagens_gestor.tsx` (Modificado):**
   - Chamada direta de listagem atualizada para `fetch(obterUrlApi('/api/postagens'))`.
   - *Justificativa:* Evita que a requisição seja enviada para o host estático do frontend na Vercel.
6. **`frontend/prefeitura/src/pages/Login_gestao.tsx` (Modificado):**
   - Substituída a atribuição estática `window.location.href = 'http://localhost:5173'` por:
     ```typescript
     const urlCidadao = (import.meta.env?.VITE_CIDADAO_URL as string | undefined)?.trim() || 'http://localhost:5173';
     window.location.href = urlCidadao;
     ```
   - *Justificativa:* **Elimina o redirecionamento hardcoded para localhost em produção** ao clicar no botão "Voltar para o Portal do Cidadão", permitindo configurar o domínio de produção através de `VITE_CIDADAO_URL`.
7. **`frontend/prefeitura/.env.example` (Modificado):**
   - Documentadas as variáveis `VITE_API_URL` e `VITE_CIDADAO_URL`.

---

## 3. DIRETRIZES DE DEPLOY NA VERCEL

Para hospedar os dois frontends a partir do repositório monorepo, recomenda-se criar **dois projetos distintos** no painel da Vercel:

### Projeto 1: Fala Cidadão (Portal Cidadão)
- **Nome sugerido na Vercel:** `falacidadao-app`
- **Root Directory:** `frontend/cidadao`
- **Framework Preset:** `Vite`
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **Variáveis de Ambiente na Vercel:**
  | Variável | Valor Recomendado | Finalidade |
  | :--- | :--- | :--- |
  | `VITE_API_URL` | `https://falacidadao-api.vercel.app/api` | URL da API Express hospedada na Vercel |

### Projeto 2: Fala Cidadão Gestão (Portal Prefeitura)
- **Nome sugerido na Vercel:** `falacidadao-gestao`
- **Root Directory:** `frontend/prefeitura`
- **Framework Preset:** `Vite`
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **Variáveis de Ambiente na Vercel:**
  | Variável | Valor Recomendado | Finalidade |
  | :--- | :--- | :--- |
  | `VITE_API_URL` | `https://falacidadao-api.vercel.app` | URL base do backend Express na Vercel |
  | `VITE_CIDADAO_URL` | `https://falacidadao-app.vercel.app` | Domínio do Portal do Cidadão para o botão de retorno |

---

## 4. RESULTADO DOS TESTES E VALIDAÇÕES

### A. Compilação de Produção e TypeScript
1. **Frontend Cidadão:**
   ```bash
   npm run build --prefix frontend/cidadao
   ```
   - **Status:** Sucesso (Exit Code 0).
   - **Tempo:** ~1.36s.
   - **Artefatos:** `dist/index.html` (1.06 KB), `dist/assets/index-*.js` (373 KB / 114 KB gzip), `dist/sw.js` (PWA precache de 402 KB gerado).
2. **Frontend Prefeitura:**
   ```bash
   npm run build --prefix frontend/prefeitura
   ```
   - **Status:** Sucesso (Exit Code 0).
   - **Tempo:** ~4.94s.
   - **Artefatos:** `dist/index.html` (0.47 KB), `dist/assets/index-*.js` (379 KB / 101 KB gzip).
3. **Backend Typecheck:**
   ```bash
   node backend/node_modules/typescript/bin/tsc --project backend/tsconfig.json --noEmit
   ```
   - **Status:** Sucesso (Exit Code 0, zero erros).

### B. Suíte de Testes Automatizados
- **Testes do Frontend Cidadão:**
  ```bash
  cd frontend/cidadao && npm test
  ```
  - **Resultado:** **26 testes executados — 26 aprovados, 0 falhas.**
  - Cobertura: Validação de CPF, `demandaService`, `geocodificacaoService`, `postagemService`, `toastService`, `uploadService`.

### C. Auditoria de URLs Locais Restantes
Busca textual por referências a `localhost` ou `127.0.0.1` nos frontends:
- As únicas ocorrências restantes são:
  - Fallbacks intencionais de desenvolvimento local (`API_PROXY_TARGET || 'http://localhost:3000'`).
  - Fallback local de redirecionamento (`VITE_CIDADAO_URL || 'http://localhost:5173'`).
  - Documentação em `.env.example`.
- **Nenhuma URL de localhost está ativa ou rígida em ambiente de produção.**

---

## 5. PENDÊNCIAS E INTEGRAÇÃO COM O BACKEND

1. **Configuração de CORS no Backend:**
   - Quando os frontends forem publicados nos domínios da Vercel (ex: `falacidadao-app.vercel.app` e `falacidadao-gestao.vercel.app`), o backend Express precisará ter a variável `ALLOWED_ORIGINS` configurada com essas origens exatas para autorizar as requisições com credenciais/cookies.
2. **Preparação do Backend Serverless:**
   - Próxima etapa do plano de implantação: criação do adapter serverless (`backend/api/index.ts`) para exportar o aplicativo Express sem invocar `app.listen()`.

---

## 6. STATUS FINAL

Os dois frontends estão **100% preparados para build, navegação SPA e deploy na Vercel**, com retrocompatibilidade local rigorosamente preservada e sem qualquer impacto em regras de negócio.
