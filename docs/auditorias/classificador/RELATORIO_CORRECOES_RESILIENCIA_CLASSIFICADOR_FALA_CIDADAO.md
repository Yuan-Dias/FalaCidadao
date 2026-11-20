# RELATÓRIO DE CORREÇÃO DE RESILIÊNCIA, CONSISTÊNCIA E PROVISIONAMENTO
## Classificador Inteligente de Setores — Fala Cidadão

**Data:** 19 de Novembro de 2026  
**Responsável Técnico:** Engenheiro de Software Sênior & Arquiteto de Soluções  
**Status:** Concluído com Sucesso e 100% Testado  
**Referência da Missão:** MISSÃO 05 — Correção de Resiliência, Consistência e Provisionamento  

---

## 1. Resumo Executivo

Na auditoria pós-implementação da Fase 1 (Missão 04), foram identificadas vulnerabilidades operacionais que poderiam comprometer a robustez do classificador inteligente em cenários de falhas de infraestrutura, indisponibilidade temporária de hardware, reinicializações abruptas do servidor (*crashes*), concorrência sob picos de tráfego e provisionamento em ambientes de integração contínua (CI/CD) limpos.

Em estrita conformidade com os requisitos da **Missão 05**, todas as vulnerabilidades foram corrigidas **sem alterar a arquitetura do monólito modular, sem recorrer a filas externas distribuídas (como Redis/RabbitMQ), sem modificar os contratos já estabelecidos e sem alterar os pesos ou a calibração do modelo ONNX local**.

A suíte completa de testes agora conta com **148 testes automatizados aprovados (0 falhas)** e os builds de produção do backend e de ambos os frontends (`frontend/cidadao` e `frontend/prefeitura`) foram concluídos com sucesso.

---

## 2. Diagnóstico e Correções Implementadas

### 2.1. Recuperação de Tarefas Interrompidas em `PROCESSANDO` (Lease Expirado)

* **Problema Identificado:** O método `recuperarDemandasPendentes()` consultava apenas demandas com `status_classificacao == 'PENDENTE'`. Se o processo do Node.js sofresse reinicialização ou crash enquanto uma demanda estava sendo processada, seu status permanecia perpetuamente como `PROCESSANDO`, tornando-se uma tarefa órfã invisível à rotina de recuperação.
* **Solução Implementada:**
  - Adicionado o parâmetro `TIMEOUT_LEASE_PROCESSAMENTO_MS = 300_000` (5 minutos) em `CLASSIFICADOR_CONFIG`.
  - Em `backend/src/repositories/demandaRepository.ts`, a função `buscarDemandasPendentesClassificacao` foi refatorada para recuperar tanto demandas com status `PENDENTE` quanto demandas com status `PROCESSANDO` cujo início de processamento (`data_inicio_processamento`) seja anterior a 5 minutos (ou nulo).
  - Implementado fallback resiliente caso o operador unificado `in` ou índices compostos encontrem restrições no Firestore, garantindo disponibilidade máxima.

### 2.2. Política Efetiva de Retentativas com Backoff Exponencial

* **Problema Identificado:** O limite `MAX_TENTATIVAS_CLASSIFICACAO = 3` constava na configuração, porém no `classificadorWorker.ts` qualquer exceção não tratada marcava a demanda sumariamente como `ERRO` na primeira falha, sem registrar retentativas nem aplicar intervalos progressivos de espera.
* **Solução Implementada:**
  - O método `processarDemanda` agora rastreia e incrementa o campo `tentativas_classificacao` a cada execução.
  - Caso ocorra falha de inferência/runtime e `proximaTentativa < MAX_TENTATIVAS_CLASSIFICACAO`:
    1. O documento no Firestore é atualizado com status `PENDENTE`, registrando `tentativas_classificacao` e `erro_classificacao`, e o lease `data_inicio_processamento` é liberado (`null`).
    2. Um reagendamento assíncrono é disparado com *backoff exponencial* ($1000 \times 2^{\text{tentativa}-1}$ ms).
  - Caso atinja o teto de 3 tentativas:
    1. O status transiciona de forma definitiva para `ERRO`.
    2. O status de revisão é marcado como `ENCAMINHADA_TRIAGEM_MANUAL`.
    3. Metadados de auditoria e a mensagem de erro são preservados no histórico.

### 2.3. Consistência entre a Demanda e o Histórico de Feedback Administrativo

* **Problema Identificado:** No serviço `adminDemandaService.ts`, ao atualizar o setor de uma demanda (`atualizarDemandaAdmin`), a coleção `classificacoes_feedback` recebia a atualização da decisão administrativa (`CONFIRMADA` ou `ALTERADA`), mas o subobjeto `sugestaoClassificacao` no documento principal da demanda permanecia com `statusRevisao: 'AGUARDANDO_REVISAO'`, gerando divergência de estado entre as coleções.
* **Solução Implementada:**
  - Em `adminDemandaService.ts`, antes do envio do batch transacional, o serviço avalia se o setor atribuído coincide com `sugestaoClassificacao.setorSugerido`:
    - Se coincidente: `statusRevisao = CONFIRMADA`.
    - Se divergente: `statusRevisao = ALTERADA`.
  - O subobjeto `sugestaoClassificacao` é atualizado no documento da demanda atômica e simultaneamente no batch de histórico via `adminDemandaRepository.ts`.
  - A coleção `classificacoes_feedback` é sincronizada com a mesma decisão, operador (`user.email`) e data/hora.

### 2.4. Integridade das Atualizações no Firestore e Sanitização de Valores

* **Problema Identificado:** 
  1. A função `atualizarClassificacaoDemanda` utilizava `docRef.set(..., { merge: true })`, o que criava documentos parciais "fantasmas" (sem protocolo, sem descrição, sem CPF) caso um ID inexistente fosse informado.
  2. O driver oficial do Firestore (`@google-cloud/firestore` / `firebase-admin`) rejeita propriedades com valor `undefined`, disparando erro fatal de runtime.
* **Solução Implementada:**
  - `atualizarClassificacaoDemanda` agora verifica expressamente a existência prévia do documento (`const snap = await docRef.get()`). Se inexistente, lança `AppError(..., 404)`, impedindo a criação de registros órfãos.
  - Sanitização de payload: todas as chaves com valor `undefined` são filtradas antes da chamada a `docRef.update()`. Campos que devem ser anulados explicitamente (como `erro_classificacao` após sucesso ou `data_inicio_processamento` após reagendamento) recebem `null`.

### 2.5. Controle de Concorrência e Throttle de CPU para Inferências de ML

* **Problema Identificado:** O enfileiramento via `setImmediate` disparava inferências em paralelo sem limite superior. Sob surtos de requisições concorrentes de cidadãos, múltiplas execuções simultâneas do modelo ONNX poderiam causar sobrecarga de CPU, elevação brusca de latência e degradação geral do servidor.
* **Solução Implementada:**
  - Adicionado o parâmetro `CONCORRENCIA_MAXIMA_INFERENCIA = 2` em `CLASSIFICADOR_CONFIG`.
  - Criado um semáforo assíncrono interno na classe `ClassificadorWorker` (`adquirirSlotConcorrencia`).
  - No máximo 2 inferências de ML executam em paralelo no processo.
  - Demandas adicionais aguardam ordenadamente na fila em memória (`filaEspera`). Conforme um slot é liberado, a próxima tarefa é imediatamente despachada.
  - Métodos de inspeção (`tamanhoFila`, `inferenciasAtivas`) foram expostos para monitoramento e testes.

### 2.6. Script Automatizado de Provisionamento de Modelos (`setup:models`)

* **Problema Identificado:** O diretório `backend/assets/models/` é ignorado no versionamento Git (`.gitignore`). Um checkout limpo em novas máquinas de desenvolvedores ou ambientes de CI/CD resultava na ausência dos pesos do modelo, exigindo intervenção manual.
* **Solução Implementada:**
  - Criado o script `backend/scripts/setupModels.ts`.
  - Registrado o comando `"setup:models": "tsx scripts/setupModels.ts"` em `backend/package.json`.
  - Funcionalidades do provisionador:
    1. Validação estrita de presença e integridade criptográfica SHA-256 e tamanho dos 4 arquivos essenciais:
       - `config.json` (SHA256: `05b570bff786faa5c4604152aa16f19f77ed6dfc31e47dd0f3dd987078693ac7`)
       - `tokenizer.json` (SHA256: `b60b6b43406a48bf3638526314f3d232d97058bc93472ff2de930d43686fa441`)
       - `tokenizer_config.json` (SHA256: `3f5961b9ac86288cccdb97f32fb848d6187c78e1603958c53f3ea1f296b7d8a2`)
       - `onnx/model_quantized.onnx` (SHA256: `66fc00f5f29afcaff34092e1bdd20008ca3918265a82fb9695a551e510cc4ebc`)
    2. Se ausente, busca em caches locais reutilizáveis (ex.: `scratch/poc/`).
    3. Se não encontrado localmente, efetua download resiliente via stream a partir do repositório oficial do HuggingFace (`Xenova/paraphrase-multilingual-MiniLM-L12-v2`).
    4. Revalida o hash SHA-256 após o download antes de concluir com código de saída 0.

---

## 3. Matriz de Evidências dos Testes Automatizados

Execução completa dos testes no diretório `backend`:

```
> backend@1.0.0 test
> tsx --test test/**/*.test.ts

ℹ tests 148
ℹ suites 38
ℹ pass 148
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 43519.7339
```

### Novos Cenários Validados com Sucesso:

| Cenário de Teste | Arquivo de Teste | Resultado |
| :--- | :--- | :--- |
| Rejeição com 404 e proteção contra documento fantasma em `atualizarClassificacaoDemanda` | `classificadorWorker.test.ts` | **Aprovado** |
| Recuperação de tarefas em `PROCESSANDO` com lease expirado e preservação de leases ativos | `classificadorWorker.test.ts` | **Aprovado** |
| Reagendamento resiliente com incremento de tentativa e backoff exponencial em falhas temporárias | `classificadorWorker.test.ts` | **Aprovado** |
| Transição para `ERRO` e triagem manual ao atingir o teto de 3 tentativas | `classificadorWorker.test.ts` | **Aprovado** |
| Controle de concorrência e inspeção de slots do semáforo | `classificadorWorker.test.ts` | **Aprovado** |
| Sincronização do status `CONFIRMADA` na Demanda e no Feedback ao aprovar setor sugerido | `integracaoClassificador.test.ts` | **Aprovado** |
| Sincronização do status `ALTERADA` e preservação do setor sugerido original ao mudar setor | `integracaoClassificador.test.ts` | **Aprovado** |
| Execução idempotente do provisionamento `setup:models` com validação de hashes SHA-256 | `scripts/setupModels.ts` | **Aprovado** |

---

## 4. Verificação de Builds e Ausência de Regressões

1. **Backend (`tsc`):**
   ```
   > backend@1.0.0 build
   > tsc
   (Código de saída: 0 — Sem erros de tipagem)
   ```

2. **Frontend Cidadão (`tsc -b && vite build`):**
   ```
   ✓ built in 1.72s (Código de saída: 0 — 0 erros)
   ```

3. **Frontend Prefeitura (`tsc -b && vite build`):**
   ```
   ✓ built in 8.73s (Código de saída: 0 — 0 erros)
   ```

---

## 5. Conclusão

Todas as 6 metas de resiliência, consistência e provisionamento da **Missão 05** foram plenamente alcançadas. O sistema encontra-se robusto, tolerante a falhas, consistente entre todas as suas coleções de auditoria e governança, e preparado para implantação segura em ambientes limpos de produção e homologação.
