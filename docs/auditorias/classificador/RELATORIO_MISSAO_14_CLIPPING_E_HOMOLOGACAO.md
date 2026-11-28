# RELATÓRIO TÉCNICO DE CORREÇÃO DO CLIPPING E HOMOLOGAÇÃO DO CLASSIFICADOR (MISSÃO 14)

**Projeto:** Fala Cidadão  
**Papel:** Engenheiro Sênior de Software e Machine Learning  
**Data:** 27 de Novembro de 2026  
**Documento:** Homologação Técnica do Motor Semântico de Produção  
**Localização:** `docs/auditorias/classificador/RELATORIO_MISSAO_14_CLIPPING_E_HOMOLOGACAO.md`

---

## 1. PROBLEMA ENCONTRADO (AUDITORIA DA MISSÃO 13)

Na auditoria independente da Missão 13, detectou-se que a função `clampScoreExibicao(score: number): number` havia sido declarada e exportada no arquivo `backend/src/services/classificadorSetorService.ts`, mas **não havia sido aplicada aos campos de retorno no método `classificar()`**:

- O retorno da promessa `SugestaoClassificacao` utilizava diretamente `score: top1.score` tanto no ramo de sugestão confirmada quanto no ramo de abstenção.
- O array `alternativas` também repassava o score bruto (`score: r.score`).
- Em casos com correspondência léxica dupla somada a cosseno semântico elevado (ex.: casos como `A2` do Benchmark35 onde $\cos = 0.9342 + 0.08 = 1.0142$), valores superiores a 1.0 vazavam na API pública e no payload gravado no Firestore.

---

## 2. CORREÇÃO APLICADA E PRESERVAÇÃO DA MATEMÁTICA DE DECISÃO

A correção foi implementada de maneira estrita e cirúrgica em `backend/src/services/classificadorSetorService.ts`, respeitando integralmente as regras inegociáveis de governança:

### 2.1 Preservação Rígida dos Scores Brutos
1. **Ranking Semântico:** Permanece ordenado estritamente pelos valores brutos de ponto flutuante (`r.score`, `r.scoreCossenoPuro` e desempate alfabético).
2. **Cálculo da Margem:** Continua sendo a diferença direta entre os dois primeiros colocados brutos:
   $$\text{margem} = \text{Number}((\text{top1.score} - \text{top2.score}).\text{toFixed}(4))$$
3. **Regra de Decisão:** Os limiares de segurança permanecem aplicados aos scores contínuos não truncados:
   $$\text{atendeScore} = \text{top1.score} \ge 0.52 \quad \text{E} \quad \text{atendeMargem} = \text{margem} \ge 0.05$$
4. **Abstenção Intacta:** A decisão de sugerir o setor ou se abster para triagem humana não sofre qualquer alteração.

### 2.2 Aplicação do Clipping Exclusivo na Saída
A função `clampScoreExibicao(score)` é chamada exclusivamente no momento de preencher o DTO de saída `SugestaoClassificacao`:
- No score do setor sugerido quando `CONCLUIDA`: `score: clampScoreExibicao(top1.score)`
- No score principal quando `ABSTENCAO`: `score: clampScoreExibicao(top1.score)`
- No array de alternativas: `alternativas: ranking.slice(0, 3).map(r => ({ setor: r.setor, score: clampScoreExibicao(r.score) }))`

---

## 3. SUÍTE DE TESTES E RESULTADOS DE HOMOLOGAÇÃO

### 3.1 Testes Unitários de Matemática, Clipping e Decisão
Atualizou-se o arquivo `backend/test/services/classificadorSetorService.test.ts` com testes unitários focados:

```bash
npx tsx --test test/services/classificadorSetorService.test.ts
```
**Resultado:** **13/13 testes aprovados (100% PASS)** em 6.268 ms.

- **Comprovação dos Casos de Teste Solicitados:**
  1. *Score bruto > 1.0:* `clampScoreExibicao(1.0142)` $\rightarrow$ retorna **`1.0`** (exato).
  2. *Score bruto intermediário:* `clampScoreExibicao(0.85)` $\rightarrow$ retorna **`0.85`** (preservado).
  3. *Score zero:* `clampScoreExibicao(0)` $\rightarrow$ retorna **`0`** (preservado).
  4. *Score negativo:* `clampScoreExibicao(-0.15)` $\rightarrow$ retorna **`0`** (limitado ao piso inferior).
  5. *Preservação da Margem:* Em manifestação com bônus léxico e cosseno alto (`"Poste de iluminação pública com lâmpada apagada na rua escura"`), o score retornado é limitado a `1.0`, mas a margem de separação permanece intacta e estritamente positiva ($> 0$).
  6. *Decisão Imutável:* A classificação de Iluminação Pública e o conflito Dengue vs. Água Parada (Saúde) mantiveram status `CONCLUIDA`.
  7. *Abstenção Ativa:* Relatos vagos (*"rua"*, *"Uma vergonha a situação desse bairro..."*) mantiveram status `ABSTENCAO` com `setorSugerido = null`.

### 3.2 Testes do Motor Experimental
```bash
npx tsx --test test/services/classificadorExperimental.test.ts
```
**Resultado:** **10/10 testes aprovados (100% PASS)** em 3.730 ms.

### 3.3 Verificação de Compilação Estrita do TypeScript
```bash
npm run build
```
**Resultado:** **Código 0 (Sucesso absoluto)**. Sem inconsistências de tipagem na interface `SugestaoClassificacao` ou nas dependências entre `shared` e `backend`.

---

## 4. INVESTIGAÇÃO DE CASOS VAGOS E DECISÃO DE MANUTENÇÃO DO MAXSIM

Conforme auditado na Missão 13 e verificado nesta homologação:
- **Relato de Teste:** `"Uma vergonha a situação desse bairro ninguém faz nada."`
- **Comportamento em Produção (MaxSim 15 Setores):**
  - Top 1: Limpeza Urbana ($\text{Score} = 0.3348$, $\text{Margem} = 0.0308$)
  - Decisão: **`ABSTENCAO`** (`setorSugerido = null`). Protege o sistema contra falsos encaminhamentos.
- **Comportamento no Catálogo Expandido de 623 Exemplares (MaxSim ou Top-3 Mean):**
  - O exemplar *"falta de seguranca no bairro"* atrai a consulta com cosseno $0.6146$, pontuando acima de $0.52$ e emitindo recomendação indevida de Segurança Pública.
- **Decisão:** Confirma-se o acerto absoluto de manter o **MaxSim de 15 setores oficiais em produção**, impedindo que a ampliação prematura do catálogo gere falsos positivos de automação perante os cidadãos e secretarias.

---

## 5. ESTADO DO REPOSITÓRIO (GIT STATUS E DIFF)

A inspeção via `git status --short` e `git diff` confirma que apenas as alterações autorizadas e necessárias foram realizadas:

```
 M backend/src/services/classificadorSetorService.ts
 M backend/test/services/classificadorSetorService.test.ts
?? docs/auditorias/classificador/RELATORIO_EVOLUCAO_CLASSIFICADOR_IA_MISSOES_01_A_11.md
?? docs/auditorias/classificador/RELATORIO_SELECAO_E_EVOLUCAO_ALGORITMO_CLASSIFICADOR_MISSAO_12.md
?? docs/auditorias/classificador/RELATORIO_MISSAO_14_CLIPPING_E_HOMOLOGACAO.md
```

- Nenhum script temporário foi criado dentro do código de produção.
- Nenhum contrato compartilhado de API foi quebrado.
- `git diff --check` executado sem alertas.

---

## 6. PENDÊNCIAS DE INTEGRAÇÃO E RESSALVAS

1. **Testes de Integração com Emulador:**  
   Os testes que dependem do worker em segundo plano (`test/services/classificadorWorker.test.ts`) e controllers de API demandam a inicialização prévia do Firebase Emulator (`firebase emulators:start`). Por essa razão, a homologação dos testes locais restringe-se aos testes unitários do classificador (23/23 testes combinados).
2. **Validação com Demandas Reais:**  
   Todas as métricas de acurácia apoiam-se nos conjuntos sintéticos estabelecidos internamente. A calibração de novos limiares e a expansão do catálogo dependem da futura realização do protocolo de validação cega com dados reais anonimizados da ouvidoria municipal.

---

## 7. VEREDITO OFICIAL DA AUDITORIA

### Veredito: **APROVADO COM RESSALVAS**

**Síntese:**
- A falha de clipping foi corrigida com perfeição matemática: scores de saída são estritamente contidos em $[0, 1]$, enquanto ranking, margem e abstenção preservam os valores contínuos reais.
- O motor MaxSim de produção é determinístico, leve ($< 50\text{ms}$ por inferência em CPU local) e seguro contra desabafos genéricos.
- A ressalva mantida diz respeito à pendência de testes ponta a ponta com o Firebase Emulator e à necessidade de dados reais de ouvidoria para qualquer futura alteração do catálogo semântico.
