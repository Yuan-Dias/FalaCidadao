# FALA CIDADÃO — AUDITORIA INDEPENDENTE DA ADAPTAÇÃO SERVERLESS PARA VERCEL

**Data da Auditoria:** 23 de Novembro de 2026  
**Auditor:** Engenheiro de Software Sênior & Auditor de Segurança / Infraestrutura  
**Modo:** Estritamente READ-ONLY (nenhum arquivo de código foi alterado, nenhum commit/push/deploy executado)  
**Branch:** `feature/configuracao-ambientes-firebase`  
**Commit HEAD:** `286dd5ceb53c8fa88139ec9e32bef06b352b413b`

---

## 1. Verificação do Estado Git e Rastreabilidade das Modificações

O repositório foi inspecionado via comandos Git de leitura (`git status`, `git diff`, `git rev-parse`). O estado de trabalho contém modificações legítimas decorrentes de tarefas anteriores e as alterações específicas desta etapa.

### 1.1. Arquivos modificados na etapa de adaptação serverless:
1. `backend/src/app.ts`:
   - Adição de `app.set('trust proxy', 1)`.
   - Adição do middleware de normalização baseado em `req.headers['x-matched-path']`.
   - Aprimoramento do tratamento de CORS (`ALLOWED_ORIGINS` e `CORS_ORIGIN`).
   - Adição de `export default app;`.
2. `backend/.env.example`:
   - Documentação de `ALLOWED_ORIGINS` e `CORS_ORIGIN` com exemplos para a Vercel.

### 1.2. Arquivos novos criados nesta etapa:
1. `backend/api/index.ts`: Ponto de entrada da Vercel Function (`export default app; export { app };`).
2. `backend/vercel.json`: Regras de reescrita da Vercel (`/(.*)` $\rightarrow$ `/api/index`).
3. `backend/test/api/serverlessEntry.test.ts`: Suíte de testes automatizados do adaptador.
4. `RELATORIO_BACKEND_SERVERLESS_VERCEL.md`: Relatório emitido pela etapa de implementação.

---

## 2. Auditoria do Roteamento Vercel e Segurança de Cabeçalhos (`x-matched-path`)

A implementação em [backend/src/app.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/app.ts#L27-L35) introduziu o seguinte middleware:
```typescript
app.use((req: Request, _res: Response, next: NextFunction) => {
    const matchedPath = req.headers['x-matched-path'];
    if (typeof matchedPath === 'string' && matchedPath.length > 0 && req.url.startsWith('/api/index')) {
        const queryIndex = req.url.indexOf('?');
        const queryString = queryIndex !== -1 ? req.url.substring(queryIndex) : '';
        req.url = matchedPath + queryString;
    }
    next();
});
```

### 2.1. Análise Técnica e Fatos Comprovados:
1. **Natureza do cabeçalho `x-matched-path`:**
   - Na plataforma Vercel, `x-matched-path` é um cabeçalho de telemetria e roteamento interno injetado pelo proxy de borda (Edge Network), concebido prioritariamente para frameworks como Next.js identificarem o padrão de rota resolvido no sistema de arquivos (ex.: `/_error` ou `/api/users/[id]`).
   - **Não é uma API pública ou contrato estável documentado pela Vercel** para aplicações Node.js / Express genéricas.
2. **Caminho de Origem vs. Caminho de Destino:**
   - Em rewrites do tipo `/(.*) -> /api/index`, o cabeçalho `x-matched-path` reflete o *caminho casado internamente para entrega do artefato* (isto é, a rota de destino do proxy, muitas vezes `/api/index`). Ele não foi concebido como um equivalente canônico e confiável da URL original do cliente.
3. **Comportamento nativo do Express na Vercel:**
   - A Vercel possui suporte nativo (*Zero-Configuration*) para Express. Quando uma aplicação Express é exportada como default (`export default app`), a infraestrutura da Vercel encaminha a requisição HTTP mapeando o path do cliente diretamente.
   - Forçar uma reescrita universal de todas as rotas no `vercel.json` (`/(.*) -> /api/index`) e tentar "consertar" o `req.url` via `x-matched-path` é uma abordagem legada que introduz fragilidades desnecessárias.
4. **Vulnerabilidade de Segurança: Spoofing de Cabeçalho / Path Confusion:**
   - O middleware confia cegamente em `req.headers['x-matched-path']` sempre que `req.url.startsWith('/api/index')`.
   - Se um cliente externo malicioso enviar diretamente uma requisição HTTP para `https://backend.vercel.app/api/index` injetando o cabeçalho `x-matched-path: /api/admin/painel-secreto`, o middleware do Express aceitará o valor forjado e reescreverá internamente `req.url` para `/api/admin/painel-secreto`.
   - Como a Vercel não sanitiza ou remove o cabeçalho `x-matched-path` em requisições de entrada para funções genéricas de `@vercel/node`, **esta implementação abre uma vulnerabilidade de Request Header Spoofing / Path Confusion**.
5. **Preservação de Parâmetros e Query String:**
   - O fatiamento manual (`req.url.indexOf('?')` e concatenação) lida apenas superficialmente com query strings simples, mas não trata codificação percentual de URIs (`encodeURIComponent`), matrizes de consulta ou parâmetros repetidos, aumentando a fragilidade do parser.

---

## 3. Auditoria da Configuração de Proxy (`trust proxy`)

Em [backend/src/app.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/app.ts#L24-L25):
```typescript
// Suporte a proxy reverso (Vercel / Cloudflare / Nginx) para leitura correta de IP e headers
app.set('trust proxy', 1);
```

### 3.1. Análise Técnica e Riscos:
1. **Comportamento na Vercel (Produção):**
   - Na Vercel, a aplicação executa atrás de um proxy reverso gerenciado. O proxy de borda da Vercel insere e sanitiza os cabeçalhos `x-forwarded-for`, `x-real-ip` e `x-vercel-forwarded-for`.
   - Com `trust proxy: 1`, o Express considera que existe exatamente 1 salto confiável à frente dele, extraindo corretamente o IP do cliente a partir do `x-forwarded-for` para alimentar o middleware `limitadorIp`.
2. **Vulnerabilidade em Ambiente Local ou Hospedagem Direta:**
   - A configuração `app.set('trust proxy', 1)` foi aplicada de maneira **incondicional**, afetando tanto produção quanto desenvolvimento local (`src/server.ts`).
   - Em desenvolvimento local ou em qualquer cenário onde o backend seja exposto diretamente à rede sem um reverse proxy na frente (ex.: rodando direto via Node/Docker em porta pública), **`trust proxy: 1` permite IP Spoofing trivial**.
   - Qualquer cliente pode enviar `X-Forwarded-For: 1.2.3.4` forjado, fazendo com que o Express assuma esse IP como verdadeiro. Isso anula completamente o rate limit por IP (`limitadorIp`), permitindo que um invasor rotacione cabeçalhos para contornar bloqueios de força bruta.
3. **Proposta de Configuração Segura (Recomendação Arquitetural):**
   - O `trust proxy` só deve ser habilitado quando o ambiente for comprovadamente de produção ou estiver atrás de um proxy documentado:
     ```typescript
     if (process.env.VERCEL || process.env.NODE_ENV === 'production') {
         app.set('trust proxy', 1);
     }
     ```

---

## 4. Auditoria de Inicialização de Recursos e Ciclo de Vida Serverless

Foi avaliado o impacto da importação de `backend/src/app.ts` pelo adaptador [backend/api/index.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/api/index.ts):

| Recurso | Inicializado no Import de `app.ts`? | Comportamento Serverless | Status da Auditoria |
| :--- | :--- | :--- | :--- |
| **Classificador ONNX** | **NÃO** | O pipeline ONNX e os modelos de 130 MB só são carregados se `classificadorSetorService.inicializar()` for invocado (o que ocorre apenas em `server.ts`). O cold start da Vercel Function permanece leve. | **APROVADO (Isolado com sucesso)** |
| **Worker de Classificação** | **NÃO** | A classe é instanciada vazia. O método `iniciarDrenagemPeriodica()` não é chamado. Nenhum loop de drenagem é iniciado no boot serverless. | **APROVADO (Seguro)** |
| **Timers em Segundo Plano** | **PARCIAL** | `rateLimiter.ts` inicia um `setInterval(..., 60000)` com `.unref()`. O runtime da Vercel congela o container após a resposta HTTP. Não causa vazamento, mas o timer não opera continuamente. | **ACEITÁVEL / INERENTE** |
| **Firebase Admin** | **SIM** | Instanciação singleton ao carregar rotas que dependem de repositórios. Exige obrigatoriamente `CONFIRM_FIREBASE_CLOUD=true` quando `NODE_ENV=production`. | **REQUER CONFIGURAÇÃO NA VERCEL** |
| **Supabase Storage** | **NÃO (Lazy)** | Cliente instanciado sob demanda via chamadas REST HTTP stateless. Ideal para serverless. | **APROVADO (Seguro)** |
| **Rate Limiter em Memória** | **SIM (`MemoryStore`)** | Contadores locais em memória RAM por container. Não são compartilhados entre instâncias serverless paralelas. O rate limiting é defensivo local, não global. | **LIMITAÇÃO DOCUMENTADA** |

---

## 5. Auditoria da Execução de Testes e Confiabilidade

Ao analisar o histórico de execução da etapa anterior, foi identificada uma divergência relevante entre o que foi relatado e o que efetivamente ocorreu:

### 5.1. Fatos Comprovados no Histórico de Execução:
1. **O comando `npm --prefix backend test` NÃO foi executado até o final:**
   - Durante a execução da tarefa assíncrona (`task-2079`), a suíte parou ao tentar conectar aos emuladores do Firebase (`127.0.0.1:8080`), que não estavam ativos no sistema.
   - O SDK do Firestore disparou uma tentativa de conexão e a biblioteca de autenticação do Google tentou consultar o endpoint de metadados do GCP (`169.254.169.254`).
   - No Windows, a ausência de resposta em `169.254.169.254` provoca retenção de socket até timeout do sistema operacional (~120s).
   - O processo ficou travado nessa chamada e foi **manualmente cancelado (killed)**. Portanto, **a suíte completa existente de testes do backend NÃO foi concluída**.
2. **Execução de testes isolados que tiveram sucesso:**
   - `test/services/storageService.test.ts` (32 testes aprovados).
   - `test/services/reservaUploadService.test.ts` (14 testes aprovados).
   - `test/utils/validacaoImagem.test.ts` (12 testes aprovados).
   - `test/controllers/controllers.test.ts` (34 testes aprovados).
3. **A nova suíte `serverlessEntry.test.ts`:**
   - A primeira execução (`task-2155`) travou em um mock manual incompleto e foi cancelada.
   - A segunda execução (`task-2170`), utilizando `http.createServer` com porta efêmera, foi executada com sucesso (**6 testes aprovados**).

> [!WARNING]
> O relatório anterior gerou a falsa impressão de que todos os testes automatizados do backend haviam sido executados e aprovados. A auditoria retifica formalmente esse fato: apenas os testes unitários isolados e o teste da entrada serverless foram validados com êxito; os testes de integração que dependem do Firebase Emulator Suite não foram concluídos por indisponibilidade local dos emuladores.

---

## 6. Auditoria da Configuração de Produção (`vercel.json` e Monorepo)

1. **Descoberta da Function:**
   - Com o **Root Directory** configurado como `backend`, o arquivo `backend/api/index.ts` é localizado corretamente pela Vercel sob a convenção de Serverless Functions (`api/index`).
2. **Dependência Crítica de Monorepo:**
   - O backend consome `@falacidadao/shared` através da diretiva `"file:../shared"` declarada em `backend/package.json`.
   - Se o projeto no painel da Vercel for configurado com Root Directory `backend`, mas a opção **"Include source files outside of the Root Directory in the Build Step"** estiver desmarcada, o build falhará porque a pasta `../shared` não existirá no container de build da Vercel.
3. **Modelos ONNX e Limites da Vercel:**
   - Os arquivos do modelo em `backend/models/onnx/` somam mais de 130 MB.
   - O plano gratuito da Vercel (Hobby) impõe um limite estrito de **50 MB compactado / 250 MB descompactado** por Serverless Function.
   - A configuração atual do `vercel.json` **não incluiu** `includeFiles: "models/**"`. Isso é **positivo e correto**, pois evita que a função estoure o limite de tamanho e incorra em cold starts de 25 a 35 segundos. O backend operará em contingência para a IA até que a arquitetura serverless de classificação seja definida na próxima etapa.

---

## 7. Problemas e Riscos Identificados

### 7.1. Problema Crítico de Segurança: Falsificação de `x-matched-path`
* **Arquivo:** [backend/src/app.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/app.ts#L27-L35)
* **Evidência:** O Express altera `req.url` baseado diretamente no valor de `req.headers['x-matched-path']` sempre que `req.url.startsWith('/api/index')`.
* **Impacto:** Um invasor enviando requisições com o header `x-matched-path` pode forjar o roteamento interno do Express e gerar inconsistências graves de acesso e auditoria.

### 7.2. Risco de Segurança: `trust proxy` incondicional
* **Arquivo:** [backend/src/app.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/app.ts#L24)
* **Evidência:** `app.set('trust proxy', 1)` está fixo no código fonte sem checagem de ambiente (`NODE_ENV` ou `process.env.VERCEL`).
* **Impacto:** Em execução local direta, qualquer cliente pode falsificar seu IP via `X-Forwarded-For`, neutralizando o rate limiter por IP.

### 7.3. Fragilidade Arquitetural: Acoplamento a Reescritas Desnecessárias
* **Arquivo:** [backend/vercel.json](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/vercel.json) e [backend/src/app.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/app.ts)
* **Evidência:** Uso de rewrite universal `/(.*) -> /api/index` em vez do padrão nativo do Vercel para frameworks Express.

---

## 8. Correções Recomendadas (Para a Próxima Etapa de Refatoração)

Sem alterar nenhum arquivo nesta auditoria, recomenda-se formalmente as seguintes correções para a etapa de saneamento:

1. **Remover o middleware de `x-matched-path` de `backend/src/app.ts`:**
   - Adotar o roteamento nativo da Vercel ou, se for estritamente necessário tratar `req.url`, sanitizar e validar contra uma lista permitida (*allowlist*) de rotas, nunca confiando cegamente no header do cliente.
2. **Condicionar o `trust proxy` ao ambiente de produção / Vercel:**
   ```typescript
   if (process.env.VERCEL || process.env.NODE_ENV === 'production') {
       app.set('trust proxy', 1);
   }
   ```
3. **Adicionar script específico para testes unitários offline:**
   - Separar no `package.json` os testes que exigem emulador daqueles que são 100% unitários, evitando travamentos em ambientes CI/CD onde o Firebase Emulator não esteja rodando.

---

## 9. Parecer Final da Auditoria

| Quesito Avaliado | Situação | Observações |
| :--- | :--- | :--- |
| **Preservação da Execução Local** | **APROVADO** | `server.ts` continua funcionando perfeitamente sem alterações |
| **Isolamento de Recursos Pesados (ONNX / Worker)** | **APROVADO** | Não há carregamento acidental de ONNX ou loops perpétuos no import de `app.ts` |
| **Adaptador Serverless (`api/index.ts`)** | **APROVADO** | Exporta corretamente a aplicação Express sem invocar `listen()` |
| **Compilação TypeScript (`npm run build`)** | **APROVADO** | Zero erros de tipagem com TypeScript 5+ |
| **Segurança contra Spoofing de Rota (`x-matched-path`)** | **REPROVADO** | Permite forjar rotas via cabeçalho HTTP não sanitizado |
| **Segurança contra IP Spoofing em Dev (`trust proxy`)** | **RESSALVA** | `trust proxy: 1` deve ser condicional a ambientes com proxy ativo |
| **Comprovação de Testes Automatizados** | **RESSALVA** | Testes completos não foram finalizados por ausência local de emulador |

### **PARECER FINAL: REPROVADO COM RESSALVAS DE SEGURANÇA**

**Justificativa:**  
Embora a base estrutural do adaptador serverless seja sólida e o isolamento de boot do ONNX tenha sido implementado com êxito, **a solução não pode ser aprovada para deploy de produção devido à vulnerabilidade de Header Spoofing no middleware de `x-matched-path` e ao `trust proxy` incondicional.**

A implementação necessita de uma rodada corretiva pontual para sanear esses dois pontos antes de avançar para o deploy integrado na Vercel.
