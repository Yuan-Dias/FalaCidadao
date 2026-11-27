# FALA CIDADÃO — RELATÓRIO DE CORREÇÃO DE SEGURANÇA E SIMPLIFICAÇÃO SERVERLESS

**Data:** 23 de Novembro de 2026  
**Perfil:** Engenheiro de Software Sênior & Especialista Serverless  
**Branch:** `feature/configuracao-ambientes-firebase`  
**Commit HEAD:** `286dd5ceb53c8fa88139ec9e32bef06b352b413b`

---

## 1. Problemas Corrigidos

A auditoria independente havia reprovado a adaptação inicial por dois riscos de segurança e identificado uma oportunidade de simplificação arquitetural:

1. **Eliminação da Dependência de `x-matched-path` (Vulnerabilidade de Header Spoofing / Path Confusion):**
   - **Causa:** O middleware anterior confiava no cabeçalho `req.headers['x-matched-path']` sempre que `req.url.startsWith('/api/index')`, permitindo que um cliente externo forjasse a rota interna via cabeçalho HTTP.
   - **Correção:** O middleware foi **completamente removido** de [backend/src/app.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/app.ts). Nenhuma modificação arbitrária de `req.url` é executada. O Express recebe e roteia os caminhos e query strings de forma 100% nativa.
2. **Correção do `trust proxy` (Vulnerabilidade de IP Spoofing em Dev e Ambientes Diretos):**
   - **Causa:** Anteriormente, `app.set('trust proxy', 1)` era executado incondicionalmente, permitindo que qualquer requisição local forjasse seu IP enviando `X-Forwarded-For: <qualquer_ip>`, burlando o rate limiter `limitadorIp`.
   - **Correção:** Criada a função `configurarTrustProxy(app)`, que habilita `trust proxy: 1` **exclusivamente quando executando sob a infraestrutura da Vercel** (identificada pela variável de ambiente de sistema `process.env.VERCEL`). Em desenvolvimento local ou execução direta sem proxy, `trust proxy` permanece rigorosamente `false`, garantindo que o IP utilizado seja o endereço real do socket TCP (`req.socket.remoteAddress`). Adicionalmente, suporta configuração explícita via `TRUST_PROXY` para proxies documentados (ex.: Nginx próprio).
3. **Adoção do Suporte Nativo (*Zero-Configuration*) da Vercel para Express:**
   - **Causa:** O uso do subdiretório `backend/api/index.ts` em conjunto com o rewrite universal em `backend/vercel.json` (`/(.*) -> /api/index`) era uma sobrecarga legada que gerava acoplamento desnecessário.
   - **Correção:** Removidos `backend/api/index.ts` e `backend/vercel.json`. A Vercel detecta nativamente o arquivo [backend/src/app.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/app.ts) como ponto de entrada do framework Express através de `export default app;`.

---

## 2. Arquivos Modificados e Removidos

### 2.1. Arquivos Modificados
* [backend/src/app.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/app.ts):
  - Removido o middleware que manipulava `req.url` a partir de `x-matched-path`.
  - Implementada a função exportada `configurarTrustProxy(app)` com detecção de `process.env.VERCEL` e `process.env.TRUST_PROXY`.
  - Mantidas as exportações `export { app, configurarTrustProxy };` e `export default app;`.
* [backend/.env.example](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/.env.example):
  - Documentada a variável opcional `TRUST_PROXY` e o comportamento padrão com a Vercel.
* [backend/test/api/serverlessEntry.test.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/test/api/serverlessEntry.test.ts):
  - Atualizado para testar diretamente o suporte nativo em `src/app.ts`, imunidade a spoofing de `x-matched-path`, comportamento estrito de `trust proxy` e preservação de query parameters.

### 2.2. Arquivos Removidos
* `backend/api/index.ts`: Eliminado. Desnecessário com o suporte nativo a `src/app.ts`.
* `backend/vercel.json`: Eliminado. O rewrite universal foi descartado, permitindo o roteamento nativo da Vercel Edge Network.

---

## 3. Justificativa da Arquitetura Final

Conforme a [documentação oficial da Vercel para Express](https://vercel.com/docs/frameworks/backend/express), a plataforma possui suporte de infraestrutura dedicado para aplicações Express.

1. **Detecção Automática:**
   Quando o **Root Directory** do projeto é configurado como `backend`, a Vercel busca pontos de entrada padrão: `app.ts`, `server.ts`, `src/app.ts`, `src/server.ts`, etc.
2. **Critério de Inicialização Serverless:**
   Como [backend/src/app.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/app.ts) contém `export default app;` e **não chama `app.listen()`**, a Vercel o seleciona e encapsula automaticamente em seu runtime de Fluid Compute / Serverless Function.
3. **Preservação da Execução Local:**
   O arquivo [backend/src/server.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/server.ts) permanece intacto. Os scripts locais do `package.json` (`npm run dev` com tsx e `npm start` com node dist/server.js) continuam iniciando a aplicação via `server.ts` com portas locais (`PORT=3000`), warm-up de modelos e rotinas de drenagem.

---

## 4. Como Funciona o `trust proxy`

O comportamento de rede foi parametrizado em `configurarTrustProxy(app)`:

```typescript
export function configurarTrustProxy(aplicacao: express.Application): void {
    if (process.env.VERCEL) {
        aplicacao.set('trust proxy', 1);
    } else if (process.env.TRUST_PROXY) {
        const tp = process.env.TRUST_PROXY.trim();
        if (tp === 'true') {
            aplicacao.set('trust proxy', true);
        } else if (tp === 'false') {
            aplicacao.set('trust proxy', false);
        } else if (!isNaN(Number(tp))) {
            aplicacao.set('trust proxy', Number(tp));
        } else {
            aplicacao.set('trust proxy', tp);
        }
    } else {
        aplicacao.set('trust proxy', false);
    }
}
```

* **Na Vercel (`process.env.VERCEL` presente):**
  A Vercel opera como um reverse proxy seguro que gerencia e sanitiza os cabeçalhos `X-Forwarded-For`, `X-Real-IP` e `x-vercel-forwarded-for`. Ao definir `trust proxy: 1`, o Express confia no primeiro salto (a borda da Vercel) e extrai o IP real do cliente para o rate limiter (`limitadorIp`).
* **Em Desenvolvimento Local ou Servidor Direto (`process.env.VERCEL` ausente e sem `TRUST_PROXY`):**
  `trust proxy` fica configurado como `false`. Se um cliente malicioso enviar `X-Forwarded-For: 1.2.3.4`, o Express **descarta** o cabeçalho e obtém o IP direto da conexão TCP (`req.socket.remoteAddress = 127.0.0.1`). Isso blinda o sistema contra bypass de rate limit por rotação de cabeçalhos.

---

## 5. Testes Efetivamente Executados

### 5.1. Suíte Nativa Serverless e Segurança (`backend/test/api/serverlessEntry.test.ts`)
Executada com: `npx --prefix backend tsx --test backend/test/api/serverlessEntry.test.ts`
* ✔ **Teste 1:** Exportação default e nomeada de `app` em `src/app.ts`.
* ✔ **Teste 2:** Ausência de chamada a `app.listen()` durante a importação.
* ✔ **Teste 3:** Ausência de inicialização do worker ou timers de fila de IA no import.
* ✔ **Teste 4:** Validação de `configurarTrustProxy` em todos os cenários (Vercel, local e explícito).
* ✔ **Teste 5 (Anti-Spoofing):** Em ambiente local sem proxy, requisição com `X-Forwarded-For: 203.0.113.195` forjado resulta em `req.ip === '127.0.0.1'`. Cabeçalho falso ignorado com sucesso.
* ✔ **Teste 6:** Em ambiente sob proxy confiável, `req.ip` avalia corretamente o IP do cliente.
* ✔ **Teste 7 (Imunidade a Path Confusion):** Requisição para `GET /` enviando cabeçalho `x-matched-path: /api/admin/rota-proibida` responde normalmente com a rota original (`GET /` - status 200). Cabeçalho malicioso não surte nenhum efeito.
* ✔ **Teste 8:** Preservação estrita de rotas e parâmetros codificados de query string (`?pagina=2&limite=20&busca=luz%20poste`).
* ✔ **Teste 9:** Ponto de entrada local tradicional (`src/server.ts`) consome `app.ts` sem qualquer regressão.
* **Resultado:** **9 testes executados e 100% aprovados** (0 falhas).

### 5.2. Testes Unitários de Serviços e Controladores
Executados com: `npx --prefix backend tsx --test ...`
* `test/utils/validacaoImagem.test.ts` (12 testes aprovados)
* `test/services/storageService.test.ts` (32 testes aprovados)
* `test/controllers/controllers.test.ts` (34 testes aprovados)
* **Resultado:** **78 testes executados e 100% aprovados** (0 falhas).

### 5.3. Compilação TypeScript
* Executado: `npm --prefix backend run build` (`tsc`).
* **Resultado:** **Sucesso (0 erros de tipagem)**.

---

## 6. Testes Não Executados e Respectivas Limitações

* **Testes de Integração de Demanda e Upload (`integracaoUploadDemanda.test.ts`, `integracaoClassificador.test.ts`):**
  - **Motivo de Não Execução:** Esses testes dependem do Firebase Emulator Suite em execução ativa nas portas `8080` (Firestore) e `9099` (Auth). Na ausência dos emuladores locais, o SDK do Google Cloud retém a conexão tentando consultar o endpoint de metadados (`169.254.169.254`), gerando retenção de 120 segundos.
  - Para executá-los em ambiente de desenvolvimento, é necessário subir previamente o emulador via `firebase emulators:start`.

---

## 7. Verificação Final da Vercel e Monorepo

1. **Entrada do Backend:** `backend/src/app.ts` (reconhecido automaticamente pelo framework preset Express da Vercel).
2. **Configuração de Diretório:**
   - No painel da Vercel, o **Root Directory** deve ser `backend`.
   - A opção **"Include source files outside of the Root Directory in the Build Step"** DEVE estar **HABILITADA** para resolução de `@falacidadao/shared` (`file:../shared`).
3. **Integridade dos Frontends:**
   - Nenhum arquivo nos projetos `frontend/cidadao` e `frontend/prefeitura` foi modificado.

---

## 8. Conclusão

Todas as causas que motivaram a reprovação na auditoria anterior foram sanadas:
- O middleware de `x-matched-path` foi totalmente eliminado.
- O `trust proxy` foi blindado contra IP spoofing em ambiente local e condicionado ao ambiente da Vercel.
- O adaptador intermediário `api/index.ts` e o arquivo `vercel.json` foram substituídos pelo suporte nativo e oficial da Vercel ao Express.
- A compilação TypeScript está 100% limpa e 87 testes automatizados unitários/de segurança foram validados com sucesso.
