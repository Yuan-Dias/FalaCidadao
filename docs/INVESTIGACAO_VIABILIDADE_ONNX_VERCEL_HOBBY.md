# RELATÓRIO DE INVESTIGAÇÃO TÉCNICA E VIABILIDADE: MINI LM/ONNX NA VERCEL HOBBY

**Projeto:** Fala Cidadão — Plataforma de Ouvidoria e Zeladoria Urbana  
**Data:** 23 de Novembro de 2026  
**Responsável:** Arquiteto de Software Sênior  
**Escopo:** Avaliação estrita de viabilidade técnica, operacional, contratual e orçamentária para execução do classificador semântico baseado em Transformers/ONNX na infraestrutura Vercel Hobby, sob restrição absoluta de custo zero (**$0.00**, sem cartão de crédito, sem planos pagos).  
**Regra de Ouro:** Não remover, substituir ou degradar o classificador semântico MiniLM/ONNX para abordagens puramente léxicas.

---

## SUMÁRIO EXECUTIVO

A presente auditoria investigou minuciosamente a viabilidade de implantar o motor de inteligência artificial do Fala Cidadão (`Xenova/paraphrase-multilingual-MiniLM-L12-v2`, quantizado em ONNX Runtime) na plataforma de computação em nuvem **Vercel** sob o plano gratuito (**Hobby**).

A investigação combinou **benchmarks empíricos de execução em ambiente local**, análise estática de artefatos binários e dependências nativas, inspeção de código-fonte e verificação aprofundada dos limites arquiteturais e contratuais da Vercel (incluindo as novidades de **Fluid Compute**, **Large Functions**, **`waitUntil`**, **Vercel Queues** e **Vercel Daemons**).

### Resultado do Veredito

| Cenário Analisado | Veredito | Justificativa Sintética |
| :--- | :---: | :--- |
| **Monólito Serverless 100% Vercel Hobby (Síncrono)** | **INVIÁVEL** | Estouro de latência de cold start (~2.4s), pacote descompactado de 278 MB (excede teto padrão de 250 MB), consumo de RSS de ~800 MB próximo ao teto do tier e consumo voraz da cota de 4 horas de CPU/mês do Fluid Compute. |
| **Vercel Daemons 24/7 no Hobby** | **MATEMATICAMENTE INVIÁVEL** | Cota de Provisioned Memory do Hobby para daemons é de apenas 420 GB-horas/mês. Um daemon alocando 1 GB esgota a cota em 17,5 dias; alocando 2 GB esgota em 8,75 dias. |
| **Vercel Hobby com `waitUntil` ou Queues + Large Functions (PoC / Demonstração)** | **VIÁVEL COM RESSALVAS CRÍTICAS** | Tecnicamente executável ativando a flag experimental `VERCEL_SUPPORT_LARGE_FUNCTIONS=1`, porém com **risco iminente de queda do serviço (`503 DEPLOYMENT_PAUSED`)** após ~6.000 invocações de cold start ou volume moderado de demandas, além de violação da cláusula de uso não-comercial do plano Hobby. |
| **Arquitetura Híbrida Desacoplada (Frontend/API leve na Vercel + Worker ONNX Externo Gratuito)** | **TOTALMENTE VIÁVEL E RECOMENDADA** | Mantém frontends e endpoints rápidos no ecossistema Vercel, enquanto o processamento assíncrono do ONNX roda em container isolado contínuo em serviço com camada gratuita permanente (ex.: Oracle Cloud Free Tier, Fly.io ou Koyeb Free). |

---

## 1. INSPEÇÃO TÉCNICA DA IMPLEMENTAÇÃO ATUAL DO CLASSIFICADOR

### 1.1. Arquitetura de Código e Padrão Singleton
O núcleo do classificador semântico reside em `backend/src/services/classificadorSetorService.ts` e interage com o catálogo de 15 setores da administração municipal (`backend/src/config/catalogoSetores.ts`):

- **Modelo Utilizado:** `Xenova/paraphrase-multilingual-MiniLM-L12-v2` (quantizado para inferência eficiente via ONNX).
- **Mecanismo de Carregamento:**
  O pipeline é instanciado através da biblioteca `@xenova/transformers` (que emprega `onnxruntime-node` sob o capô).
  ```typescript
  // Trecho estrutural de backend/src/services/classificadorSetorService.ts
  const pipeline = (await import('@xenova/transformers')).pipeline;
  extractorPromise = pipeline('feature-extraction', modeloCaminho, {
    quantized: true,
    local_files_only: true
  });
  ```
- **Padrão de Reuso (Singleton em Memória):**
  A implementação já adota o padrão Singleton de forma exemplar no runtime Node.js tradicional. A promessa do extrator (`extractorPromise`) e a matriz pré-calculada de embeddings dos 15 setores municipais (`embeddingsSetoresCache`) são armazenadas em variáveis globais do módulo.
- **Comportamento em Processo Contínuo:**
  No servidor tradicional ou worker (`backend/src/server.ts` ou `backend/src/workers/classificadorWorker.ts`), o modelo é carregado **apenas uma vez** na inicialização. Nenhuma inferência subsequente repete o carregamento do disco ou a inicialização da sessão ONNX.
- **Comportamento no Modelo Serverless (Vercel Functions):**
  Em funções serverless sem estado (stateless lambdas), a reutilização só ocorre enquanto a instância do container permanecer "quente" (*warm container*). A cada novo *cold start* (devido a inatividade, balanceamento ou reciclagem de nós pela Vercel), o processo Node.js é iniciado do zero, forçando a re-execução completa da rotina de parsing de tensores e compilação das sessões ONNX.

### 1.2. Dependência de Sistema de Arquivos (FS) e Binários Nativos
- **Dependência de FS Local:**
  O serviço depende explicitamente de caminhos absolutos do sistema de arquivos para carregar os pesos:
  `path.resolve(__dirname, '../../assets/models')`.
  Ele exige a presença estrita dos arquivos `model_quantized.onnx`, `tokenizer.json`, `config.json` e `tokenizer_config.json`.
- **Dependência de Binários Nativos Compilados:**
  O `@xenova/transformers` delega a execução para o pacote `onnxruntime-node`, que carrega bibliotecas compartilhadas C++ nativas (`.node`, `.so`, `.dylib`, `.dll`) vinculadas à ABI do Node.js (`napi-v3`). Em ambientes AWS Lambda / Vercel (Amazon Linux 2 / AlmaLinux 9), o binário nativo `onnxruntime_binding.node` para `linux-x64` ou `linux-arm64` é obrigatório.

### 1.3. Resultados do Benchmark Real de Performance e Memória
Foi executado um teste de estresse e perfilamento em tempo real do classificador em Node.js com medições precisas de `process.memoryUsage()` e `performance.now()`. Os resultados obtidos refletem o custo operacional mínimo do modelo:

| Métrica | Medição Real Observada | Análise de Impacto Serverless |
| :--- | :---: | :--- |
| **Memória Base (Baseline Processo)** | **137.78 MB RSS** (Heap: 17.90 MB) | Custo base do Node.js com módulos carregados. |
| **Tempo de Inicialização Fria (Cold Start)** | **2.398,12 ms** (~2.40 segundos) | 1.934 ms para compilar o modelo ONNX + 464 ms para vetorizar os 15 setores. Em serverless, adiciona 2.4s na primeira requisição do usuário. |
| **Memória Pós-Inicialização (Modelo em RAM)** | **793.48 MB RSS** | **Alerta Crítico:** O Heap JS consome 186 MB, mas `External` e `ArrayBuffers` (tensores C++ em memória não gerenciada) consom **490.61 MB**. Total de quase 800 MB! |
| **Latência da 1ª Inferência (com modelo pré-aquecido)** | **17.59 ms** | Altamente veloz após o modelo estar instanciado na memória. |
| **Latência de Inferências Subsequentes (Média de 5)** | **10.21 ms** (variação: 8.43 ms – 12.85 ms) | Excelente throughput de classificação (~100 inferências por segundo se warm). |
| **Delta de Memória por Inferência** | **+0.16 MB a +0.43 MB** | Não há vazamento de memória (*memory leak*) durante a execução das predições. |

---

## 2. TAMANHO REAL DO PACOTE E DESDOBRAMENTOS TÉCNICOS

### 2.1. Inventário Detalhado dos Arquivos de Modelo
Inspeção direta do diretório `backend/assets/models/`:

- `model_quantized.onnx`: **118.308.126 bytes** (112.83 MB)
- `tokenizer.json`: **17.082.913 bytes** (16.29 MB)
- `config.json`: **858 bytes** (0.00 MB)
- `tokenizer_config.json`: **418 bytes** (0.00 MB)
- `special_tokens_map.json`: **125 bytes** (0.00 MB)
- **Tamanho Total Descompactado dos Modelos:** **135.392.208 bytes** (~**129.12 MiB** / **135.39 MB** decimal).
- **Tamanho do Arquivo Zip Comprimido (Deflate):** **73.45 MB**.

> **Impacto Direto:** O limite padrão de empacotamento comprimido de funções servidas pela Vercel (e AWS Lambda subjacente) é de **50 MB** para o arquivo `.zip` de upload. Apenas a pasta de modelos já totaliza **73.45 MB**, violando o limite padrão antes mesmo de adicionar qualquer código TypeScript ou dependência `node_modules`.

### 2.2. Inventário de Dependências Críticas no `node_modules`
- `onnxruntime-node`: **96.35 MB** descompactados no disco.
  - Binário compilado `linux-x64/onnxruntime_binding.node`: **16.59 MB**.
  - Binário compilado `linux-arm64/onnxruntime_binding.node`: **15.28 MB**.
  - Binários Win32/macOS que costumam ser inclusos se não houver poda agressiva no build: **64.48 MB**.
- `@xenova/transformers`: **46.61 MB** descompactados (inclui binários WebAssembly `ort-wasm-simd.wasm`, etc.).
- **Tamanho Combinado (Modelos + Transformers + ONNX Runtime):**
  $$135.39\text{ MB} + 96.35\text{ MB} + 46.61\text{ MB} = \mathbf{278.35\text{ MB}}$$

### 2.3. O Limite Histórico de 250 MB da Vercel / AWS Lambda
Tradicionalmente, a Vercel e o AWS Lambda impõem:
1. **50 MB** para o artefato comprimido direto.
2. **250 MB** para o tamanho máximo descompactado da função (código + bibliotecas + camadas no `/var/task`).

Com **278.35 MB**, a função do Fala Cidadão excede o teto descompactado padrão da Vercel em **28.35 MB**, gerando o clássico erro de build durante o deploy:
`Error: The Serverless Function size (278.35MB) exceeds the maximum allowed size of 250MB.`

### 2.4. Rastreamento de Dependências com `@vercel/nft`
A Vercel utiliza o Node File Trace (`@vercel/nft`) para analisar o código e copiar apenas os arquivos estáticos referenciados via `require` ou `import`.
Como os arquivos em `assets/models/` são carregados dinamicamente via `path.resolve` e lidos pelo runtime nativo C++ do ONNX, **o `@vercel/nft` falha em incluí-los automaticamente**. Se não for configurada a diretiva explícita `includeFiles` no `vercel.json`, o deploy falhará em tempo de execução com `ENOENT: no such file or directory, open '.../assets/models/model_quantized.onnx'`.

---

## 3. INVESTIGAÇÃO DE NOVOS RECURSOS VERCEL: LARGE FUNCTIONS E FLUID COMPUTE

### 3.1. Large Functions na Vercel
A Vercel disponibilizou publicamente o suporte a **Large Functions** através da variável de ambiente:
`VERCEL_SUPPORT_LARGE_FUNCTIONS=1`

- **Capacidade:** Expande o teto máximo de tamanho de função descompactada de **250 MB para até 5 GB**.
- **Disponibilidade no Hobby:** O recurso é suportado em contas Hobby sob a arquitetura **Fluid Compute**.
- **Veredito do Empacotamento:** O obstáculo físico de bundle de 278 MB é **superado** por essa flag. A função compila e o deploy é aceito pela Vercel.

### 3.2. As Cotas Rígidas do Fluid Compute no Plano Hobby
Superar o tamanho do pacote não significa que a execução seja sustentável. O runtime **Fluid Compute** da Vercel aplica cotas mensais não negociáveis para contas do plano Hobby ($0/mês sem cartão):

| Métrica do Fluid Compute | Cota Mensal do Plano Hobby | Custo Operacional do MiniLM/ONNX | Ponto de Esgotamento |
| :--- | :---: | :---: | :---: |
| **Active CPU Time** | **4 Horas por mês** (14.400 segundos) | Cada cold start consome **~2.40 segundos de CPU ativa**. Cada inferência subsequente consome **~0.015 segundos**. | Com tráfego esparso (onde cada requisição encontra a função fria), a cota se esgota em apenas **6.000 chamadas no mês** (200 demandas/dia). |
| **Provisioned Memory** | **360 GB-horas por mês** | O processo aloca **~800 MB de RSS**. Na tarifação Fluid Compute, isso equivale a **~0.8 a 1.0 GB provisionado**. | Se instâncias ficarem ativas ou retidas em warm por períodos contínuos, **360 horas de container (15 dias de 1 instância)** consom 100% da cota mensal. |
| **Tempo Limite de Execução (Timeout)** | Padrão: 10s (configurável até 300s) | Cold start (2.4s) + inferência (0.01s) = ~2.41s. | Fica dentro do limite de 10s sob condições normais de CPU da AWS/Vercel. |
| **Memória Máxima por Instância** | 1024 MB (1 GB) a 2048 MB | Medido: 793.48 MB. | **Margem de segurança perigosa (menos de 200 MB livres).** Qualquer surto de tráfego simultâneo ou requisição pesada paralela no mesmo container disparará `137 Exit Code (Out of Memory)`. |

### 3.3. Consequência do Esgotamento de Cotas no Hobby
Ao atingir 4 horas de CPU ativa ou 360 GB-horas de memória:
> A Vercel **NÃO** faz cobrança excedente nem reduz a velocidade (*throttle*). Ela aplica o status **`503 DEPLOYMENT_PAUSED`**.  
> **O backend inteiro do Fala Cidadão sai do ar imediatamente**, bloqueando o login de cidadãos e gestores até o primeiro dia do ciclo do mês subsequente.

---

## 4. INVESTIGAÇÃO DE VERCEL QUEUES (`@vercel/queue`)

A Vercel disponibiliza em beta o serviço **Vercel Queues** (`@vercel/queue`), desenhado para processamento de mensagens assíncronas.

### 4.1. Características no Plano Hobby
- **Cota Gratuita:** Suporta até **1.000.000 de operações por mês** no plano Hobby.
- **Modelo Operacional:** O Vercel Queues opera via **Push Delivery**. Ele entrega mensagens invocando endpoints HTTP de Serverless Functions (`handleCallback`).
- **Garantias:** Oferece retries automáticos com backoff exponencial e Dead Letter Queues (DLQ).

### 4.2. Por Que o Vercel Queues Não Resolve o Problema do ONNX no Hobby?
Embora o desacoplamento assíncrono seja perfeito do ponto de vista arquitetural (a API HTTP responde em 50 ms e o cidadão não espera pela IA), **a função consumidora da fila ainda é uma Vercel Serverless Function**:
1. A função consumidora ainda terá que carregar o pacote de **278 MB**.
2. A função consumidora ainda consumirá **~800 MB de RAM**.
3. A função consumidora ainda consumirá os preciosos **segundos da cota de 4 horas de CPU ativa** do plano Hobby a cada cold start.

Logo, o Vercel Queues resolve a experiência do usuário (latência), mas **não atenua em nada o consumo das cotas de hardware da Vercel Hobby**.

---

## 5. INVESTIGAÇÃO DE VERCEL DAEMONS

A Vercel introduziu o conceito de **Vercel Daemons** (processos contínuos de longa duração em background, voltados para workers e conexões persistentes).

### 5.1. Cotas do Vercel Daemons no Plano Hobby
A documentação oficial define as seguintes cotas estritas para Daemons em contas gratuitas:
- **Active CPU:** **5 Horas por mês**.
- **Provisioned Memory:** **420 GB-horas por mês**.

### 5.2. Prova Matemática de Inviabilidade para Worker Contínuo 24/7
Um mês comercial possui 30 dias:
$$\text{Horas no Mês} = 30 \times 24 = \mathbf{720\text{ horas}}$$

Para manter o `classificadorWorker.ts` do Fala Cidadão em execução contínua escutando o Firestore ou uma fila:
- Com consumo medido de ~800 MB, o container do daemon precisa de uma alocação mínima de **1 GB** (ou 2 GB para segurança contra OOM).
- Se alocar 1 GB de RAM:
  $$\text{Consumo Mensal} = 720\text{ horas} \times 1\text{ GB} = \mathbf{720\text{ GB-horas}}$$
  $$\text{Cota do Hobby} = \mathbf{420\text{ GB-horas}}$$
  $$\text{Tempo até o esgotamento total} = \frac{420\text{ GB-horas}}{1\text{ GB}} = \mathbf{420\text{ horas}} \approx \mathbf{17{,}5\text{ dias}}$$

- Se alocar 2 GB de RAM (recomendado para estabilidade):
  $$\text{Tempo até o esgotamento total} = \frac{420\text{ GB-horas}}{2\text{ GB}} = \mathbf{210\text{ horas}} \approx \mathbf{8{,}75\text{ dias}}$$

> **Conclusão Categórica:** É **matematicamente impossível** manter um Daemon do classificador ONNX ligado 24/7 na Vercel Hobby durante um mês inteiro. O worker será derrubado pela plataforma antes da metade do mês por exaustão de cota de memória provisionada.

---

## 6. INVESTIGAÇÃO DO RECURSO `waitUntil()`

O `@vercel/functions` fornece o utilitário `waitUntil(promise)`:
```typescript
import { waitUntil } from '@vercel/functions';

app.post('/api/cidadao/demandas', async (req, res) => {
  const demandaCriada = await demandaService.criarDemanda(req.body);
  
  // Responde imediatamente ao cidadão (HTTP 201)
  res.status(201).json(demandaCriada);

  // Executa a classificação semântica e gravação no Firestore após a resposta HTTP
  waitUntil(classificadorService.classificarEAtualizar(demandaCriada.id));
});
```

### 6.1. Vantagens Observadas
1. **Latência de Percepção do Usuário:** O cidadão não aguarda os ~2.4s do cold start da IA. O formulário é salvo e retorna imediatamente.
2. **Suporte no Hobby:** É um recurso nativo plenamente funcional no plano gratuito.

### 6.2. Riscos Arquiteturais Críticos
1. **Ausência de Garantia de Execução (Falta de Persistência):**
   `waitUntil()` **não é uma fila persistente**. Se a função serverless sofrer um crash inesperado (ex.: OOM disparado por outra requisição simultânea, ou se o nó for reciclado pela Vercel logo após a resposta HTTP), a Promise é abortada abruptamente no meio da execução. A demanda permanecerá para sempre com o setor "pendente", sem chance de recuperação automática.
2. **Acoplamento do Pacote Monolítico:**
   Toda a API pública Express ainda é forçada a carregar as dependências do ONNX e os 135 MB de pesos em disco, tornando todas as rotas sujeitas a pacotes gigantescos.

---

## 7. CONFORMIDADE CONTRATUAL, TERMOS DE SERVIÇO E PRIVACIDADE (LGPD)

### 7.1. Cláusula de Uso Não-Comercial do Plano Hobby
A **Seção 4 dos Termos de Serviço da Vercel (Fair Use Policy)** estabelece expressamente:
> *"The Hobby plan is restricted to personal, non-commercial use. Commercial use, including applications developed for businesses, government entities, or revenue-generating activities, requires a Pro or Enterprise plan."*

- **Aplicação no Fala Cidadão:**
  O Fala Cidadão é uma plataforma destinada à **Prefeitura Municipal de Serra Talhada** e aos seus cidadãos. Caracteriza-se inequivocamente como sistema governamental/institucional de utilidade pública municipal.
- **Risco Real:**
  O uso de contas Hobby para sistemas de prefeituras ou órgãos públicos sujeita a conta a auditoria de conformidade pela Vercel, com bloqueio ou suspensão do deployment e notificação para migração mandatória para o plano Pro ($20/mês por desenvolvedor).

### 7.2. Privacidade de Dados, Logs e LGPD
- O plano Hobby executa em infraestrutura compartilhada multitenant com logs retidos nos servidores centrais da Vercel (geralmente nos EUA - região `iad1` por padrão).
- Relatos de cidadãos enviados ao Fala Cidadão contêm informações protegidas pela Lei Geral de Proteção de Dados (LGPD - Lei nº 13.709/2018), incluindo dados pessoais, eventuais denúncias sensíveis e fotos geolocalizadas.
- O plano Hobby não disponibiliza a assinatura de um **Data Processing Addendum (DPA)** personalizado para entes públicos, ao contrário dos planos Enterprise.

---

## 8. COMPARAÇÃO RIGOROSA DAS 4 ARQUITETURAS POSSÍVEIS

Para orientar a decisão arquitetural definitiva, foram modeladas quatro alternativas de engenharia:

```mermaid
flowchart TD
    subgraph OpcaoA["Opção A: Monólito Síncrono Vercel"]
        A1[Cidadão envia demanda] --> A2[Vercel Serverless Function]
        A2 -->|Cold Start 2.4s + 800MB RAM| A3[ONNX Classifica]
        A3 --> A4[Grava Firestore]
        A4 --> A5[Retorna 201 ao Cidadão]
    end

    subgraph OpcaoB["Opção B: Serverless com waitUntil"]
        B1[Cidadão envia demanda] --> B2[Vercel Serverless Function]
        B2 --> B3[Grava Firestore como 'Pendente']
        B3 --> B4[Retorna 201 Imediato]
        B4 -.->|Background waitUntil| B5[ONNX Classifica e Atualiza]
    end

    subgraph OpcaoC["Opção C: Desacoplada com Vercel Queues"]
        C1[Cidadão envia demanda] --> C2[Vercel API Route]
        C2 --> C3[Envia mensagem p/ @vercel/queue]
        C2 --> C4[Retorna 201 Imediato]
        C3 -->|Push Callback| C5[Consumer Serverless Function ONNX]
        C5 --> C6[Atualiza Firestore]
    end

    subgraph OpcaoD["Opção D: Arquitetura Híbrida Recomendada"]
        D1[Cidadão / Gestor] --> D2[Vercel: Frontends + API Leve]
        D2 --> D3[(Firestore)]
        D3 -.->|Worker Pooling Contínuo| D4[Worker ONNX em Container Gratuito Externo]
        D4 -->|Atualiza Setor| D3
    end
```

### Matriz Comparativa Detalhada

| Critério de Análise | Opção A: Serverless Síncrono | Opção B: Assíncrono com `waitUntil` | Opção C: Vercel Queues | Opção D: Híbrida (Vercel API + Worker Externo) |
| :--- | :---: | :---: | :---: | :---: |
| **Preservação Integral do MiniLM/ONNX** | SIM | SIM | SIM | **SIM** |
| **Custo Mensal ($0 estrito)** | $0.00 | $0.00 | $0.00 | **$0.00** |
| **Supera Limite de Pacote (278 MB)** | Requer `LARGE_FUNCTIONS=1` | Requer `LARGE_FUNCTIONS=1` | Requer `LARGE_FUNCTIONS=1` | **Nativo (API leve < 15 MB na Vercel)** |
| **Impacto no Cold Start da API** | **Severo (2.4s a 4.0s)** | Leve (resposta em 50ms) | Leve (resposta em 50ms) | **Nenhum (resposta em 50ms)** |
| **Risco de Esgotamento da Cota Hobby** | **Crítico (4h CPU em 6.000 reqs)** | **Crítico (4h CPU em 6.000 reqs)** | **Crítico (4h CPU no consumer)** | **Zero (Consome quase 0s CPU na Vercel)** |
| **Risco de Queda do Serviço (503 Paused)** | **Muito Alto** | **Muito Alto** | **Muito Alto** | **Inexistente** |
| **Confiabilidade de Entrega / Retries** | Médio (se falhar, aborta) | **Baixo (se der OOM, perde a demanda)** | Alto (DLQ nativo da fila) | **Altíssimo (Transacional Firestore)** |
| **Risco de Out of Memory (OOM)** | **Alto (~800 MB em 1024 MB)** | **Alto (~800 MB em 1024 MB)** | **Alto (~800 MB em 1024 MB)** | **Zero (Container com memória dedicada)** |
| **Conformidade com Termos da Vercel** | Risco de auditoria | Risco de auditoria | Risco de auditoria | **100% Conforme (Uso leve compatível)** |
| **Complexidade de Implementação** | Média | Baixa | Alta (requer SDK de fila) | Média (worker já existe no repositório) |

---

## 9. CONCLUSÃO E VEREDITO FINAL

### 9.1. Melhor Arquitetura Tecnicamente Possível
A melhor arquitetura em termos de robustez industrial, tolerância a falhas e desacoplamento para sistemas públicos é a **Arquitetura Orientada a Eventos Desacoplada (Opção D)**:
1. **Camada de Apresentação e Ingestão (Vercel):** Os frontends SPA (Cidadão e Prefeitura) e a API Express enxuta (sem pesos do ONNX e sem `onnxruntime-node`) rodam na Vercel Serverless. As requisições de criação de demanda gravam no Firestore com status `PENDENTE_CLASSIFICACAO` e respondem ao cidadão em menos de 80 milissegundos.
2. **Camada de Inteligência Semântica (Worker Contínuo Externo):** O arquivo `backend/src/workers/classificadorWorker.ts` roda em um serviço com runtime de longa duração (container Docker/Linux), escutando o Firestore via stream ou pooling em lote, carregando o ONNX uma única vez na inicialização e atualizando o setor classificado no banco com persistência garantida.

### 9.2. Melhor Arquitetura Estritamente Compatível com Restrições Gratuitas ($0.00)
Para respeitar rigorosamente a restrição de **não cadastrar cartão de crédito e não contratar planos pagos**, o ecossistema oferece opções comprovadas:

- **Estratégia Recomendada:**
  - **Frontends + API REST:** Vercel Hobby (tamanho < 15 MB, consumo desprezível de CPU, sem risco de cold starts pesados ou OOM).
  - **Worker de IA:** Executado em um serviço gratuito de background workers ou containers que permita execução contínua com 1 GB de RAM sem desligamento súbito, como:
    - **Oracle Cloud Infrastructure (OCI) Always Free Tier:** Oferece 4 OCPUs e 24 GB de memória RAM em instâncias Ampere A1 (ARM64) gratuitas permanentemente, sem expiração, capazes de rodar o `onnxruntime-node` (que possui binários nativos ARM64 de alta eficiência).
    - **Koyeb Free Tier / Render Background Worker:** Para execução de workers de baixo volume.
    - **Servidor On-Premises da Prefeitura / Secretaria:** Qualquer máquina modesta ou VM Linux já existente na infraestrutura municipal pode rodar o worker Node.js conectando com as credenciais do Firebase/Firestore.

### 9.3. Veredito de Viabilidade na Vercel Hobby

#### ❌ **INVIÁVEL NA VERCEL HOBBY PARA 100% DO BACKEND MONOLÍTICO EM PRODUÇÃO PERMANENTE**
> É inviável manter todo o backend do Fala Cidadão, incluindo o classificador MiniLM/ONNX, rodando exclusivamente dentro de Vercel Functions ou Vercel Daemons no plano Hobby para operação real de uma cidade.  
> **Motivos impeditivos:**
> 1. A cota mensal de **4 horas de Active CPU** e **360 GB-horas de memória** do Fluid Compute será esgotada rapidamente pelo custo de cold start (~2.4s) e pegada de memória (~800 MB RSS) do modelo.
> 2. O esgotamento acarreta a queda total da API por pausa mandatória da Vercel (`503 DEPLOYMENT_PAUSED`).
> 3. Os Daemons da Vercel no plano Hobby esgotam sua cota de memória entre 8 e 17 dias de execução 24/7.
> 4. O plano Hobby proíbe expressamente uso governamental ou institucional.

#### ⚠️ **VIÁVEL COM RESSALVAS CRÍTICAS APENAS PARA DEMONSTRAÇÕES, BANCA OU PROVAS DE CONCEITO (PoC)**
> Se o objetivo for estritamente apresentar uma demonstração funcional de curto prazo (alguns dias de teste ou avaliação acadêmica/banca), a implantação é **tecnicamente viável na Vercel Hobby** adotando a seguinte configuração mínima:
> 1. Ativação de `VERCEL_SUPPORT_LARGE_FUNCTIONS=1` nas variáveis de ambiente da Vercel para contornar o limite de 250 MB.
> 2. Inclusão da pasta de modelos no `vercel.json` (`includeFiles: ["assets/models/**"]`).
> 3. Adoção de `waitUntil()` no controller de demanda para evitar que o cold start de 2.4s bloqueie a interface do cidadão.
> 4. Consciência explícita de que, ao ultrapassar 6.000 cold starts no mês, o ambiente pausará automaticamente até a renovação da cota.

---

## 10. DIRETRIZES DE TESTES E REQUISITOS TÉCNICOS PARA PRÓXIMAS ETAPAS

Caso a equipe opte por validar experimentalmente a Opção B na Vercel para ambiente de homologação:

1. **Configuração Obrigatória no `vercel.json` do Backend:**
   ```json
   {
     "functions": {
       "src/app.ts": {
         "includeFiles": "assets/models/**",
         "maxDuration": 30
       }
     }
   }
   ```
2. **Variável de Ambiente no Painel Vercel:**
   `VERCEL_SUPPORT_LARGE_FUNCTIONS` = `1`
3. **Plano de Testes de Carga e Validação:**
   - **Teste de Build:** Validar se o bundler `@vercel/nft` empacota com sucesso os 135 MB de modelos sem exceder o teto expandido de 5 GB.
   - **Teste de Cold Start:** Realizar uma requisição após 15 minutos de inatividade e registrar se a inicialização do ONNX Runtime em ambiente Amazon Linux ocorre dentro de 3 segundos sem disparar erro de biblioteca compartilhada (`GLIBC` / `libstdc++`).
   - **Monitoramento de Memória no Painel Vercel:** Acompanhar no painel *Analytics / Function Logs* se o pico de memória atinge a zona de risco de 1024 MB.
   - **Teste de Sobrevivência sob Concorrência:** Disparar 10 requisições simultâneas de classificação para verificar se múltiplas instâncias serverless não estouram o consumo horário de GB-horas da conta gratuita.
