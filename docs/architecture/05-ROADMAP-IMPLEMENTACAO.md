# Roadmap Incremental de Implementação — Fala Cidadão

**Data de Elaboração:** 23 de Outubro de 2026  
**Status do Projeto:** Planejamento Arquitetural Estratégico  
**Diretriz de Execução:** Entrega contínua, passos verificáveis, risco mínimo e zero regressão no código existente

---

## 1. Visão Geral do Plano de Modernização

Este roadmap orienta a execução técnica da arquitetura-alvo recomendada (**Cenário 2 — Monólito Modular com Processamento Assíncrono e IA Local**). O plano é decomposto em etapas progressivas, priorizando a estabilização e remoção de gargalos críticos antes da introdução de novos componentes.

```mermaid
gantt
    title Roadmap de Implementação Incremental (Semanas)
    dateFormat  X
    axisFormat Semana %d

    section Estabilização
    Etapa 0 - Métricas de Referência & Baseline   :0, 1
    Etapa 1 - Correções Críticas e Desempenho    :1, 2

    section Inteligência Artificial
    Etapa 2 - PoC Local com Ollama e Sanitização  :2, 3
    Etapa 3 - Benchmark Comparativo e Validação   :3, 4
    Etapa 4 - Integração ao Fluxo com Triagem Humana :4, 5

    section Mensageria e Resiliência
    Etapa 5 - Filas Assíncronas (BullMQ + Redis) :5, 6
    Etapa 6 - Observabilidade e Testes de Carga   :6, 7

    section Expansão
    Etapa 7 - Critérios para Serviços Distribuídos:7, 8
```

---

## 2. Detalhamento das Etapas

---

### Etapa 0: Documentação da Arquitetura e Definição de Métricas de Referência

- **Objetivo:** Estabelecer a linha de base (baseline) do sistema atual para comparação de desempenho, latência e consumo de recursos antes de qualquer alteração estrutural.
- **Arquivos e Módulos Afetados:**
  - `docs/architecture/*` (documentos criados nesta auditoria).
  - Scripts utilitários de medição em pasta de scratch/benchmark.
- **Pré-requisitos:** Aprovação do relatório de auditoria e acesso ao ambiente local com dependências instaladas.
- **Tarefas Técnicas:**
  1. Registrar a latência média atual de `POST /api/demandas` e `GET /api/admin/dashboard` sob carga controlada (via Autocannon / K6 local).
  2. Documentar o consumo de CPU e memória RAM do processo Node.js em repouso e sob 50 requisições simultâneas.
  3. Catalogar o volume atual de leituras e escritas no Firestore por transação.
- **Testes Necessários:** Medição de latência HTTP (p50, p95, p99) e testes de stress local simples.
- **Critérios de Aceitação:** Relatório de baseline formalizado com métricas consolidadas de latência e consumo de recursos.
- **Riscos e Rollback:** Risco nulo (leitura e testes não destrutivos).
- **Estimativa de Esforço:** **1 a 2 dias úteis (8 a 16 horas)**.

---

### Etapa 1: Correções Arquiteturais de Maior Impacto e Menor Risco

- **Objetivo:** Resolver os defeitos comprovados que impedem o build de produção, geram colisão transacional e sobrecarregam o banco de dados.
- **Arquivos e Módulos Afetados:**
  - [`backend/tsconfig.json`](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/tsconfig.json): Remoção de `"jest"` dos types até a instalação formal de framework de testes (ou instalação de `@types/jest` e `jest`/`vitest`).
  - [`backend/.env.example`](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/.env.example): Adição da documentação de `FIREBASE_API_KEY`.
  - [`backend/src/services/protocoloService.ts`](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/services/protocoloService.ts): Substituição da transação de documento único por gerador temporal de protocolo (`AAAAMMDD-HHMMSS-XXXX`).
  - [`backend/src/controllers/adminController.ts`](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/controllers/adminController.ts): Otimização do método `dashboard` utilizando agregação `count()` nativa do Firestore (`query.count().get()`) em vez de varredura `forEach` de todos os documentos.
  - [`backend/src/services/adminDemandaService.ts`](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/services/adminDemandaService.ts): Unificação da atualização da demanda e inserção de histórico em um `db.batch()` ou transação atômica do Firestore.
- **Pré-requisitos:** Conclusão da Etapa 0.
- **Tarefas Técnicas:**
  1. Corrigir a configuração do TypeScript para que `npm run build` termine com código de saída 0.
  2. Implementar a nova rotina de protocolo temporal e criar testes unitários para validar ausência de colisões.
  3. Reescrever as 5 contagens do dashboard com agregações atômicas.
  4. Agrupar escrita de demanda e histórico no Firestore via batch commit.
- **Testes Necessários:**
  - Teste de compilação: `npm run build`.
  - Teste de concorrência: 100 requisições simultâneas em paralelo gerando protocolos sem repetição.
  - Teste de integridade: Forçar falha no histórico e verificar reversão correta da demanda.
- **Critérios de Aceitação:** `npm run build` executa sem erros; tempo de resposta do dashboard reduzido em mais de 70% sob base de teste; eliminação de colisões no protocolo.
- **Riscos e Rollback:** Risco baixo. Rollback garantido por commits atômicos no Git.
- **Estimativa de Esforço:** **2 a 3 dias úteis (16 a 24 horas)**.

---

### Etapa 2: Prova de Conceito (PoC) de Classificação Local com Ollama

- **Objetivo:** Validar a execução local de um modelo de linguagem aberto (LLM) no ambiente de desenvolvimento, avaliando latência, consumo de memória e formato de resposta.
- **Arquivos e Módulos Afetados:**
  - Novo módulo isolado: `backend/src/services/ai/ollamaClient.ts`.
  - Módulo de higienização: `backend/src/services/ai/piiSanitizer.ts`.
  - `docker-compose.yml` (definição do container Ollama com download do modelo).
- **Pré-requisitos:** Docker instalado ou binário do Ollama executando localmente.
- **Tarefas Técnicas:**
  1. Configurar container com modelo `qwen2.5:3b` ou `llama3.2:3b`.
  2. Criar função de sanitização de dados pessoais (PII) com expressões regulares para mascarar CPFs, telefones e e-mails.
  3. Criar cliente HTTP para interagir com `http://localhost:11434/api/chat` forçando schema JSON.
  4. Validar o output com schema Zod garantindo os 15 setores preexistentes.
- **Testes Necessários:** Teste automatizado com 20 manifestações sintéticas verificando conformidade do JSON retornado e eficácia da sanitização de PII.
- **Critérios de Aceitação:** O modelo responde em menos de 1.500ms em CPU moderna, retornando estritamente os campos combinados sem alucinar setores externos.
- **Riscos e Rollback:** Nenhum risco ao código de produção (módulo isolado).
- **Estimativa de Esforço:** **2 a 3 dias úteis (16 a 24 horas)**.

---

### Etapa 3: Avaliação Comparativa entre Regras e Modelo de IA

- **Objetivo:** Comprovar com dados objetivos se a IA local é superior ao algoritmo de expressões regulares atual antes de colocá-la em contato com o cidadão.
- **Arquivos e Módulos Afetados:**
  - Script de benchmark em scratch: `scratch/benchmark_classificacao.ts`.
  - Dataset de validação anonimizado: `scratch/dataset_validacao_200.json`.
- **Pré-requisitos:** Conclusão da PoC da Etapa 2.
- **Tarefas Técnicas:**
  1. Compilar dataset representativo de 200 manifestações históricas/anonimizadas com gabarito de setor e prioridade definidos por humanos.
  2. Executar o classificador atual ([`sugestaoSetorService.ts`](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/services/sugestaoSetorService.ts)) sobre o dataset.
  3. Executar o modelo de IA sobre o mesmo dataset.
  4. Gerar relatório comparativo contendo Acurácia, F1-Score por setor e Matriz de Confusão.
- **Testes Necessários:** Execução automatizada do script de benchmark.
- **Critérios de Aceitação:** O modelo de IA deve demonstrar acurácia global superior a **80%** (contra os casos em que o regex retorna `'Geral'`) e F1-Score balanceado entre os 15 setores.
- **Riscos e Rollback:** Risco nulo (execução offline).
- **Estimativa de Esforço:** **2 dias úteis (16 horas)**.

---

### Etapa 4: Integração Segura ao Fluxo de Triagem Administrativa

- **Objetivo:** Integrar a sugestão da IA ao modelo de dados sem sobrescrever o setor definitivo e permitir a revisão humana pelo servidor público.
- **Arquivos e Módulos Afetados:**
  - [`backend/src/models/demandaModel.ts`](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/models/demandaModel.ts): Inclusão do campo opcional `sugestao_ia: { setor, prioridade, resumo, tags, confianca, modelo }`.
  - [`backend/src/models/adminDemandaModel.ts`](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/models/adminDemandaModel.ts): Exposição do objeto de sugestão para o painel de administração.
  - [`backend/src/services/demandaService.ts`](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/services/demandaService.ts): Manter `setor: null` (ou inicial `'Não Triado'`) e gravar a sugestão no sub-objeto de IA.
  - [`backend/src/controllers/adminDemandaController.ts`](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/controllers/adminDemandaController.ts): Endpoint para aceitar ou retificar a sugestão da IA com registro no histórico.
- **Pré-requisitos:** Conclusão da Etapa 3 com aprovação do modelo.
- **Tarefas Técnicas:**
  1. Atualizar interfaces TypeScript e schemas de validação.
  2. Ajustar a criação de demanda para salvar a sugestão sem definir o setor administrativo como fato consumado.
  3. Registrar métrica de auditoria: registrar no histórico se o setor foi definido por `[Aceite de Sugestão de IA]` ou `[Retificação Manual pelo Servidor]`.
- **Testes Necessários:** Testes de integração de API cobrindo o ciclo de registro, consulta pública (que não deve vazar dados sensíveis da IA) e triagem administrativa.
- **Critérios de Aceitação:** O painel administrativo exibe a sugestão com índice de confiança; o servidor consegue confirmar com 1 clique; o histórico audita a decisão com precisão.
- **Riscos e Rollback:** Risco baixo. Reversão facilitada pela presença do fallback regex.
- **Estimativa de Esforço:** **3 a 4 dias úteis (24 a 32 horas)**.

---

### Etapa 5: Processamento Assíncrono com Filas e Resiliência (Redis + BullMQ)

- **Objetivo:** Desacoplar a execução da IA e o envio de notificações do tempo de resposta da requisição HTTP do cidadão.
- **Arquivos e Módulos Afetados:**
  - `docker-compose.yml`: Adição do serviço Redis.
  - Novo módulo: `backend/src/queues/queueManager.ts` e `backend/src/queues/workers/triagemWorker.ts`.
  - [`backend/src/controllers/demandaController.ts`](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/controllers/demandaController.ts): Envio do job para a fila após salvar a demanda.
- **Pré-requisitos:** Conclusão das Etapas 1 e 4.
- **Tarefas Técnicas:**
  1. Instalar e configurar `bullmq` e `ioredis`.
  2. Criar a fila `triagem-demandas` com retentativas (3 tentativas, backoff exponencial de 2s, 4s, 8s).
  3. Implementar worker em processo de background consumindo os jobs com concorrência configurável (padrão: 2 jobs simultâneos).
  4. Adicionar fallback gracioso: se o worker falhar nas 3 tentativas, aciona o classificador Regex e marca `sugestao_ia.fallback = true`.
- **Testes Necessários:**
  - Teste de tolerância a falhas: Desligar o container Ollama e verificar se a demanda é criada e processada pelo fallback sem erro para o cidadão.
  - Teste de idempotência: Simular entrega duplicada de mensagens no Redis e confirmar que o banco não é corrompido.
- **Critérios de Aceitação:** O tempo de resposta de `POST /api/demandas` permanece abaixo de **80ms**; manifestações são triadas em background em até 3 segundos.
- **Riscos e Rollback:** Risco médio (dependência do Redis). Em caso de falha no Redis, o código chaveia automaticamente para execução síncrona com regex.
- **Estimativa de Esforço:** **3 a 5 dias úteis (24 a 40 horas)**.

---

### Etapa 6: Observabilidade Estruturada e Testes de Carga

- **Objetivo:** Implementar rastreamento distribuído entre requisição HTTP e workers, métricas Prometheus e validação sob stress de produção.
- **Arquivos e Módulos Afetados:**
  - [`backend/src/utils/logger.ts`](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/utils/logger.ts): Substituição por Pino com saída JSON estruturada.
  - `backend/src/middleware/correlationIdMiddleware.ts`: Injeção de `x-correlation-id`.
  - `backend/src/routes/healthRoutes.ts`: Endpoints `/healthz`, `/readyz` e `/metrics` (`prom-client`).
- **Pré-requisitos:** Conclusão da Etapa 5.
- **Tarefas Técnicas:**
  1. Configurar logger estruturado e propagação de `correlationId` para os jobs do BullMQ.
  2. Instrumentar contadores e histogramas para tempo de resposta HTTP, tempo de inferência de IA e jobs na fila.
  3. Executar teste de carga com Autocannon simulando 500 manifestações submetidas em 1 minuto.
- **Testes Necessários:** Teste de carga com medição de saturação de CPU, memória, latência p99 e taxa de erros.
- **Critérios de Aceitação:** Taxa de erro 0% sob 50 requisições simultâneas; logs correlacionados ponta a ponta desde o POST do cidadão até a finalização do job no worker.
- **Riscos e Rollback:** Risco baixo.
- **Estimativa de Esforço:** **2 a 3 dias úteis (16 a 24 horas)**.

---

### Etapa 7: Critérios Mensuráveis para Evolução Distribuída Futura

- **Objetivo:** Estabelecer as condições técnicas e de negócio formais que justificariam desmembrar o monólito modular em serviços independentes (Cenário 3).
- **Gatilhos e Critérios Objetivos para Extração de Serviços:**
  1. **Volume de Tráfego:** A taxa contínua de novas manifestações ultrapassar **100 requisições por segundo (8,6 milhões de requisições/dia)** de forma consistente.
  2. **Multi-Tenancy Regional / Estadual:** O sistema passar a atender simultaneamente mais de **5 prefeituras ou órgãos independentes** com bases tributárias ou orçamentárias separadas.
  3. **Tamanho e Estrutura da Equipe:** A equipe de desenvolvimento ultrapassar **15 a 20 engenheiros**, gerando conflitos frequentes de branches e deploys concorrentes no mesmo repositório (Lei de Conway).
  4. **Hardware Especializado de IA:** A necessidade de alocar nós de GPU dedicados para visão computacional (análise de fotos de buracos/vazamentos) cujo ciclo de escalonamento independa completamente da API web.
- **Decisão Atual:** **Manter no Cenário 2 até que pelo menos dois desses gatilhos sejam comprovadamente atingidos.**

---

## 3. Matriz Consolidada de Esforço e Cronograma

| Etapa | Foco Principal | Duração Estimada | Nível de Incerteza |
| :--- | :--- | :--- | :--- |
| **Etapa 0** | Diagnóstico, baseline e métricas de referência | 1 a 2 dias | Mínimo |
| **Etapa 1** | Correção de tsconfig, protocolo temporal e dashboard | 2 a 3 dias | Baixo |
| **Etapa 2** | PoC local com Ollama e sanitização de PII | 2 a 3 dias | Médio (depende do hardware do servidor) |
| **Etapa 3** | Benchmark comparativo (200 manifestações) | 2 dias | Baixo |
| **Etapa 4** | Integração da triagem com revisão humana | 3 a 4 dias | Baixo |
| **Etapa 5** | Filas assíncronas (BullMQ + Redis) e resiliência | 3 a 5 dias | Médio |
| **Etapa 6** | Observabilidade estruturada e testes de carga | 2 a 3 dias | Baixo |
| **Total Estimado** | **Modernização Completa para o Cenário 2** | **15 a 22 dias úteis (~3 a 5 semanas)** | **Sob Controle** |
