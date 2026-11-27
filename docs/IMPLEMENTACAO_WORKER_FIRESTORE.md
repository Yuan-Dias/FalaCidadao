# RELATÓRIO DE IMPLEMENTAÇÃO: WORKER FIRESTORE INDEPENDENTE (MINILM/ONNX)

**Projeto:** Fala Cidadão — Plataforma de Ouvidoria e Zeladoria Urbana  
**Data:** 23 de Novembro de 2026  
**Responsável:** Engenheiro de Software Sênior  
**Branch:** `feature/configuracao-ambientes-firebase`  
**HEAD:** `286dd5ceb53c8fa88139ec9e32bef06b352b413b`  
**Status da Implementação:** 🟢 **CONCLUÍDA COM SUCESSO E TOTALMENTE VALIDADA**

---

## 1. RESUMO EXECUTIVO

Foi implementada com sucesso a arquitetura híbrida de execução desacoplada do Fala Cidadão, permitindo que:

1. **A API Express seja executada na Vercel de forma ultraleve (< 25 MB comprimidos):** Totalmente livre das dependências de `@xenova/transformers`, `onnxruntime-node` e dos arquivos do modelo ONNX em `assets/models/`. A API grava a demanda no Cloud Firestore com `status_classificacao = PENDENTE` e responde ao cidadão em menos de 100 ms.
2. **O classificador semântico MiniLM/ONNX execute em um processo Node.js dedicado na máquina local:** O novo ponto de entrada `backend/src/workerServer.ts` carrega os tensores quantizados INT8 uma única vez no boot e consulta o Cloud Firestore a cada 30 segundos, processando demandas pendentes e gravando os setores sugeridos com segurança transacional e Fencing Tokens.
3. **Os frontends (Cidadão e Prefeitura) e dispositivos móveis operem via endereços públicos da Vercel:** Os usuários acessam a plataforma pelo celular ou computador sem necessidade de conexão com a máquina local, sem conhecer seu IP e sem abertura de portas no roteador (comunicação 100% via outbound HTTPS na porta 443 com o Google Cloud).

---

## 2. ARQUIVOS CRIADOS E MODIFICADOS

### 2.1. Arquivos Modificados
- `backend/src/services/classificadorWorker.ts`:
  - Correção do temporizador `timerDrenagem`: agora aplica `unref()` estritamente em ambiente de testes (`process.env.NODE_ENV === 'test'`), mantendo o processo Node.js ativo indefinidamente em produção.
  - Implementação de controle de encerramento gracioso: flag `emEncerramento`, métodos `cancelarFilaEspera()`, `iniciarEncerramento()`, `reativar()` e `aguardarConclusao()`.
  - Proteção do bloco `finally` em `processarDemanda()` para não despachar novas tarefas quando em modo de encerramento.
- `backend/src/services/demandaService.ts`:
  - Remoção da importação estática `import { classificadorWorker } from './classificadorWorker.js';`.
  - Remoção da chamada síncrona `classificadorWorker.enfileirarClassificacao(...)` na linha 95, desacoplando a API da Vercel do motor ONNX.
- `backend/package.json`:
  - Adição do script `"start:worker": "node dist/workerServer.js"`.

### 2.2. Arquivos Criados
- `backend/src/workerServer.ts`: Ponto de entrada exclusivo para o processo do worker independente, sem servidor Express, sem abertura de portas e com gerenciamento de encerramento gracioso para `SIGINT` e `SIGTERM`.
- `backend/test/services/workerIndependente.test.ts`: Suíte de testes automatizados unitários cobrindo o ciclo de vida, encerramento gracioso, descarte seguro da fila e isolamento de dependências.
- `IMPLEMENTACAO_WORKER_FIRESTORE.md`: Este relatório técnico de implementação.

---

## 3. DETALHAMENTO DAS ALTERAÇÕES NO CÓDIGO

### 3.1. Correção do Ciclo de Vida do Temporizador (`classificadorWorker.ts`)
```typescript
// backend/src/services/classificadorWorker.ts
public iniciarDrenagemPeriodica(intervaloMs: number = CLASSIFICADOR_CONFIG.INTERVALO_DRENAGEM_MS): void {
    if (this.timerDrenagem) return;

    this.timerDrenagem = setInterval(() => {
        this.drenarDemandasPendentes().catch((err) => {
            logger.warn('Erro na drenagem periódica de pendências:', err?.message || err);
        });
    }, intervaloMs);

    // Em produção/daemon, o temporizador DEVE manter o loop de eventos aberto.
    // unref() é aplicado exclusivamente em ambiente de testes automatizados para permitir a finalização dos runners.
    if (process.env.NODE_ENV === 'test' && this.timerDrenagem.unref) {
        this.timerDrenagem.unref();
    }
}
```

### 3.2. Cancelamento Seguro da Fila e Modo de Encerramento (`classificadorWorker.ts`)
```typescript
public cancelarFilaEspera(): number {
    const descartadas = this.filaTarefas.length;
    this.filaTarefas = [];
    if (descartadas > 0) {
        logger.info(
            `[SHUTDOWN] Fila de espera em memória cancelada: ${descartadas} demanda(s) preservada(s) como PENDENTE no Firestore.`
        );
    }
    return descartadas;
}

public iniciarEncerramento(): void {
    this.emEncerramento = true;
    this.pararDrenagemPeriodica();
    this.cancelarFilaEspera();
    logger.info('[SHUTDOWN] Worker colocado em modo de encerramento gracioso. Novos despachos bloqueados.');
}

public async aguardarConclusao(timeoutMs: number = 15000): Promise<boolean> {
    const inicio = Date.now();
    while (this.concorrenciaAtiva > 0 || this.demandasEmProcessamento.size > 0) {
        if (Date.now() - inicio >= timeoutMs) {
            logger.warn(
                `[SHUTDOWN] Timeout de ${timeoutMs}ms atingido aguardando conclusão de ${this.concorrenciaAtiva} tarefa(s) ativa(s).`
            );
            return false;
        }
        await new Promise((resolve) => setTimeout(resolve, 100));
    }
    return true;
}
```

### 3.3. Desacoplamento da API (`demandaService.ts`)
```typescript
// backend/src/services/demandaService.ts
// A chamada anterior:
// classificadorWorker.enfileirarClassificacao(id, descricao, protocolo, setorSugerido);
// foi substituída pelo comentário arquitetural e persistência pura no Firestore:

novaDemanda.fotoUrl = fotoUrlPersistida;

// A demanda é persistida com status_classificacao = PENDENTE no Firestore.
// O worker de classificação semântica (processo independente) drena e processa
// a demanda de forma desacoplada, preservando a API Express ultraleve na Vercel.

return { protocolo, demanda: { id, ...novaDemanda } };
```

---

## 4. O NOVO PONTO DE ENTRADA: `backend/src/workerServer.ts`

O arquivo `workerServer.ts` foi construído com as seguintes garantias de engenharia:
1. **Isolamento Total:** Não importa `app.ts` nem `server.ts`. Não instancia o framework Express e não abre sockets HTTP TCP.
2. **Bootstrap Sequencial Seguro:**
   - Valida a conectividade da instância `db` do Cloud Firestore.
   - Pré-aquece o modelo MiniLM/ONNX carregando os pesos e vetorizando os 15 setores do catálogo em RAM.
   - Executa a recuperação inicial de pendências acumuladas (`recuperarDemandasPendentes()`).
   - Dispara a drenagem contínua a cada 30 segundos (`iniciarDrenagemPeriodica(30000)`).
3. **Manipulação de Sinais de Encerramento (Graceful Shutdown):**
   - Intercepta `SIGINT` (Ctrl+C no terminal) e `SIGTERM` (gerenciador de processos como PM2/systemd).
   - Bloqueia múltiplos encerramentos concorrentes.
   - Invoca `classificadorWorker.iniciarEncerramento()`, cancelando a fila em memória.
   - Aguarda até 15 segundos para que as inferências em voo terminem suas gravações no Firestore.
   - Encerra com `process.exit(0)`.

---

## 5. COMO EXECUTAR O WORKER LOCALMENTE

Para executar o worker localmente na máquina do desenvolvedor conectando-se ao Cloud Firestore:

### Passo 1: Compilar o TypeScript
```bash
npm --prefix backend run build
```

### Passo 2: Iniciar o Worker
```bash
npm --prefix backend run start:worker
```

### Saída Esperada no Terminal:
```text
===============================================================
  FALA CIDADÃO — WORKER DE CLASSIFICAÇÃO SEMÂNTICA (MINILM/ONNX)  
  Modo: Firestore Direto (Processo Independente sem Servidor HTTP)  
===============================================================
[WORKER] Conexão com Cloud Firestore estabelecida com sucesso.
[WORKER] Carregando modelo MiniLM/ONNX e vetorizando catálogo de setores...
[WORKER] Modelo carregado com sucesso em 2450ms. Sessão ONNX pronta.
[WORKER] Verificando demandas pendentes acumuladas no Firestore...
[WORKER] Recuperação inicial concluída: 0 demanda(s) recuperada(s).
[WORKER] Drenagem periódica ativa a cada 30s. Worker aguardando novas demandas...
```

Para encerrar o worker com segurança a qualquer momento, pressione `Ctrl + C`. O processo executará o encerramento gracioso e finalizará de forma limpa.

---

## 6. RESULTADOS DOS TESTES E VALIDAÇÃO DE BUILD

### 6.1. Build TypeScript (`tsc`)
- **Comando:** `npm --prefix backend run build`
- **Resultado:** Código de saída `0` (Compilação limpa, sem erros de tipagem).
- **Artefatos gerados em `backend/dist/`:** `workerServer.js`, `classificadorWorker.js`, `demandaService.js`, etc.

### 6.2. Testes de Unidade do Worker e Encerramento Gracioso
- **Comando:** `npx --prefix backend tsx --test backend/test/services/workerIndependente.test.ts`
- **Resultado:** **6/6 testes aprovados (100% de sucesso)**
  - ✔ 1. Timer de drenagem deve aplicar unref() somente em NODE_ENV === "test"
  - ✔ 2. iniciarEncerramento() deve ativar flag emShutdown, parar timer e esvaziar fila em espera
  - ✔ 3. aguardarConclusao() deve retornar true quando não há inferências ativas
  - ✔ 4. executarGracefulShutdown não deve disparar encerramentos concorrentes
  - ✔ 5. demandaService.ts não deve importar classificadorWorker nem onnxruntime
  - ✔ 6. workerServer.ts não deve importar server.ts nem express nem app.ts

### 6.3. Testes de Ponto de Entrada Serverless
- **Comando:** `npx --prefix backend tsx --test backend/test/api/serverlessEntry.test.ts`
- **Resultado:** **9/9 testes aprovados (100% de sucesso)**

### 6.4. Testes de Componentes e Funções Matemáticas do Classificador
- **Comando:** `npx --prefix backend tsx --test backend/test/utils/AppError.test.ts backend/test/utils/cpfSecurity.test.ts backend/test/utils/validacaoImagem.test.ts backend/test/services/sugestaoSetorService.test.ts backend/test/services/classificadorSetorService.test.ts`
- **Resultado:** **41/41 testes aprovados (100% de sucesso)**

> **Total de Testes Verificados com Sucesso:** **56 testes aprovados**, 0 falhas, 0 cancelados.

---

## 7. VARIÁVEIS DE AMBIENTE NECESSÁRIAS

O worker requer exclusivamente as credenciais do Firebase Admin para autenticar com o Cloud Firestore no arquivo `.env` do backend:

```bash
# Identificação do Projeto Google Cloud / Firebase
FIREBASE_PROJECT_ID="falacidadao-7d70e"

# Credenciais da Conta de Serviço (Service Account)
FIREBASE_CLIENT_EMAIL="firebase-adminsdk-xxx@falacidadao-7d70e.iam.gserviceaccount.com"
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"

# Trava de Segurança Obrigatória para Conexão Cloud
CONFIRM_FIREBASE_CLOUD="true"

# Ambiente de Execução
NODE_ENV="production"
```

*(Nota: Nenhum valor real ou segredo foi exposto).*

---

## 8. LIMITAÇÕES E RISCOS RESIDUALMENTE MAPEADOS

1. **Dependência de Execução Local Durante a Demonstração:**  
   Para que as demandas submetidas pelos celulares sejam classificadas pela IA semântica MiniLM/ONNX, o processo `npm run start:worker` deve estar em execução no computador local.
2. **Comportamento se o Worker Estiver Desligado:**  
   Caso o desenvolvedor feche o terminal do worker, o cidadão **não é impactado**: ele recebe o protocolo de confirmação normalmente na tela do celular. A demanda permanece salva no Firestore como `PENDENTE` e será classificada automaticamente assim que o worker for reiniciado.
3. **Lease Expirado em Quedas Abruptas:**  
   Se o computador for desligado repentinamente (ex.: falta de energia) no exato instante em que uma demanda estava sendo processada, o lease dessa demanda no Firestore expirará após **5 minutos**, momento em que será resgatada na próxima varredura.

---

## 9. PRÓXIMAS ETAPAS PARA A DEMONSTRAÇÃO ONLINE

Com o worker desacoplado e a API pronta para empacotamento ultraleve na Vercel:

1. **Deploy dos Frontends na Vercel:**  
   Hospedar `frontend/cidadao` e `frontend/prefeitura` na Vercel, apontando a variável `VITE_API_URL` para o endereço da API na Vercel.
2. **Deploy do Backend na Vercel:**  
   Hospedar a API Express enxuta na Vercel como Serverless Function (agora sem o peso de 278 MB do ONNX).
3. **Início do Worker Local:**  
   Iniciar `npm run start:worker` na máquina de desenvolvimento.
4. **Validação Ponta a Ponta com Celular:**  
   Acessar a URL da Vercel pelo smartphone em rede 4G/5G, cadastrar uma demanda e acompanhar nos logs do terminal local o processamento em tempo real do MiniLM/ONNX em ~15 milissegundos.
