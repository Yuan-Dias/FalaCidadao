# RELATÓRIO TÉCNICO E DE AUDITORIA — MISSÃO 19
## Remoção do Caça-Palavras Legado e Reestruturação da Triagem de Setores

**Projeto:** Fala Cidadão  
**Papel:** Engenheiro de Software Sênior / Arquiteto de Sistemas / Engenheiro de Machine Learning  
**Data:** 28 de Novembro de 2026  
**Status:** CONCLUÍDO COM SUCESSO (Homologado para Apresentação)

---

## 1. Resumo Executivo

A Missão 19 solucionou a falha arquitetural e comportamental que causava a pré-atribuição prematura e inconsistente de órgãos municipais no cadastro de manifestações do Fala Cidadão. 

Antes desta intervenção, o sistema mantinha em segundo plano um serviço legado baseado em expressões regulares estáticas (`sugestaoSetorService.ts`), denominado **Caça-palavras**, que executava no momento da criação da demanda e preenchia de forma imediata e definitiva o campo `demanda.setor`. Esse mecanismo gerava graves anomalias operacionais, tais como demandas com abstenção técnica da inteligência artificial aparecendo com secretarias já atribuídas (ex.: Protocolo `2026000157`, onde o relato de "Queda de árvore" recebeu similaridade semântica 0,415, resultando em abstenção da IA, mas exibia "Meio Ambiente" como responsável).

### Mudanças Realizadas:
1. **Eliminação Integral do Caça-palavras:** Remoção de `backend/src/services/sugestaoSetorService.ts` e seus testes correspondentes.
2. **Ciclo de Vida Limpo na Criação (`demandaService.ts`):** Todas as novas demandas são registradas com `setor: null` e `status_classificacao: 'PENDENTE'`. Nenhuma expressão regular é executada.
3. **IA Semântica MaxSim Exclusivamente como Suporte à Decisão:** O motor MaxSim em CPU (MiniLM ONNX quantizado) atua de forma estritamente assíncrona, gravando apenas recomendações técnicas (`sugestaoClassificacao`), sem jamais usurpar a autoridade decisória nem escrever no campo `demanda.setor`.
4. **Alinhamento dos Frontends (Prefeitura e Cidadão):**
   - No **Portal da Prefeitura (`Demandas_gestor.tsx`)**: O detalhamento e a listagem agora distinguem com clareza o *Setor Definitivo* (quando validado pelo gestor) dos estados transitórios (*Aguardando triagem automática*, *Triagem automática em andamento*, *Setor não definido — aguardando triagem manual* e *Setor sugerido pela IA — aguardando confirmação*). Um novo filtro `SEM_SETOR` foi introduzido para permitir que o ouvidor/gestor liste prontamente manifestações pendentes de triagem.
   - No **Portal do Cidadão (`HomeDemandas.tsx`)**: Manifestações recém-criadas ou não despachadas exibem amigavelmente `"Setor: Aguardando triagem"`, sem vazamento de métricas internas (score, margem) ou nomes precipitados de secretarias.
5. **Garantia de Isolamento e Segurança (RBAC):** Secretarias municipais têm acesso bloqueado a demandas cujo `setor` seja `null`. Apenas o Ouvidor Geral / Gestor tem permissão para realizar o encaminhamento definitivo de uma demanda sem setor.

---

## 2. Análise Causa-Raiz do Caso Concreto (Protocolo 2026000157)

### Contexto Observado
* **Protocolo:** `2026000157`
* **Descrição:** `"Queda de árvore"`
* **Dados apresentados em tela:**
  * Setor responsável: Meio Ambiente
  * Triagem: Manual requerida
  * Maior similaridade: 0,415
  * Limiar mínimo exigido: 0,520

### Análise da Sequência Temporal e Falha de Concorrência
1. **Criação da Demanda (`registrarDemanda` em `demandaService.ts`):**
   * Ao receber a manifestação do cidadão, a função chamava sincronicamente `sugerirSetor(descricao)`.
   * Dentro de `sugestaoSetorService.ts`, o bloco de expressões regulares continha:
     ```ts
     if (/(arvore|poda|vegetacao|praca|jardim|parque)/i.test(d)) return 'Meio Ambiente';
     ```
   * Como a palavra `"árvore"` correspondia ao regex, a função retornava imediatamente `'Meio Ambiente'`.
   * Esse valor era gravado diretamente em `novaDemanda.setor = 'Meio Ambiente'` no Firestore.
2. **Enfileiramento no Worker Assíncrono (`classificadorWorker.ts`):**
   * A demanda era enfileirada para avaliação semântica pelo modelo local MiniLM.
   * O classificador calculava a similaridade do vetor de `"Queda de árvore"` contra o catálogo semântico oficial dos 15 setores.
   * O maior score obtido foi **0,415** (para Meio Ambiente), com Defesa Civil em segundo lugar com **0,403** (margem de 0,012).
   * Como o score 0,415 está abaixo do limiar operacional calibrado de **0,520**, o classificador acionou a regra matemática de segurança: **ABSTENÇÃO ATIVA**.
   * O worker gravou:
     ```json
     {
       "status_classificacao": "ABSTENCAO",
       "sugestaoClassificacao": {
         "setorSugerido": null,
         "score": 0.415,
         "margem": 0.012,
         "statusRevisao": "encaminhada_triagem_manual"
       }
     }
     ```
3. **Preservação do Setor Definitivo pelo Worker:**
   * Em conformidade com o princípio de governança implementado nas Missões 2 a 5, o worker nunca sobrescreve `demanda.setor` em abstenções.
   * Consequentemente, o valor espúrio `'Meio Ambiente'` (atribuído pelo caça-palavras) permaneceu no documento.
4. **Inconsistência Visual na Interface do Gestor:**
   * A interface renderizava o `CardSugestaoClassificador`, que exibia o badge "Triagem Manual Requerida" (score 0,415 < 0,520).
   * Concomitantemente, o painel de "Informações Gerais" lia `selecionada.setor` e exibia `"Setor responsável: Meio Ambiente"`.
   * **Conclusão:** A IA agiu com precisão técnica ao se abster diante de um termo ambíguo ("queda de árvore" envolve risco à integridade física/Defesa Civil vs manejo de espécime vegetal/Meio Ambiente), mas o mecanismo legado de expressões regulares havia pré-atribuído o setor de maneira cega e precipitada.

---

## 3. Inventário de Alterações no Backend

### A. Modificações em `backend/src/services/demandaService.ts`
* **Import removido (Linha 14):**
  ```ts
  // REMOVIDO: import { sugerirSetor } from "./sugestaoSetorService.js";
  ```
* **Chamada síncrona eliminada (Linha 33):**
  ```ts
  // REMOVIDO: const setorSugerido = sugerirSetor(descricao);
  ```
* **Atribuição no objeto `novaDemanda` (Linha 64):**
  ```ts
  // ANTES:
  setor: setorSugerido,
  // DEPOIS:
  setor: null,
  ```

### B. Remoção de Arquivos Legados
* `backend/src/services/sugestaoSetorService.ts`: **Excluído do repositório via `git rm`**.
* `backend/test/services/sugestaoSetorService.test.ts`: **Excluído do repositório via `git rm`**.

### C. Atualização no Repositório Administrativo (`adminDemandaRepository.ts`)
* Suporte explícito para busca de demandas sem setor (`setor: null`):
  ```ts
  // ANTES: if (filtros?.setor) query = query.where('setor', '==', filtros.setor);
  // DEPOIS:
  if (filtros?.setor !== undefined) query = query.where('setor', '==', filtros.setor);
  ```

### D. Atualização no Controller Administrativo (`adminDemandaController.ts`)
* Mapeamento do parâmetro `setor=SEM_SETOR` para busca filtrada por `setor: null` no Firestore para o perfil gestor.
* Validação estrita do payload no endpoint `PATCH /api/admin/demandas/:id` contra o catálogo canônico `SETORES_MUNICIPAIS` de `@falacidadao/shared`.

---

## 4. Fluxo Completo do Ciclo de Vida da Demanda

```mermaid
sequenceDiagram
    autonumber
    actor C as Cidadão
    participant API as Backend (demandaService)
    participant DB as Firestore (demandas)
    participant W as ClassificadorWorker (MaxSim ONNX)
    actor G as Gestor / Ouvidoria
    actor S as Secretaria Setorial

    C->>API: Registra manifestação (descrição, fotos, localização)
    Note over API: Validação de segurança, CPF cifrado e reserva de storage
    API->>DB: Salva Demanda com setor = NULL e status_classificacao = PENDENTE
    API->>W: Enfileira demanda para análise semântica
    API-->>C: Protocolo emitido ("Setor: Aguardando triagem")

    par Avaliação Semântica Assíncrona
        W->>W: Vetorização all-MiniLM-L6-v2 + MaxSim (15 Fichas)
        alt Similaridade >= 0.52 e Margem >= 0.05
            W->>DB: Grava sugestaoClassificacao (setorSugerido = "Saúde", statusRevisao = aguardando_revisao)
            Note over W,DB: setor definitivo permanece NULL
        else Similaridade < 0.52 ou Margem < 0.05
            W->>DB: Grava ABSTENCAO (setorSugerido = NULL, statusRevisao = encaminhada_triagem_manual)
            Note over W,DB: setor definitivo permanece NULL
        end
    end

    opt Acesso Prematuro por Secretaria Setorial
        S->>API: GET /api/admin/demandas/:id (demanda sem setor)
        API-->>S: 403 Forbidden (RBAC: Apenas Gestor acessa demandas sem setor)
    end

    G->>API: Visualiza painel de triagem da Ouvidoria
    alt Caso Sugestão Concluída
        G->>API: Clica em "Confirmar Setor Sugerido" (ou seleciona outro)
    else Caso Abstenção da IA
        G->>API: Seleciona setor no dropdown administrativo
    end
    API->>DB: Atualiza atomicamente demanda.setor = SetorDefinitivo e auditoria feedback
    
    Note over DB,S: Agora a Secretaria tem acesso autorizado à demanda
    S->>API: Consulta demanda atribuída à sua secretaria
    API-->>S: 200 OK (Acesso autorizado com dados operacionais)
```

---

## 5. Impacto no Classificador MaxSim

1. **Intocabilidade do Motor de IA:** O algoritmo semântico MaxSim, a quantização INT8 do modelo all-MiniLM-L6-v2, o cálculo de cosseno, os limiares operacionais (`limiarScore = 0.520`, `margemMinima = 0.050`), os pesos temáticos e as 15 Fichas Semânticas de Atribuição foram **integralmente preservados**.
2. **Separação Arquitetural Rígida:**
   - `demanda.setor`: **Setor Definitivo / Autoridade Administrativa** (apenas o Gestor ou Ouvidor Geral pode escrever).
   - `demanda.sugestaoClassificacao`: **Recomendação Técnica Informativa** (gravada exclusivamente pelo worker de ML).
3. **Sem Efeito Colateral de Sobrescrita:** Em nenhuma hipótese de abstenção ou erro o classificador apaga ou altera o setor definitivo.

---

## 6. Atualizações no Frontend da Prefeitura

No painel de gestão de demandas (`frontend/prefeitura/src/pages/Demandas_gestor.tsx`):

### A. Detalhes da Demanda (Campo "Setor responsável")
Criada a função `renderTextoSetorResponsavel()` para expressar com precisão o estado real:
* **`demanda.setor != null`:** Exibe em destaque o nome do setor oficial definitivo.
* **`demanda.setor == null` & `status_classificacao == 'PENDENTE'`:** Exibe badge sutil âmbar `"Aguardando triagem automática"`.
* **`demanda.setor == null` & `status_classificacao == 'PROCESSANDO'`:** Exibe badge azul pulsante `"Triagem automática em andamento"`.
* **`demanda.setor == null` & `status_classificacao == 'ABSTENCAO'` (ou `encaminhada_triagem_manual`):** Exibe badge destacado em tom âmbar/alerta `"Setor não definido — aguardando triagem manual"`.
* **`demanda.setor == null` & `status_classificacao == 'CONCLUIDA'` com sugestão:** Exibe `"Setor sugerido pela IA: [Setor] — aguardando confirmação"`.

### B. Listagem de Demandas (Cards do Menu Lateral)
* Demandas com setor definitivo exibem badge com o nome do órgão e marcador de status da revisão (`✓ Confirmado` ou `⇄ Redefinido`).
* Demandas recém-abertas sem setor exibem badge `"Aguardando triagem"`.
* Demandas em processamento exibem `"Triagem em andamento"`.
* Demandas com abstenção técnica exibem `"Triagem manual requerida"`.

### C. Filtro Administrativo por Setor
* Incluída a opção canônica `<option value="SEM_SETOR">Sem setor definido / Pendentes</option>`. O gestor pode filtrar imediatamente apenas as demandas que exigem triagem da Ouvidoria Geral.

### D. Ação do Botão "Confirmar Setor Sugerido"
* O componente `CardSugestaoClassificador.tsx` invoca o callback `onConfirmarSugestao`, disparando `PATCH /api/admin/demandas/:id` com `{ setor: setorSugerido }`.
* A resposta do backend persiste atomicamente o setor definitivo, grava o histórico de auditoria e atualiza o estado em tela para `Encaminhamento Confirmado`.

---

## 7. Atualizações no Frontend do Cidadão

No portal de consulta do munícipe (`frontend/cidadao/src/pages/HomeDemandas.tsx`):
* **Com Setor Definido:** Exibe o card com o setor de destino (ex.: `Setor Responsável: Iluminação Pública`).
* **Sem Setor Definido (`setor: null`):** Exibe de forma transparente e amigável:
  ```tsx
  <span className="text-[12px] font-bold text-[#0B2341]">Setor Responsável:</span>
  <span className="text-[12px] font-medium text-slate-500 italic">Aguardando triagem</span>
  ```
* **Isolamento de Dados Internos:** O cidadão não é exposto a detalhes matemáticos de IA (scores brutos, distâncias euclidianas, alternativas secundárias de menor probabilidade). A comunicação é objetiva e focada na prestação do serviço público.

---

## 8. Segurança e Acesso por Setor (RBAC)

A política de controle de acesso por papel baseada em setor (`podeAcessarSetor`) foi formalmente validada:

```ts
export const podeAcessarSetor = (
    user: { tipo: string; setor: string | null },
    setorDemanda: string | null | undefined
): boolean => user.tipo === 'gestor' || (!!setorDemanda && setorDemanda === user.setor);
```

### Regras Auditadas:
1. **Gestor Geral:** Tem acesso irrestrito a todas as demandas, inclusive àquelas cujo campo `setor` é `null`. É quem possui competência funcional para despachar manifestações não triadas.
2. **Secretarias Setoriais:**
   - Somente visualizam e editam demandas cujo campo `setor` seja idêntico ao seu setor de lotação (`demanda.setor === user.setor`).
   - Se `demanda.setor === null`, a expressão `!!setorDemanda` é avaliada como `false`. O acesso é sumariamente negado com HTTP 403 Forbidden.
   - Nenhuma secretaria setorial tem acesso a manifestações em triagem inicial, eliminando o risco de vazamento de informações preliminares ou intervenção indevida entre secretarias concorrentes.
3. **Exclusividade de Encaminhamento:** Tentativas de requisição a `PATCH /api/admin/demandas/:id` informando o campo `setor` por usuários cujo perfil não seja `gestor` são bloqueadas pelo backend com HTTP 403 Forbidden (`"Somente o gestor pode encaminhar demandas para outro setor."`).

---

## 9. Plano de Tratamento de Demandas Existentes (Legacy Data)

Conforme as regras operacionais da missão, **nenhuma alteração destrutiva ou migração em lote foi executada no banco de dados de produção**.

Para fins de governança e saneamento futuro da base histórica:
1. **Identificação de Demandas Afetadas pelo Caça-palavras:**
   Demandas elegíveis para revisão são aquelas que atendem aos seguintes critérios simultâneos:
   - `status_classificacao == 'ABSTENCAO'` ou `status_classificacao == 'PENDENTE'`.
   - `setor != null` (setor atribuído indevidamente pelo regex na criação).
   - Ausência de documento correspondente em `classificacoes_feedback` com `statusRevisao in ['confirmada', 'alterada']` (o que indica que nenhum gestor humano ratificou o setor).
2. **Procedimento Recomendado para a Ouvidoria:**
   - Disponibilizar na interface da Prefeitura a lista filtrada dessas demandas legadas para que o gestor examine e confirme ou redirecione o órgão competente.
   - Não é recomendada a execução de um script cego que atribua `setor = null` em lote para demandas já concluídas ou em atendimento avançado pelas secretarias, pois isso interromperia o fluxo de trabalho das equipes em campo.

---

## 10. Matriz de Rastreabilidade e Resultados de Testes

### A. Testes Unitários e de Integração Dedicados
Criado o arquivo `backend/test/services/triagemSemCacaPalavras.test.ts` com 6 suítes cobrindo exaustivamente o ciclo sem caça-palavras:

| # | Caso de Teste | Comportamento Verificado | Resultado |
|---|---|---|:---:|
| 1 | Criação de demanda | `registrarDemanda` cria com `setor: null` e `status_classificacao: PENDENTE` | **PASS** |
| 2 | Imunidade a Regex | Frases clássicas de caça-palavras não sofrem pré-atribuição de setor | **PASS** |
| 3 | RBAC em demandas sem setor | Gestor acessa; secretarias são bloqueadas | **PASS** |
| 4 | Abstenção da IA | Worker de ML em abstenção preserva estritamente `setor: null` | **PASS** |
| 5 | Despacho pelo Gestor | Gestor encaminha demanda para Defesa Civil; auditoria atômica gerada | **PASS** |
| 6 | Bloqueio a Secretarias | Tentativa de secretaria definir setor é rejeitada com 403 | **PASS** |

### B. Execução Integral da Suíte de Testes do Backend
* **Comando executado:** `npm --prefix backend test` (`tsx --test test/**/*.test.ts`)
* **Total de testes executados:** **274 testes** em 70 suítes
* **Passou:** **274 (100%)**
* **Falhas:** **0**
* **Cancelados / Ignorados:** **0**
* **Duração total:** ~46 segundos

### C. Build e Validação de Tipagem de Todos os Workspaces
* **Backend:** `tsc -p ../shared && tsc` — **Compilação bem-sucedida (Exit Code 0)**.
* **Frontend Prefeitura:** `tsc -b && vite build` — **Compilação e empacotamento bem-sucedidos (Exit Code 0)**.
* **Frontend Cidadão:** `tsc -b && vite build` — **Compilação e empacotamento bem-sucedidos (Exit Code 0)**.

---

## 11. Verificação de Integridade do Repositório Git

### Status dos Arquivos (`git status --short`)
```text
 M backend/src/controllers/adminDemandaController.ts
 M backend/src/repositories/adminDemandaRepository.ts
 M backend/src/services/demandaService.ts
D  backend/src/services/sugestaoSetorService.ts
D  backend/test/services/sugestaoSetorService.test.ts
 M backend/test/services/workerIndependente.test.ts
 M frontend/cidadao/src/pages/HomeDemandas.tsx
 M frontend/prefeitura/src/pages/Demandas_gestor.tsx
?? backend/test/services/triagemSemCacaPalavras.test.ts
?? docs/auditorias/classificador/RELATORIO_MISSAO_19_REMOCAO_CACA_PALAVRAS.md
```

### Verificação de Formatação e Whitespace
* Executado `git diff --check`: nenhum erro de whitespace detectado.
* **Compromisso de Preservação:** **NENHUM commit e NENHUM push foi realizado**, mantendo o estado de trabalho pronto para auditoria pelo usuário.

---

## 12. Conclusão e Parecer Técnico

A anomalia reportada no Protocolo `2026000157` foi completamente diagnosticada e erradicada na raiz.

O Fala Cidadão opera agora com um fluxo cristalino de triagem e governança:
1. **O Cidadão registra:** A demanda nasce neutra (`setor: null`).
2. **A IA assessora:** O motor local all-MiniLM-L6-v2 avalia a similaridade semântica contra as competências oficiais municipais com segurança matemática estrita (MaxSim, score $\ge 0{,}520$, margem $\ge 0{,}050$). Se houver ambiguidade ou baixa confiança, ela se abstém de forma ativa e transparente.
3. **O Gestor decide:** A autoridade administrativa de encaminhamento pertence com exclusividade ao gestor público autorizado. O botão de confirmação e o seletor manual funcionam de forma integrada, alimentando o ciclo de auditoria de feedback.
4. **A Secretaria executa:** O órgão de ponta recebe apenas demandas triadas e chanceladas pela administração municipal.

**O classificador e os painéis web estão homologados e 100% prontos para a apresentação executiva.**
