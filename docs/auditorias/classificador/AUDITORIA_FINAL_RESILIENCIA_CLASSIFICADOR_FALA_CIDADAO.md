# AUDITORIA FINAL DE RESILIÊNCIA E INTEGRIDADE DO CLASSIFICADOR
## Fala Cidadão — Sistema Municipal de Ouvidoria e Zeladoria Urbana

**Data da Auditoria:** 19 de Novembro de 2026  
**Auditor:** Arquiteto de Software Sênior & Especialista em Engenharia de Confiabilidade de Sistemas (SRE)  
**Escopo:** Avaliação independente das correções implementadas na Missão 05  
**Classificação Final:** **APROVADO COM RESSALVAS**  

---

## 1. Estado Inicial do Git e Rastreabilidade

A auditoria foi iniciada com a inspeção obrigatória do repositório local sem qualquer modificação em código de produção:

* **Branch Atual:** `main`
* **HEAD Commit:** `65abce7 Merge pull request #11 from Yuan-Dias/codex/revisao-login-prefeitura`
* **Status do Repositório:** Árvore de trabalho limpa para arquivos rastreados já estabelecidos, contendo alterações locais pontuais da Fase 1 / Missão 05:
  - Modificados rastreados:
    - `.gitignore`
    - `backend/package.json` e `backend/package-lock.json`
    - `backend/src/models/adminDemandaModel.ts`
    - `backend/src/models/demandaModel.ts`
    - `backend/src/repositories/adminDemandaRepository.ts`
    - `backend/src/repositories/demandaRepository.ts`
    - `backend/src/server.ts`
    - `backend/src/services/adminDemandaService.ts`
    - `backend/src/services/demandaService.ts`
    - `shared/contracts/index.ts`
  - Não rastreados adicionados:
    - `backend/scripts/setupModels.ts`
    - `backend/src/config/catalogoSetores.ts`
    - `backend/src/config/classificadorConfig.ts`
    - `backend/src/repositories/classificacaoFeedbackRepository.ts`
    - `backend/src/services/classificadorSetorService.ts`
    - `backend/src/services/classificadorWorker.ts`
    - `backend/test/services/classificadorSetorService.test.ts`
    - `backend/test/services/classificadorWorker.test.ts`
    - `backend/test/services/integracaoClassificador.test.ts`
    - `shared/contracts/classificacaoSetor.ts`
    - `shared/contracts/setores.ts`

---

## 2. Resumo Executivo

A auditoria verificou que as **vulnerabilidades críticas da Fase 1 foram efetivamente mitigadas**. O sistema Fala Cidadão agora possui:

1. **Recuperação de tarefas interrompidas no boot** com lease expirado (`TIMEOUT_LEASE_PROCESSAMENTO_MS = 5 min`);
2. **Política real de 3 retentativas com backoff exponencial** e transição limpa para `ERRO` e triagem manual ao atingir o teto;
3. **Consistência do status de revisão** (`CONFIRMADA` ou `ALTERADA`) gravado diretamente no documento da demanda e replicado no histórico;
4. **Proteção contra criação de documentos órfãos/fantasmas** em IDs inexistentes no Firestore;
5. **Semáforo assíncrono de concorrência** limitando as inferências a 2 execuções simultâneas, prevenindo saturação de CPU;
6. **Script automatizado e reprodutível de provisionamento** (`setup:models`) com checagem criptográfica SHA-256 e de tamanho dos 4 arquivos do modelo;
7. **148 testes automatizados aprovados (0 falhas)** e builds de produção funcionais no backend e frontends.

Contudo, a auditoria identificou **ressalvas arquiteturais de concorrência distribuída, drenagem de fila e atomicidade intercoleções** que devem ser compreendidas e priorizadas em fases futuras.

---

## 3. Auditoria Detalhada por Módulo

### 3.1. Propriedade e Recuperação de Tarefas

#### 3.1.1. Transição de PENDENTE para PROCESSANDO
* **Fluxo:** Ao entrar em `classificadorWorker.processarDemanda()`, a aplicação chama `atualizarClassificacaoDemanda(demandaId, { status_classificacao: 'PROCESSANDO', data_inicio_processamento: agora })`.
* **Atomicidade da Reivindicação:** **Não é atômica no banco de dados.** A rotina `recuperarDemandasPendentes()` executa `buscarDemandasPendentesClassificacao()`, que faz uma leitura simples via `get()`, e em seguida itera chamando `processarDemanda()`. Não é utilizada transação atômica (`db.runTransaction()`) na reivindicação da tarefa.
* **Comportamento em Instância Única:** O `Set<string>` em memória (`this.demandasEmProcessamento.has(demandaId)`) impede chamadas simultâneas dentro do mesmo processo Node.js.
* **Comportamento Multi-Instância:** Se duas instâncias do backend executarem a varredura simultaneamente, ambas lerão o mesmo documento como elegível e tentarão processá-lo em paralelo.

#### 3.1.2. Fencing Token e Proteção contra Sobrescrita Tardia
* **Simulação Solicitada:**
  1. *Worker A* inicia o processamento de uma demanda.
  2. A inferência ou rede do *Worker A* sofre lentidão extrema (> 5 minutos).
  3. O lease do *Worker A* expira no Firestore (`agora - inicioMs > timeoutLeaseMs`).
  4. *Worker B* assume a demanda durante a varredura e conclui com sucesso a classificação, persistindo o resultado no Firestore.
  5. *Worker A* finalmente conclui sua execução e chama `atualizarClassificacaoDemanda()`.
* **Constatação Técnica:** **O resultado de B NÃO está protegido contra sobrescrita por A.**
  - `atualizarClassificacaoDemanda()` executa um `docRef.update()` incondicional.
  - Não existe **fencing token**, número de versão (`version`) ou verificação de pré-condição (`precondition: { lastUpdateTime }` ou verificação se `data_inicio_processamento` ainda pertence ao worker atual).
  - O Worker A sobrescreverá os dados de B sem detecção de conflito.

---

### 3.2. Fila em Memória e Controle de Concorrência

#### 3.2.1. Semáforo de Inferência vs. Fila de Espera
* **Semáforo:** O método `adquirirSlotConcorrencia()` limita com sucesso a no máximo 2 inferências simultâneas de ML (`CONCORRENCIA_MAXIMA_INFERENCIA = 2`), protegendo os núcleos de CPU contra contenção.
* **Limite da Fila em Memória:** **A fila `filaEspera` é ilimitada (`Array<() => void>`).**
* **Risco de Esgotamento de Memória (OOM):** Em caso de avalanche de requisições de cidadãos (ex.: 5.000 requisições simultâneas em evento de tempestade urbana), 5.000 closures/promises serão alocadas na memória heap do Node.js aguardando no array `filaEspera`.
* **Tratamento de Exceções:** A liberação de slots (`liberarSlot()`) é executada no bloco `finally` de `processarDemanda()`, garantindo que falhas durante o processamento não causem vazamento de vagas do semáforo.

#### 3.2.2. Drenagem de Demandas Pendentes do Firestore
* Em `recuperarDemandasPendentes()`, a busca utiliza `limite = CLASSIFICADOR_CONFIG.LIMITE_VARREDURA_RECUPERACAO` (fixado em 20).
* **Lacuna Operacional:** Se o servidor reiniciar após uma pane que acumulou 60 demandas pendentes, a inicialização recuperará **apenas as primeiras 20**. As 40 restantes permanecerão no Firestore como `PENDENTE`, pois não há loop de drenagem com paginação (`while (pendentes.length > 0)`) nem agendamento recorrente contínuo de varredura.

---

### 3.3. Política de Retentativas e Estados

#### 3.3.1. Funcionamento do Ciclo de Vida
* O contador `tentativas_classificacao` é incrementado a cada execução e persistido no Firestore.
* Não ultrapassa 3 tentativas: na terceira falha, a condição `proximaTentativa < 3` avalia como falsa, transicionando definitivamente para `ERRO` com `ENCAMINHADA_TRIAGEM_MANUAL`.
* O backoff exponencial é executado via `setTimeout` ($1000 \times 2^{\text{tentativa}-1}$ ms).
* Se o servidor for reiniciado durante o intervalo de espera, o timer em memória é perdido, mas como a demanda foi salva como `PENDENTE` com `tentativas_classificacao: N`, a rotina de recuperação restaura a execução preservando o número prévio de tentativas.

#### 3.3.2. Sequência Real de Estados para Demanda que Falha 3 Vezes

| Etapa | Ação | Status Firestore | `tentativas` | Detalhes do Estado |
| :---: | :--- | :---: | :---: | :--- |
| **0** | Cadastro Cidadão | `PENDENTE` | 0 | Demanda criada no Firestore |
| **1** | Início Tentativa 1 | `PROCESSANDO` | 0 | `data_inicio_processamento: T0` |
| **2** | Falha 1 (ex.: timeout) | `PENDENTE` | 1 | `data_inicio_processamento: null`, `erro_classificacao` registrado, timer de 1s |
| **3** | Início Tentativa 2 | `PROCESSANDO` | 1 | `data_inicio_processamento: T1` |
| **4** | Falha 2 | `PENDENTE` | 2 | `data_inicio_processamento: null`, `erro_classificacao` registrado, timer de 2s |
| **5** | Início Tentativa 3 | `PROCESSANDO` | 2 | `data_inicio_processamento: T2` |
| **6** | Falha 3 (Teto atingido) | `ERRO` | 3 | `sugestaoClassificacao.statusRevisao = ENCAMINHADA_TRIAGEM_MANUAL`, sem reagendamento |

#### 3.3.3. Diferenciação de Erros
* Apenas o código HTTP 404 (`Demanda não encontrada`) é tratado como erro fatal permanente sem retentativa. Erros sintáticos de texto ou bugs de lógica são reprocessados até esgotar as 3 tentativas.

---

### 3.4. Consistência Administrativa e Operações no Firestore

#### 3.4.1. Atomicidade entre Demanda e Feedback
* Em `adminDemandaService.ts:atualizarDemandaAdmin()`:
  - A atualização do documento principal da demanda e a criação do histórico na subcoleção `demandas/{id}/historico` ocorrem dentro de um `WriteBatch` atômico via `atualizarDemandaComHistorico()`.
  - Contudo, a gravação na coleção externa `classificacoes_feedback` (`atualizarDecisaoFeedback()`) ocorre **fora do batch**, em uma operação posterior protegida por um bloco `try / catch` que apenas emite `logger.warn`.
* **Consequência Prática:** Se a conexão falhar ou o Firestore recusar a escrita em `classificacoes_feedback`, o documento da demanda terá seu setor e status de revisão atualizados com sucesso, mas a coleção de auditoria de feedback permanecerá desatualizada, gerando assimetria entre as duas coleções.

#### 3.4.2. Preservação do Setor Sugerido Original
* **Comprovado no Código:** Em nenhuma circunstância o setor sugerido original é sobrescrito quando o gestor altera ou confirma o setor.
* O subobjeto `sugestaoClassificacao` mescla `statusRevisao: CONFIRMADA | ALTERADA`, `revisadoPor` e `dataRevisao`, mantendo o `setorSugerido` original intacto. O mesmo ocorre no campo `setorSugeridoOriginal` da coleção `classificacoes_feedback`.

#### 3.4.3. Proteção contra Documentos Inexistentes
* `atualizarClassificacaoDemanda()` em `demandaRepository.ts` consulta previamente `snap = await docRef.get()`. Se `snap.exists` for falso, lança `AppError(..., 404)`. Nenhum documento parcial órfão é criado.

---

### 3.5. Provisionamento do Modelo (`setup:models`)

* **Validação dos Quatro Arquivos:** `config.json`, `tokenizer.json`, `tokenizer_config.json` e `onnx/model_quantized.onnx` são estritamente obrigatórios.
* **Integridade SHA-256 e Tamanho:** Verificação dupla em cada arquivo antes de considerar o ambiente pronto.
* **Clone Limpo:** Independente de arquivos locais em `scratch/`. Em ambiente novo, realiza download por streaming via fetch a partir do repositório oficial HuggingFace.
* **Downloads Interrompidos:** O download escreve diretamente no arquivo final. Se interrompido, o arquivo parcial permanecerá temporariamente em disco com tamanho incompleto; contudo, uma reexecução detectará a falha de tamanho/hash e refará o download. *(Recomendação de melhoria: usar escrita em `.tmp` com renomeação atômica).*
* **Versionamento de URL:** As URLs apontam para a branch `main` do HuggingFace. Em termos de reprodutibilidade estrita para produção, o ideal é apontar para um commit SHA imutável.
* **Código de Saída:** Retorna `1` em caso de erro e `0` em caso de sucesso.

---

### 3.6. Preservação do Sistema e RBAC

* O fluxo de cadastro do cidadão continua retornando o protocolo de forma síncrona.
* O setor definitivo inicial continua atribuído pelo fluxo legado e só pode ser alterado por ação humana do gestor municipal.
* A regra de RBAC (`podeAcessarSetor`) permanece estritamente respeitada: secretarias acessam apenas suas próprias demandas e demandas sem setor permanecem exclusivas do gestor da Ouvidoria.
* A IA atua exclusivamente como assistente consultivo.

---

## 4. Matriz de Riscos e Não-Conformidades Encontradas

| Identificador | Descrição do Risco | Gravidade | Impacto Prático | Recomendação de Mitigação |
| :--- | :--- | :---: | :--- | :--- |
| **RISCO-01** | Ausência de Fencing Token na gravação do resultado | **MÉDIA** | Se um worker lento terminar após expiração de lease e após outro worker já ter concluído, ele sobrescreverá o resultado anterior | Incluir verificação condicional no Firestore garantindo que o worker só atualiza se `data_inicio_processamento` coincidir com a sua execução |
| **RISCO-02** | Drenagem limitada a 20 pendentes no boot | **MÉDIA** | Se acumularem mais de 20 pendentes durante um período de inoperância, apenas 20 são recuperadas no reinício | Implementar loop de drenagem com paginação ou cron periódico |
| **RISCO-03** | Fila em memória `filaEspera` sem teto máximo | **MÉDIA** | Sob sobrecarga massiva de requisições, milhares de callbacks acumulam na memória RAM (risco de OOM) | Definir `MAX_FILA_ESPERA` (ex.: 100); excedentes aguardam salvos no Firestore sem closures na RAM |
| **RISCO-04** | Gravação em `classificacoes_feedback` fora do Batch | **BAIXA** | Falha de rede após o commit da demanda deixa a auditoria desatualizada | Incluir a gravação de feedback no mesmo `WriteBatch` da demanda |
| **RISCO-05** | Download de modelos direto no arquivo final sem arquivo `.tmp` | **BAIXA** | Queda de conexão deixa arquivo truncado no disco até a próxima execução | Baixar para `${arquivo}.tmp` e renomear com `fs.renameSync` |
| **RISCO-06** | URL do modelo no HuggingFace apontando para `main` | **BAIXA** | Atualização upstream no HuggingFace poderia invalidar os hashes | Pinar URL com commit SHA específico do repositório HuggingFace |

---

## 5. Parecer Técnico Final

### Classificação: **APROVADO COM RESSALVAS**

**Fundamentação Técnica:**
1. Todas as vulnerabilidades de runtime que quebravam o sistema ou corrompiam dados na Fase 1 (ex.: criação de documentos fantasmas, ausência de retentativas, travamento eterno em `PROCESSANDO` após reboot, descompasso no status de revisão da demanda, concorrência sem semáforo) foram **corrigidas com êxito** e validadas por **148 testes automatizados íntegros**.
2. O classificador funciona de maneira estável, não bloqueia o cidadão, respeita o RBAC e preserva o setor definitivo sob controle humano.
3. As ressalvas apontadas (**RISCO-01 a RISCO-06**) referem-se a limites de escala distribuída, resiliência contra volumes extremos de tráfego (DoS/OOM) e proteção de concorrência entre instâncias concorrentes. Elas não impedem a operação segura do monólito em ambiente de homologação e produção de estágio inicial, mas devem ser integradas ao backlog de evolução contínua da infraestrutura.
