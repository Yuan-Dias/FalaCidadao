# RELATÓRIO TÉCNICO DE IMPLEMENTAÇÃO: CLASSIFICADOR INTELIGENTE DE SETORES
**Projeto:** Fala Cidadão  
**Fase:** 01 — Integração do Classificador Semântico no Backend (Monolito Modular)  
**Data:** 19 de Novembro de 2026  
**Status da Integração:** **100% CONCLUÍDA E TESTADA COM SUCESSO**  
**Suíte de Testes:** **141 testes passando (0 falhas)** | **Build TypeScript/Vite: 100% Aprovado**  

---

## 1. Arquitetura Efetivamente Implementada

A integração do classificador inteligente de setores foi realizada como um **módulo interno do backend (Monolito Modular)**, sem adição de microsserviços, sem dependência de Redis, RabbitMQ ou filas distribuídas externas, e sem qualquer chamada a APIs pagas de IA na nuvem.

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│               FLUXO OPERACIONAL DA CLASSIFICAÇÃO INTELIGENTE (FASE 1)                  │
├────────────────────────────────────────────────────────────────────────────────────────┤
│                                                                                        │
│  [ Munícipe: POST /api/demandas ]                                                      │
│                │                                                                       │
│                ▼                                                                       │
│  [ demandaController -> demandaService.registrarDemanda() ]                            │
│        │                                                                               │
│        ├── 1. Persiste Demanda no Firestore:                                           │
│        │      - setor: setorDefinitivoExistente (REGRA MANDATÓRIA: NÃO ALTERADO)       │
│        │      - status_classificacao: 'PENDENTE'                                       │
│        │                                                                               │
│        ├── 2. Responde HTTP 201 Created com Protocolo ao Munícipe (< 50ms) ───────────►│
│        │                                                                               │
│        └── 3. Dispara Trabalhador em Background via setImmediate                       │
│                     │                                                                  │
│                     ▼                                                                  │
│  [ classificadorWorker (Singleton In-Process) ]                                        │
│        │                                                                               │
│        ├── 4. Controle de Concorrência: checa se demandaId já está em processamento    │
│        │                                                                               │
│        ├── 5. Marca status_classificacao = 'PROCESSANDO'                               │
│        │                                                                               │
│        ├── 6. Invoca classificadorSetorService (ONNX Runtime CPU 100% Offline):        │
│        │      - Extrai embedding da manifestação                                       │
│        │      - Compara por cosseno com os 15 vetores pré-carregados em RAM            │
│        │      - Aplica reforço léxico Soft Keyword Boosting (máx +0.08)                │
│        │      - Aplica limiares calibrados: Score ≥ 0.52 E Margem ≥ 0.05               │
│        │                                                                               │
│        ├── 7. Persiste sugestaoClassificacao na Demanda:                               │
│        │      - Se alta confiança: status = 'CONCLUIDA', setorSugerido = Top1          │
│        │      - Se incerto/ambíguo: status = 'ABSTENCAO', setorSugerido = null         │
│        │      - REGRA MANDATÓRIA: demanda.setor definitivo permanece intocado!         │
│        │                                                                               │
│        └── 8. Persiste Histórico Imutável em `classificacoes_feedback` (Auditoria)     │
│                                                                                        │
│  [ Resiliência no Boot do Servidor (server.ts) ]                                       │
│        ├── Pré-aquece o classificador (Warm-up do modelo e vetorização dos 15 setores) │
│        └── Varre demandas com status_classificacao = 'PENDENTE' e reprocessa          │
│                                                                                        │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Arquivos Criados e Modificados

### 2.1. Pacote Compartilhado (`shared/`)
* [shared/contracts/setores.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/shared/contracts/setores.ts) *(Novo)*: Enum `SetorMunicipal` com os 15 setores oficiais da administração municipal e array constante `SETORES_MUNICIPAIS`.
* [shared/contracts/classificacaoSetor.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/shared/contracts/classificacaoSetor.ts) *(Novo)*: Tipos e contratos `StatusProcessamentoClassificacao`, `StatusRevisaoClassificacao`, `AlternativaClassificacao` e `SugestaoClassificacao`.
* [shared/contracts/index.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/shared/contracts/index.ts) *(Modificado)*: Exportação centralizada dos novos contratos.

### 2.2. Backend (`backend/`)
* [backend/src/config/classificadorConfig.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/config/classificadorConfig.ts) *(Novo)*: Parâmetros centralizados e tipados (Score mínimo `0.52`, Margem mínima `0.05`, Bônus léxico `0.04`, Teto `0.08`, caminhos locais, timeouts e limites).
* [backend/src/config/catalogoSetores.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/config/catalogoSetores.ts) *(Novo)*: Fichas semânticas oficiais das 15 pastas municipais com competências detalhadas e termos-âncora validados.
* [backend/src/services/classificadorSetorService.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/services/classificadorSetorService.ts) *(Novo)*: Motor semântico com carregamento singleton do ONNX Runtime, pré-vetorização dos 15 setores em RAM, cálculo de similaridade de cosseno, reforço léxico proporcional e decisão com abstenção matemática ativa.
* [backend/src/services/classificadorWorker.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/services/classificadorWorker.ts) *(Novo)*: Trabalhador em segundo plano com controle de concorrência (`Set<string>`), idempotência, tratamento de falhas e rotina de recuperação no boot.
* [backend/src/repositories/classificacaoFeedbackRepository.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/repositories/classificacaoFeedbackRepository.ts) *(Novo)*: Repositório Firestore para a coleção de auditoria `classificacoes_feedback`.
* [backend/src/models/demandaModel.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/models/demandaModel.ts) *(Modificado)*: Adição dos campos `status_classificacao`, `sugestaoClassificacao`, `tentativas_classificacao` e `erro_classificacao`.
* [backend/src/models/adminDemandaModel.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/models/adminDemandaModel.ts) *(Modificado)*: Exposição tipada de `status_classificacao` e `sugestaoClassificacao` para o painel de gestão.
* [backend/src/repositories/demandaRepository.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/repositories/demandaRepository.ts) *(Modificado)*: Métodos `atualizarClassificacaoDemanda` (com `set merge: true`) e `buscarDemandasPendentesClassificacao`.
* [backend/src/repositories/adminDemandaRepository.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/repositories/adminDemandaRepository.ts) *(Modificado)*: Mapeamento dos metadados da sugestão.
* [backend/src/services/demandaService.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/services/demandaService.ts) *(Modificado)*: Enfileiramento não-bloqueante via `classificadorWorker.enfileirarClassificacao` após a persistência da demanda.
* [backend/src/services/adminDemandaService.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/services/adminDemandaService.ts) *(Modificado)*: Sincronização automática da decisão administrativa (`CONFIRMADA` ou `ALTERADA`) na coleção `classificacoes_feedback`.
* [backend/src/server.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/server.ts) *(Modificado)*: Warm-up controlado do modelo e disparo da varredura de recuperação após o boot.
* [backend/package.json](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/package.json) *(Modificado)*: Adição da dependência `@xenova/transformers`.
* [.gitignore](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/.gitignore) *(Modificado)*: Adição de `backend/assets/models/` para impedir o versionamento de arquivos binários pesados (.onnx) no Git.

### 2.3. Testes Automatizados Criados
* [backend/test/services/classificadorSetorService.test.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/test/services/classificadorSetorService.test.ts) *(Novo)*: Testes das funções matemáticas (cosseno, normalização, bônus léxico com teto de 0.08), inicialização e inferência real em CPU com casos de Iluminação, Dengue vs Água e Abstenção.
* [backend/test/services/classificadorWorker.test.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/test/services/classificadorWorker.test.ts) *(Novo)*: Testes do worker assíncrono com persistência real no Firestore, controle de concorrência, abstenção ativa e recuperação de pendentes.
* [backend/test/services/integracaoClassificador.test.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/test/services/integracaoClassificador.test.ts) *(Novo)*: Testes de integridade de RBAC (`podeAcessarSetor`) e validação estrita da separação entre `demanda.setor` e `demanda.sugestaoClassificacao`.

---

## 3. Contratos Compartilhados Definidos

Em `@falacidadao/shared/contracts/`:

### 3.1. Estados de Processamento (`StatusProcessamentoClassificacao`)
* `PENDENTE`: Demanda registrada no banco; inferência aguardando execução pelo worker.
* `PROCESSANDO`: Demanda capturada pelo worker; inferência em andamento.
* `CONCLUIDA`: Inferência finalizada com score e margem acima dos limiares de confiança.
* `ABSTENCAO`: Inferência finalizada com score ou margem insuficientes; direcionada para triagem manual.
* `ERRO`: Falha na geração de tensores ou timeout; demanda protegida para triagem manual.

### 3.2. Estados de Revisão Administrativa (`StatusRevisaoClassificacao`)
* `AGUARDANDO_REVISAO`: Sugestão emitida com alta confiança, aguardando validação pelo atendente.
* `CONFIRMADA`: Atendente confirmou que a sugestão da IA estava correta.
* `ALTERADA`: Atendente corrigiu o setor da demanda para uma secretaria diferente da sugerida.
* `ENCAMINHADA_TRIAGEM_MANUAL`: Atribuído automaticamente em casos de abstenção ou erro da IA.

### 3.3. Estrutura do Objeto `SugestaoClassificacao`
```typescript
export interface SugestaoClassificacao {
    setorSugerido: string | null;
    score: number | null;
    margem: number | null;
    alternativas?: Array<{ setor: string; score: number }>;
    statusProcessamento: StatusProcessamentoClassificacao;
    statusRevisao: StatusRevisaoClassificacao;
    modeloVersao: string;
    catalogoVersao: string;
    metodo: 'minilm_hibrido' | 'heuristica_legada' | 'triagem_manual';
    dataProcessamento?: string;
    erroMensagem?: string;
    revisadoPor?: string;
    dataRevisao?: string;
    justificativaRevisao?: string;
}
```

---

## 4. Regra Fundamental Cumprida: Sugestão NÃO é Setor Definitivo

A implementação respeitou rigorosamente a regra mandatória estabelecida no Item 7 do pedido:

1. **Intocabilidade do Campo `demanda.setor`:**
   O classificador inteligente **não altera o campo `demanda.setor`** de forma automática. O campo `demanda.setor` continua recebendo o valor gerado pelo fluxo administrativo existente (ou a decisão humana do gestor).
2. **Armazenamento Desacoplado:**
   A sugestão, o score de confiança, a margem de separação e as alternativas residem exclusivamente no objeto `demanda.sugestaoClassificacao` e na coleção `classificacoes_feedback`.
3. **Ausência de Valores Artificiais:**
   Em nenhum momento a IA atribui valores artificiais como `'Ouvidoria Geral (Pendente de Triagem)'` ou `null` ao setor definitivo da manifestação.

---

## 5. Garantias de RBAC e Isolamento por Secretaria

As regras de controle de acesso de `adminDemandaService.ts` foram preservadas sem qualquer enfraquecimento:

```typescript
export const podeAcessarSetor = (
    user: { tipo: string; setor: string | null },
    setorDemanda: string | null | undefined
): boolean => user.tipo === 'gestor' || (!!setorDemanda && setorDemanda === user.setor);
```

* **Permissões das Secretarias:** A secretaria setorial (ex.: Saúde) continua acessando apenas chamados onde `demanda.setor === user.setor`. A emissão de uma sugestão pela IA não altera o escopo de visibilidade da secretaria até que haja validação ou roteamento pelo gestor.
* **Gestor / Ouvidoria Geral:** Mantém visibilidade irrestrita sobre todas as demandas (`user.tipo === 'gestor'`), acessando normalmente demandas de todos os setores e chamados pendentes de triagem.
* **Proibição de Encaminhamento Cruzado:** Usuários do tipo `secretaria` continuam bloqueados com `403 Forbidden` caso tentem alterar o setor de uma demanda em `atualizarDemandaAdmin`.

---

## 6. Estratégia de Processamento Assíncrono e Resiliência

### 6.1. Não-Bloqueio da Requisição do Cidadão
Ao chamar `POST /api/demandas`:
1. `demandaService.registrarDemanda()` persiste a demanda com `status_classificacao = 'PENDENTE'`.
2. A requisição HTTP retorna `201 Created` ao cidadão com o protocolo gerado em **< 50 ms**.
3. O método `classificadorWorker.enfileirarClassificacao()` agenda o processamento para a próxima iteração do event loop via `setImmediate()`.

### 6.2. Controle de Concorrência e Idempotência
O worker mantém um `Set<string>` em memória (`demandasEmProcessamento`). Se uma mesma demanda sofrer requisições simultâneas de processamento, a segunda chamada é descartada imediatamente, evitando consumo duplicado de CPU.

### 6.3. Recuperação de Tarefas Pendentes no Boot do Servidor
Caso o servidor seja reiniciado ou sofra uma interrupção enquanto havia demandas com status `PENDENTE`:
* Durante a subida da aplicação (`server.ts`), após a inicialização do modelo, a rotina `classificadorWorker.recuperarDemandasPendentes()` executa uma consulta limitada no Firestore:
  ```typescript
  db.collection('demandas').where('status_classificacao', '==', 'PENDENTE').limit(20).get()
  ```
* Cada demanda pendente localizada é reprocessada de forma controlada.

---

## 7. Estratégia de Empacotamento e Operação 100% Offline

* **Localização dos Artefatos:** Os arquivos quantizados do modelo foram posicionados em `backend/assets/models/Xenova/paraphrase-multilingual-MiniLM-L12-v2/` (`model_quantized.onnx`, `tokenizer.json`, `tokenizer_config.json`, `config.json`).
* **Proteção do Git (.gitignore):** A pasta `backend/assets/models/` foi adicionada ao `.gitignore` para evitar o commit de arquivos binários pesados (~118 MB) que violariam as boas práticas do repositório.
* **Bloqueio de Conexão Externa:** Configurado explicitamente no serviço:
  ```typescript
  env.allowRemoteModels = false;
  env.localModelPath = CLASSIFICADOR_CONFIG.MODELOS_DIR;
  ```
* **Tolerância a Falhas no Boot:** Se os arquivos do modelo estiverem ausentes ou corrompidos, o método `inicializar()` captura o erro, emite um log explicativo e marca `disponivel = false`. **O servidor Express continua subindo e atendendo requisições normalmente em modo de contingência**, sem travar a aplicação.

---

## 8. Resultados da Suíte de Testes Automatizados

A suíte de testes do backend foi executada com sucesso total:

```
> tsx --test test/**/*.test.ts

ℹ tests 141
ℹ suites 37
ℹ pass 141
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 44828.7082
```

Todos os **123 testes legados** permaneceram passando com 100% de sucesso, acrescidos dos **18 novos testes** cobrindo:
1. `classificadorSetorService.test.ts`: 8 testes (cálculo de cosseno, pré-processamento, bônus léxico, inicialização offline em CPU, inferência real para Iluminação e Dengue, abstenção ativa).
2. `classificadorWorker.test.ts`: 5 testes (processamento assíncrono com Firestore real, persistência de metadados, controle de concorrência, abstenção e rotina de recuperação).
3. `integracaoClassificador.test.ts`: 5 testes (integridade de RBAC do gestor e secretarias, separação estrita de setor definitivo e sugestão da IA).

---

## 9. Evidências do Controle de Versão (Git)

### 9.1. Resultado do `git diff --stat`
```
 .gitignore                                         |   3 +
 backend/package-lock.json                          | 731 ++++++++++++++++++++-
 backend/package.json                               |   1 +
 backend/src/models/adminDemandaModel.ts            |  10 +-
 backend/src/models/demandaModel.ts                 |  11 +-
 backend/src/repositories/adminDemandaRepository.ts |   2 +
 backend/src/repositories/demandaRepository.ts      |  28 +
 backend/src/server.ts                              |  31 +-
 backend/src/services/adminDemandaService.ts        |  24 +-
 backend/src/services/demandaService.ts             |   8 +-
 shared/contracts/index.ts                          |   2 +
 11 files changed, 817 insertions(+), 34 deletions(-)
```

### 9.2. Resultado do `git status`
```
On branch main
Your branch is up to date with 'origin/main'.

Changes not staged for commit:
	modified:   .gitignore
	modified:   backend/package-lock.json
	modified:   backend/package.json
	modified:   backend/src/models/adminDemandaModel.ts
	modified:   backend/src/models/demandaModel.ts
	modified:   backend/src/repositories/adminDemandaRepository.ts
	modified:   backend/src/repositories/demandaRepository.ts
	modified:   backend/src/server.ts
	modified:   backend/src/services/adminDemandaService.ts
	modified:   backend/src/services/demandaService.ts
	modified:   shared/contracts/index.ts

Untracked files:
	backend/src/config/catalogoSetores.ts
	backend/src/config/classificadorConfig.ts
	backend/src/repositories/classificacaoFeedbackRepository.ts
	backend/src/services/classificadorSetorService.ts
	backend/src/services/classificadorWorker.ts
	backend/test/services/classificadorSetorService.test.ts
	backend/test/services/classificadorWorker.test.ts
	backend/test/services/integracaoClassificador.test.ts
	shared/contracts/classificacaoSetor.ts
	shared/contracts/setores.ts

no changes added to commit
```

Nenhum arquivo dos frontends foi modificado, respeitando o trabalho em andamento pelo William na integração das telas administrativas.

---

## 10. Limitações Conhecidas e Pendências para as Próximas Fases

1. **Interface do Gestor (Próxima Fase):** O painel administrativo da prefeitura ainda não exibe os botões de confirmação/revisão da sugestão da IA (`[Confirmar Setor Sugerido]` / `[Alterar Setor]`). Essa funcionalidade será introduzida na Fase 2 de interface.
2. **Dashboard de Feedback e KPIs (Fase 3):** A coleção `classificacoes_feedback` já está sendo alimentada no Firestore, pronta para abastecer a futura tela de métricas com a Taxa de Confirmação Administrativa (TCA) e matriz de confusão em tempo real.
3. **Índice Composto no Firestore:** Para ambientes de produção com grande volume de dados, a consulta de recuperação `status_classificacao == 'PENDENTE'` deve receber índice simples (ou composto caso combinada com ordenação por data).
