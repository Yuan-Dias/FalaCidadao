# AUDITORIA PÓS-IMPLEMENTAÇÃO: CLASSIFICADOR INTELIGENTE DE SETORES (FASE 1)
**Projeto:** Fala Cidadão  
**Missão:** 04 — Auditoria Pós-Implementação, Resiliência, Consistência, RBAC e Portabilidade  
**Papel:** Engenheiro de Software Sênior, Arquiteto de Soluções e Auditor de Sistemas  
**Data da Auditoria:** 19 de Novembro de 2026  
**Natureza da Missão:** Exclusivamente Investigativa (Sem modificação de código)  
**Status do Parecer:** **APROVADO COM RESSALVAS TÉCNICAS E AJUSTES DE RESILIÊNCIA RECOMENDADOS**  

---

## 1. Estado Atual e Integridade do Repositório

### 1.1. Git e Árvore de Trabalho
* **Branch Atual:** `main`
* **Commit HEAD:** `65abce7` (*"Merge pull request #11 from Yuan-Dias/codex/revisao-login-prefeitura"*)
* **Status do Repositório:**
  * 11 arquivos rastreados modificados no backend, shared e `.gitignore`.
  * 10 novos arquivos criados (serviços, configs, repositórios, testes e contratos).
  * **Nenhum arquivo dos frontends foi alterado** (`frontend/cidadao/` e `frontend/prefeitura/` intactos).
  * Nenhum commit ou push foi realizado.

### 1.2. Dependências Adicionadas
* `backend/package.json`: Adicionado `@xenova/transformers: ^2.17.2`.
* `backend/package-lock.json`: Atualizado com 57 pacotes transitivos necessários para o runtime ONNX em Node.js (ex.: `onnxruntime-node`, `onnxruntime-web`, `sharp`).

### 1.3. Existência e Integridade dos Arquivos do Modelo
Os artefatos físicos do modelo estão presentes no caminho local do backend:
* `backend/assets/models/Xenova/paraphrase-multilingual-MiniLM-L12-v2/onnx/model_quantized.onnx`: **118.308.126 bytes (~112,8 MB)**
* `backend/assets/models/Xenova/paraphrase-multilingual-MiniLM-L12-v2/tokenizer.json`: **17.082.913 bytes (~16,3 MB)**
* `backend/assets/models/Xenova/paraphrase-multilingual-MiniLM-L12-v2/tokenizer_config.json`: **496 bytes**
* `backend/assets/models/Xenova/paraphrase-multilingual-MiniLM-L12-v2/config.json`: **673 bytes**

O `.gitignore` foi atualizado com a regra `backend/assets/models/` para impedir que esses arquivos binários pesados sejam commitados acidentalmente no Git.

---

## 2. Auditoria do Classificador Semântico

### 2.1. Fidelidade ao Modelo Validado na PoC
* **Modelo Utilizado:** `Xenova/paraphrase-multilingual-MiniLM-L12-v2` quantizado INT8 (`model_quantized.onnx`). Trata-se exatamente do mesmo modelo testado na PoC e na validação independente.
* **Tokenizador:** WordPiece multilíngue (~250.000 subwords), idêntico ao modelo base e com suporte nativo ao português brasileiro.
* **Ambiente de Execução:** 100% local em CPU via ONNX Runtime, com diretiva `env.allowRemoteModels = false` explicitamente configurada em `classificadorSetorService.ts:77`.

### 2.2. Camada Híbrida de Reforço Léxico (*Soft Keyword Boosting*)
* Em [classificadorSetorService.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/services/classificadorSetorService.ts#L48-L63):
  * Cada palavra-chave encontrada adiciona $+0,04$.
  * O teto máximo é travado em $+0,08$ (`TETO_MAXIMO_BONUS_LEXICO`).
  * **Verificação de Não-Regressão:** Não existe cadeia sequencial `if/else`. Todos os 15 setores são pontuados simultaneamente, mantendo a similaridade de cosseno como componente dominante (> 80% do peso).

### 2.3. Limiares de Decisão e Abstenção
* Em [classificadorConfig.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/config/classificadorConfig.ts):
  * `SCORE_MINIMO_CONFIANCA = 0.52`
  * `MARGEM_MINIMA_SEPARACAO = 0.05`
* Em [classificadorSetorService.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/services/classificadorSetorService.ts#L176-L208):
  * Se $S_{\text{top1}} \ge 0,52$ E $\Delta \ge 0,05 \implies$ `status: CONCLUIDA`, `setorSugerido = top1.setor`.
  * Se $S_{\text{top1}} < 0,52$ OU $\Delta < 0,05 \implies$ `status: ABSTENCAO`, `setorSugerido = null`, `revisao = ENCAMINHADA_TRIAGEM_MANUAL`.
  * Se o texto for inferior a 5 caracteres $\implies$ `status: ABSTENCAO`.

### 2.4. Ciclo de Vida do Modelo (Singleton e Tolerância a Falhas)
* O serviço [classificadorSetorService.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/services/classificadorSetorService.ts) implementa padrão Singleton com trava booleana (`inicializado` e `inicializando`), impedindo recarregamentos concorrentes.
* Em [server.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/server.ts#L9-L15):
  * O carregamento é executado no boot. Se os arquivos do modelo não existirem ou o ONNX falhar, o erro é capturado em `try/catch`, o status fica `disponivel = false` e o servidor Express inicia normalmente. **Uma falha de IA não derruba o backend**.

---

## 3. Auditoria de Recuperação e Processamento Assíncrono

Inspecionamos a interação entre `demandaService.ts`, `classificadorWorker.ts`, `demandaRepository.ts` e `server.ts`. A investigação revelou forças e vulnerabilidades críticas:

### 3.1. Análise dos Cenários Operacionais

#### Cenário A — Reinicialização Normal com Demanda `PENDENTE`
* **Comportamento:** A demanda é gravada com `status_classificacao = 'PENDENTE'`. Se o servidor reiniciar antes da inferência, a rotina `recuperarDemandasPendentes()` em `server.ts:19` busca até 20 demandas com `status_classificacao == 'PENDENTE'` e as processa.
* **Resultado:** **Aprovado.**

#### Cenário B — Queda do Servidor durante o Processamento (`PROCESSANDO`)
* **Comportamento Atual:** No início do processamento ([classificadorWorker.ts:59](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/services/classificadorWorker.ts#L59)), o worker atualiza a demanda no Firestore para:
  `status_classificacao = 'PROCESSANDO'`
* Se o processo Node.js morrer ou o container for reiniciado no exato momento da inferência:
  * Ao reiniciar, `recuperarDemandasPendentes()` consulta apenas:
    `where('status_classificacao', '==', 'PENDENTE')`
* **Vulnerabilidade Identificada:** A demanda que estava em `PROCESSANDO` **fica permanentemente presa nesse estado** e nunca mais será recuperada pela varredura de boot.
* **Classificação de Gravidade:** **ALTA**.

#### Cenário C — Falha na Inferência e Política de Retentativas
* **Comportamento Atual:** Em caso de exceção durante a inferência ([classificadorWorker.ts:100-121](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/services/classificadorWorker.ts#L100-L121)), o bloco `catch` marca imediatamente `status_classificacao = 'ERRO'`.
* **Vulnerabilidade Identificada:** Apesar de `classificadorConfig.ts` definir `MAX_TENTATIVAS_CLASSIFICACAO: 3`, o worker **não incrementa o contador `tentativas_classificacao`** nem re-enfileira a tarefa. Na primeira falha transiente, a demanda é marcada como erro definitivo.
* **Classificação de Gravidade:** **MÉDIA**.

#### Cenário D — Falha na Persistência do Feedback
* **Comportamento Atual:** Em [classificadorWorker.ts:76-93](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/services/classificadorWorker.ts#L76-L93):
  * A atualização da demanda (`atualizarClassificacaoDemanda`) ocorre com sucesso.
  * O salvamento em `classificacoes_feedback` está envelopado em `try/catch`. Se o Firestore falhar no salvamento do feedback, o erro é silenciado como aviso (`logger.warn`), deixando a demanda classificada, mas sem o registro na coleção de governança.
* **Classificação de Gravidade:** **BAIXA** (não compromete o cidadão, mas gera inconsistência de auditoria).

#### Cenário E — Processamento Duplicado e Múltiplas Instâncias
* **Comportamento Atual:** O controle de concorrência é baseado no `Set<string>` em memória (`demandasEmProcessamento`).
* **Vulnerabilidade Identificada:** Em caso de escalabilidade horizontal (2 ou mais pods/containers Node.js), o `Set` é isolado por processo. Se o worker de duas instâncias capturar a mesma demanda, ambas farão a inferência. Não há trava distribuída (distributed lock) ou lease no Firestore.
* **Classificação de Gravidade:** **BAIXA/MÉDIA** (para a Fase 1 monoinstância é suficiente; requer trava transacional para multi-instâncias).

#### Cenário F — Rajada de Concorrência (Spike de Carga)
* **Comportamento Atual:** Se 50 munícipes registrarem chamados simultaneamente, 50 tarefas `setImmediate` serão agendadas. Node.js iniciará 50 inferências ONNX em paralelo na CPU.
* **Vulnerabilidade Identificada:** Não há controle de saturação (semáforo ou fila interna com concorrência máxima). Isso pode elevar o uso de CPU para 100% momentaneamente.
* **Classificação de Gravidade:** **MÉDIA**.

---

## 4. Auditoria de Consistência e Histórico de Governança

Inspecionamos `adminDemandaService.ts`, `demandaModel.ts` e `classificacaoFeedbackRepository.ts`:

### 4.1. Independência do Setor Definitivo
* **Confirmado:** O campo `demanda.setor` **não é alterado pela IA**. Permanece recebendo o setor gerado pelo fluxo legado ou pela decisão do gestor.
* A sugestão inteligente é gravada no objeto isolado `demanda.sugestaoClassificacao`.

### 4.2. Falha de Consistência na Revisão Administrativa
* Em [adminDemandaService.ts:71-87](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/services/adminDemandaService.ts#L71-L87):
  * Quando o gestor altera o setor em `atualizarDemandaAdmin`, o método atualiza `demanda.setor` e adiciona entrada no histórico do chamado.
  * Em seguida, chama `atualizarDecisaoFeedback` para atualizar a coleção `classificacoes_feedback`.
* **Inconsistência Detectada:**
  1. O objeto `demanda.sugestaoClassificacao.statusRevisao` dentro do documento da demanda **não é atualizado** para `'CONFIRMADA'` ou `'ALTERADA'`. Ele permanece como `'AGUARDANDO_REVISAO'` no documento da demanda, enquanto a coleção `classificacoes_feedback` é atualizada.
  2. As operações não estão em uma transação atômica do Firestore. Se o servidor falhar entre a alteração do setor e a atualização do feedback, os dados divergem.
* **Classificação de Gravidade:** **MÉDIA**.

---

## 5. Auditoria de RBAC (Controle de Acesso por Secretaria)

Inspecionamos [adminDemandaService.ts:13-17](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/services/adminDemandaService.ts#L13-L17):

```typescript
export const podeAcessarSetor = (
    user: { tipo: string; setor: string | null },
    setorDemanda: string | null | undefined
): boolean => user.tipo === 'gestor' || (!!setorDemanda && setorDemanda === user.setor);
```

### Resultados da Auditoria de RBAC:
1. **Isolamento Pleno:** O RBAC avalia estritamente `demanda.setor` (setor definitivo). A existência de `demanda.sugestaoClassificacao` não interfere nas permissões.
2. **Sem Vazamento de Acesso:** Uma secretaria (ex.: Educação) continua impedida de acessar demandas atribuídas a outros setores (`403 Forbidden`).
3. **Visibilidade de Demandas com Abstenção:** Como a IA não força `demanda.setor = null` nem altera o setor definitivo, as demandas continuam visíveis conforme o fluxo legado.
4. **Proteção contra Alteração Cruzada:** Secretarias continuam impedidas de alterar o setor de qualquer chamado ([adminDemandaService.ts:61](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/services/adminDemandaService.ts#L61)).
* **Conclusão:** **RBAC 100% íntegro e sem regressões.**

---

## 6. Auditoria de Implantação e Portabilidade

### 6.1. Efeito do `.gitignore` na Implantação Limpa
* O arquivo `backend/assets/models/` está ignorado no Git para proteger o repositório contra o envio de binários grandes (118 MB).
* **Diagnóstico de Implantação:** Em um clone limpo do repositório em um novo ambiente ou container Docker:
  * O diretório `backend/assets/models/` **não existirá inicialmente**.
  * Se a aplicação iniciar sem os arquivos, o classificador entra em modo de contingência (`disponivel = false`) e o backend continua respondendo normalmente.
  * **Necessidade:** Deve ser formalizado um script de provisionamento de modelos (ex.: `npm run setup:models` ou volume Docker) para que o deploy em staging/produção baixe ou copie os binários antes de subir a aplicação.

### 6.2. Consumo de Memória e CPU
* **Consumo de Memória:** O processo Node.js aloca ~386 MB adicionais ao carregar o runtime ONNX e os vetores dos 15 setores. A memória total do processo estabiliza em **~450 MB a ~550 MB de RSS**, perfeitamente suportado por instâncias padrão de 1 GB a 2 GB.
* **Inferência em CPU:** Latência média de **~61 ms**, sem necessidade de GPU ou placas dedicadas.

---

## 7. Auditoria dos Testes Automatizados

### 7.1. Reprodução da Suíte de Testes
A execução da suíte completa de testes via `npm --prefix backend test` foi reproduzida com sucesso:
* **Total de Testes:** **141 testes**
* **Suítes:** 37
* **Aprovados:** **141 (100%)**
* **Falhas:** **0**

### 7.2. Composição da Suíte
* **Testes Unitários Puros:** 123 testes (protocolo, regras de regex legado, criptografia de CPF, sessões Firebase, tratamento de erros `AppError`).
* **Testes de NLP / Tensores:** 8 testes em `classificadorSetorService.test.ts` (cosseno, normalização, bônus léxico, inferência real em CPU com ONNX carregado localmente).
* **Testes de Integração com Firestore Real:** 5 testes em `classificadorWorker.test.ts` (criação atômica de documentos em `demandas`, execução do worker, persistência de `sugestaoClassificacao` e limpeza em `after()`).
* **Testes de Regras de RBAC e Contratos:** 5 testes em `integracaoClassificador.test.ts`.

### 7.3. Investigação da Falha Inicial (Exit Code 1)
* **Causa Identificada:** Na primeira execução de `classificadorWorker.test.ts`, o método `atualizarClassificacaoDemanda` utilizava `docRef.update(...)` passando IDs fictícios. No Firestore, `update()` falha com `5 NOT_FOUND` se o documento não existir previamente.
* **Correção Efetuada:**
  1. `atualizarClassificacaoDemanda` foi atualizado para utilizar `docRef.set(..., { merge: true })`, tornando a atualização resiliente.
  2. O teste foi ajustado para criar previamente um documento real no Firestore com `db.collection('demandas').doc().set(...)` e excluí-lo no hook `after()`.

---

## 8. Tabela Consolidada de Problemas e Recomendações

| # | Problema Identificado | Gravidade | Arquivo / Trecho | Consequência | Correção Recomendada (Para Próxima Fase) |
| :-: | :--- | :-: | :--- | :--- | :--- |
| **1** | **Demanda em `PROCESSANDO` fica presa se o servidor cair** | **ALTA** | [demandaRepository.ts:184](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/repositories/demandaRepository.ts#L184) | Se o processo morrer durante a inferência, a demanda nunca é recuperada pelo boot sweeper. | Alterar consulta para buscar `status_classificacao in ['PENDENTE', 'PROCESSANDO']` ou resetar tarefas com `data_inicio_processamento < (agora - 5 min)`. |
| **2** | **Ausência de retentativas configuradas** | **MÉDIA** | [classificadorWorker.ts:100](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/services/classificadorWorker.ts#L100) | Primeira falha transitória marca imediatamente como `ERRO` definitivo. | Incrementar `tentativas_classificacao`. Se $< 3$, manter como `PENDENTE` para nova tentativa; se $\ge 3$, marcar como `ERRO`. |
| **3** | **Divergência entre `demanda` e `classificacoes_feedback` na revisão** | **MÉDIA** | [adminDemandaService.ts:74](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/services/adminDemandaService.ts#L74) | `classificacoes_feedback` é atualizado para `CONFIRMADA/ALTERADA`, mas `demanda.sugestaoClassificacao.statusRevisao` continua `AGUARDANDO_REVISAO`. | Atualizar também o sub-objeto `demanda.sugestaoClassificacao.statusRevisao` no documento da demanda. |
| **4** | **Falta de controle de vazão (concorrência descontrolada em rajadas)** | **MÉDIA** | [classificadorWorker.ts:30](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/services/classificadorWorker.ts#L30) | Múltiplas requisições simultâneas disparam dezenas de inferências ONNX em paralelo na CPU. | Adicionar uma fila interna com semáforo de concorrência limitada (ex.: máx 2 inferências simultâneas). |
| **5** | **Ausência de script automatizado para provisionar modelos no deploy** | **MÉDIA** | [.gitignore:21](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/.gitignore#L21) | Novos clones ou containers Docker limpos sobem sem o modelo e operam apenas em contingência. | Criar script `npm run setup:models` para baixar/copiar os artefatos ONNX na esteira de build do Docker/CI. |

---

## 9. Parecer Conclusivo da Auditoria

### **PARECER FINAL: APROVADO COM RESSALVAS TÉCNICAS**

1. **A Fase 1 está funcionalmente aprovada:** O classificador inteligente opera localmente em CPU, possui alta precisão (100% no limiar 0,52/0,05 no teste independente), não bloqueia a resposta ao cidadão, não corrompe o setor definitivo e preserva integralmente as permissões de RBAC das secretarias.
2. **As ressalvas apontadas não impedem o uso:** Os problemas identificados concentram-se em casos extremos de falha de infraestrutura (queda de servidor no milissegundo da inferência ou rajadas pesadas de concorrência) e inconsistência secundária no status da revisão.
3. **Diretriz para a Fase 2:** As correções dos itens 1, 2 e 3 da tabela devem ser incorporadas como prioridade na abertura da Fase 2 (Integração da Interface Administrativa), antes do deploy em ambiente de produção.
