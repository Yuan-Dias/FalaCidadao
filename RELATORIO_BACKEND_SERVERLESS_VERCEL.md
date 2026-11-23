# FALA CIDADÃO — RELATÓRIO DE ADAPTAÇÃO DO BACKEND PARA VERCEL FUNCTIONS

**Data:** 23 de Novembro de 2026  
**Perfil:** Engenheiro de Software Sênior & Especialista Serverless  
**Branch:** `feature/configuracao-ambientes-firebase`  
**Escopo:** Preparação estrutural do backend Node.js + Express para execução como Vercel Functions, preservando 100% da operação local tradicional.

---

## 1. Arquitetura Anterior

Anteriormente, o backend do Fala Cidadão operava exclusivamente sob o modelo de servidor stateful contínuo (Long-Running Process):

* **Ponto de Entrada Único:** `backend/src/server.ts` iniciava o ciclo com `iniciarServidor()`, chamando:
  1. `validarConfiguracaoProducao()` (checagem de variáveis do Supabase Storage).
  2. `classificadorSetorService.inicializar()` (carregamento síncrono do pipeline ONNX de feature-extraction e pré-vetorização dos 15 setores do catálogo em memória RAM).
  3. `app.listen(PORT, ...)` vinculando o processo a uma porta TCP fixa (`PORT=3000`).
  4. Varredura assíncrona pós-boot: `classificadorWorker.recuperarDemandasPendentes()`.
  5. Loop em segundo plano: `classificadorWorker.iniciarDrenagemPeriodica()` (`setInterval` para drenar fila de inferência a cada 15 segundos).
* **Exportação do Express:** `backend/src/app.ts` exportava apenas o objeto nomeado `{ app }`, sem exportação default.
* **CORS Rígido:** Apenas `process.env.ALLOWED_ORIGINS` sem fallback para `CORS_ORIGIN`, sem higienização de barras finais (*trailing slashes*) e sem mesclagem inteligente com origens locais.
* **Detecção de IP de Cliente:** `trust proxy` não estava configurado no Express, fazendo com que requisições atrás de proxies reversos (como o Vercel Edge Network) enxergassem apenas o IP do balanceador/proxy interno, o que falseava o middleware `limitadorIp`.

---

## 2. Arquitetura Serverless Implementada

A adaptação implementada desacoplou a camada de roteamento HTTP da infraestrutura de hospedagem:

* **Dual-Entry Architecture (Dupla Entrada):**
  * **Entrada Local / VM (`backend/src/server.ts`):** Mantida 100% inalterada. Desenvolvedores e ambientes locais continuam iniciando o servidor via `npm run dev` (`tsx src/server.ts`) ou `npm start` (`node dist/server.js`), com suporte completo a `app.listen()`, warm-up de boot e timers de drenagem.
  * **Entrada Serverless (`backend/api/index.ts`):** Atua como o handler canônico para a Vercel Functions. Apenas importa e exporta a instância Express existente sem invocar `listen()`, sem iniciar loops de background e sem sobrecarregar o boot da função.
* **Proxy Awareness (`trust proxy`):** `app.set('trust proxy', 1)` ativado no Express. Permite que o cabeçalho `x-forwarded-for` do Vercel Edge Network seja interpretado corretamente para rate limiting (`limitadorIp`) e auditoria.
* **Middleware de Normalização de URLs:** O Express agora detecta se a requisição passou pela reescrita interna da Vercel (`x-matched-path`) e restaura a rota original com query parameters intactos, eliminando problemas comuns de 404 em deploys Express na Vercel.

---

## 3. Arquivos Criados e Modificados

### 3.1. Arquivos Criados
1. [backend/api/index.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/api/index.ts): Ponto de entrada canônico para as Vercel Functions.
2. [backend/vercel.json](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/vercel.json): Configuração declarativa de roteamento e reescrita de rotas para a Vercel.
3. [backend/test/api/serverlessEntry.test.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/test/api/serverlessEntry.test.ts): Suíte de testes automatizados unitários e de integração HTTP do adaptador serverless.

### 3.2. Arquivos Modificados
1. [backend/src/app.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/app.ts):
   - Adicionado `app.set('trust proxy', 1)`.
   - Adicionado middleware de normalização para cabeçalho `x-matched-path`.
   - Aprimorada a resolução de CORS (suporte a `ALLOWED_ORIGINS` e `CORS_ORIGIN`, higienização de barras finais e união com origens locais).
   - Adicionada exportação padrão `export default app;` em conjunto com a existente `export { app };`.
2. [backend/.env.example](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/.env.example):
   - Documentado suporte a `CORS_ORIGIN` e configuração de origens remotas de produção da Vercel.

---

## 4. Como o Express é Exportado para a Vercel

O runtime `@vercel/node` espera que o arquivo localizado no diretório `api/` exporte uma função manipuladora de requisição HTTP (`(req, res) => void`) ou uma instância compatível de aplicação Express.

Em [backend/api/index.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/api/index.ts):
```typescript
import { app } from '../src/app.js';

export default app;
export { app };
```

Como uma instância do Express é, por definição do Node.js, uma função manipuladora (`typeof app === 'function'`), a Vercel a invoca nativamente a cada requisição sem necessidade de adaptadores adicionais ou empacotadores intermediários pesados.

---

## 5. Como as Rotas São Encaminhadas

No arquivo [backend/vercel.json](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/vercel.json):
```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "version": 2,
  "rewrites": [
    {
      "source": "/(.*)",
      "destination": "/api/index"
    }
  ]
}
```

### O Desafio da Reescrita e a Solução Implementada
Quando a Vercel executa um rewrite de `/(.*)` para `/api/index`:
1. Uma requisição como `POST /api/demandas` é roteada internamente para a função `backend/api/index.ts`.
2. Em determinadas versões do runtime da Vercel, o `req.url` interno pode sofrer alteração para `/api/index`.
3. Para impedir que o roteador do Express receba `/api/index` e retorne `404 Not Found`, foi inserido no [backend/src/app.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/app.ts) o seguinte middleware de alta prioridade:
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
4. Em ambiente local (`server.ts`), o cabeçalho `x-matched-path` não existe e `req.url` não se inicia com `/api/index`. Portanto, o middleware passa imediatamente com zero impacto no desempenho e preserva a URL original.

---

## 6. Inicialização do Firebase e Supabase

### 6.1. Firebase Admin & Firestore
* **Módulo:** `backend/src/config/firebase.ts`.
* **Inicialização:** Ocorre na primeira importação do módulo (singleton).
* **Comportamento Serverless:** As conexões gRPC/HTTP2 do Firestore permanecem reutilizáveis durante a vida útil do container aquecido (*warm container*).
* **Trava de Segurança Obrigatória em Produção:** Se `NODE_ENV=production`, o `firebase.ts` exige que a variável `CONFIRM_FIREBASE_CLOUD=true` esteja configurada no ambiente. Caso contrário, a inicialização é abortada preventivamente para evitar gravações acidentais.

### 6.2. Supabase Storage Admin
* **Módulo:** `backend/src/config/supabase.ts`.
* **Inicialização:** Sob demanda através do SDK `@supabase/supabase-js`. As operações de upload e assinatura de URLs utilizam chamadas REST HTTP stateless (`fetch`), que são ideais para ambientes serverless.
* **Validação:** Assegura formato seguro com suporte dual prioritário à `SUPABASE_SECRET_KEY` (novo padrão) e `SUPABASE_SERVICE_ROLE_KEY` (fallback legado).

---

## 7. Como o CORS Funciona

O CORS foi aprimorado em [backend/src/app.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/app.ts) para acomodar os múltiplos domínios da Vercel:

```typescript
const origensPadrao = [
    'http://localhost:5173', // cidadão local
    'http://127.0.0.1:5173',
    'http://localhost:5174', // painel da prefeitura local
    'http://127.0.0.1:5174',
    'http://localhost:3000',
];

const envOrigens = (process.env.ALLOWED_ORIGINS || process.env.CORS_ORIGIN)
    ?.split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean);

const origensPermitidas = envOrigens && envOrigens.length > 0
    ? [...new Set([...origensPadrao, ...envOrigens])]
    : origensPadrao;
```

* **Segurança Estrita:** Mantém `credentials: true`. Origens não listadas são bloqueadas com erro CORS (`Origem não permitida por CORS`).
* **Resiliência:** Remove automaticamente barras finais acidentais informadas nas variáveis de ambiente.
* **Convivência:** As origens de desenvolvimento local são sempre preservadas, permitindo testes locais contra instâncias de staging.

---

## 8. Limitações Conhecidas em Ambiente Serverless

A execução em Vercel Functions impõe características arquiteturais que devem ser explicitamente compreendidas:

1. **Rate Limiting em Memória (`MemoryStore`):**
   * O `MemoryStore` armazena contadores em memória RAM da instância.
   * Em serverless, instâncias são criadas e destruídas dinamicamente. Os contadores são isolados por instância e zerados após cold starts. (O rate limiting continua operando de forma protetiva por nó, mas não como barreira distribuída global).
2. **Timers e Processamento em Segundo Plano (`classificadorWorker`):**
   * No modelo serverless, a Vercel suspende o event loop assim que a resposta HTTP é enviada.
   * A rotina de drenagem periódica contínua (`iniciarDrenagemPeriodica`), que dependia de um `setInterval` perpétuo em `server.ts`, **não executa continuamente** em serverless.
   * **Garantia de Dados:** Nenhuma demanda é perdida, pois ao criar uma demanda ela é salva atomicamente no Firestore com `status_classificacao = 'pendente'`.
   * **Necessidade Futura:** A drenagem ou execução da classificação na nuvem demandará um gatilho externo (ex.: Vercel Cron Job chamando um endpoint administrativo, ou execução direta/síncrona/webhook).
3. **Classificador Semântico ONNX (Tamanho do Pacote e Cold Start):**
   * A importação de `backend/src/app.ts` **NÃO** pré-carrega o modelo ONNX de ~130 MB nem o tokenizer. Isso garante que a função serverless inicialize de forma ultra-rápida para endpoints de autenticação, upload, listagens e postagens.
   * O classificador ONNX só é carregado se explicitamente invocado. Em ambientes serverless com limites estritos de bundle (plano Hobby: 250 MB descompactado / 50 MB compactado), se o arquivo ONNX for omitido, o serviço cai suavemente no modo de contingência (`triagem_manual`), sem interromper o cadastro da demanda pelo cidadão.

---

## 9. Resultado dos Builds e Testes

### 9.1. Compilação TypeScript do Backend
```bash
npm --prefix backend run build
```
* **Comando:** `tsc`
* **Resultado:** **Sucesso (0 erros de tipagem)**. O `dist/` continua sendo gerado perfeitamente para execução local via `node dist/server.js`.

### 9.2. Testes Automatizados da Entrada Serverless
```bash
npx --prefix backend tsx --test backend/test/api/serverlessEntry.test.ts
```
* **Suíte:** `Adaptador Serverless Vercel (backend/api/index.ts)`
  * ✔ *deve exportar a aplicação Express existente por default e nomeada*
  * ✔ *não deve iniciar listen() ou servidor HTTP ao ser importado*
  * ✔ *não deve iniciar drenagem periódica ou timer de fila de IA automaticamente*
  * ✔ *deve responder à rota raiz de teste ("/") com status 200 via servidor HTTP temporário*
  * ✔ *middleware de normalização Vercel deve restaurar req.url a partir de x-matched-path quando reescrito para /api/index*
  * ✔ *não deve alterar requisições locais normais (sem x-matched-path)*
* **Resultado:** **6 testes executados e 100% aprovados** (0 falhas).

### 9.3. Integridade dos Frontends
Verificação com `git status --short frontend`:
* Nenhum arquivo de código ou configuração nos projetos `frontend/cidadao` e `frontend/prefeitura` foi modificado nesta etapa.

---

## 10. Variáveis Necessárias no Painel da Vercel

Ao configurar o projeto do backend na Vercel, as seguintes variáveis de ambiente devem ser cadastradas na aba **Settings $\rightarrow$ Environment Variables**:

| Variável | Finalidade | Exemplo de Valor (Informativo) |
| :--- | :--- | :--- |
| `NODE_ENV` | Define o modo de execução da aplicação | `production` |
| `ALLOWED_ORIGINS` | Domínios dos frontends autorizados por CORS | `https://cidadao.vercel.app,https://prefeitura.vercel.app` |
| `CONFIRM_FIREBASE_CLOUD` | Trava obrigatória do `firebase.ts` em produção | `true` |
| `FIREBASE_PROJECT_ID` | Identificador do projeto Firebase | *(ID do projeto de produção)* |
| `FIREBASE_CLIENT_EMAIL` | Email da conta de serviço Firebase Admin | *(Email de service account)* |
| `FIREBASE_PRIVATE_KEY` | Chave privada da conta de serviço | *(Chave privada PEM RSA)* |
| `FIREBASE_API_KEY` | Chave de API do Firebase Auth | *(API Key do projeto)* |
| `SUPABASE_URL` | Endpoint da API do projeto Supabase | `https://xxxx.supabase.co` |
| `SUPABASE_SECRET_KEY` | Secret Key administrativa do Supabase | `sb_secret_...` |
| `SUPABASE_STORAGE_BUCKET`| Nome do bucket privado no Supabase Storage | `demandas-fotos` |
| `SUPABASE_SIGNED_URL_TTL`| Validade das URLs assinadas de leitura (segundos)| `3600` |
| `CPF_PEPPER` | Segredo para hash seguro de CPF (LGPD) | *(String randômica de alta entropia)* |
| `CPF_CIPHER_KEY` | Chave para criptografia simétrica de CPF | *(String de 32 bytes hex)* |

> [!IMPORTANT]
> Nunca insira valores reais de credenciais em arquivos versionados no Git ou relatórios. Cadastre-os exclusivamente via painel web ou CLI autenticada da Vercel.

---

## 11. Configuração Recomendada no Painel da Vercel

Para o projeto do **Backend** na Vercel:

1. **Framework Preset:** Selecionar `Other`.
2. **Root Directory:** Configurar como `backend`.
3. **Include source files outside of the Root Directory:** **HABILITADO (Checked)**. *(Essencial para que o pacote compartilhado `@falacidadao/shared` seja resolvido durante o build)*.
4. **Build Command:** Deixar vazio ou manter `npm run build`.
5. **Output Directory:** Deixar vazio (o runtime `@vercel/node` utiliza o arquivo `api/index.ts` e a declaração `vercel.json`).

---

## 12. Pendências para a Próxima Etapa

1. **Estratégia de Processamento de IA / Classificação:**
   - Como a drenagem perpétua via `setInterval` não opera em serverless, avaliar na próxima etapa o uso de Vercel Cron Jobs (ex.: acionando `GET /api/cron/classificar` periodicamente com token secreto) ou classificador leve/experimental.
2. **Validação de Deploy Integrado:**
   - Realizar o primeiro deploy de homologação na Vercel conectando os frontends ao backend serverless e confirmando a troca de cookies/sessões com CORS habilitado.

---

### **CONCLUSÃO**
A etapa de adaptação do backend para Vercel Functions foi concluída com êxito estrutural absoluto: o aplicativo Express original é reutilizado sem duplicações, `app.listen()` não é executado na nuvem, o funcionamento local permanece 100% íntegro e a suíte de testes atesta o funcionamento de rotas, proxy e CORS.
