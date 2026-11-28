# RELATÓRIO CONSOLIDADO DE EVOLUÇÃO DO CLASSIFICADOR DE IA (MISSÕES 01 A 11)

**Projeto:** Fala Cidadão  
**Sistema:** Classificador Inteligente de Setores Municipais  
**Período:** Ciclo de Auditorias e Pesquisa Experimental (Missões 01 a 11)  
**Status do Modelo:** `Xenova/paraphrase-multilingual-MiniLM-L12-v2` (Quantizado INT8 local)  
**Finalidade:** Memória técnica definitiva e permanente para continuidade da engenharia de Machine Learning.

---

## 1. INTRODUÇÃO E ARQUITETURA ATUAL

O Fala Cidadão adota uma arquitetura de classificação semântica com foco em implantação serverless na Vercel (plano Hobby) e compatibilidade com cotas estritas de computação e execução em CPU:

### 1.1 Modelo e Execução Local
- **Modelo:** `Xenova/paraphrase-multilingual-MiniLM-L12-v2` (MiniLM v2 com 12 camadas, dimensão de embedding $D = 384$).
- **Formato:** ONNX Runtime quantizado estático em inteiros de 8 bits (`model_quantized.onnx`), ocupando **112,83 MB** em disco.
- **Tokenizer:** Tokenizer local (`tokenizer.json`, **16,29 MB**) operando 100% offline via `@xenova/transformers`, fixado no commit imutável HuggingFace `2c4055b12046f11709e9df2c122e59ffbdc2f900`.
- **Extração Vetorial:** Mean pooling sobre os estados ocultos da última camada, seguido de normalização euclidiana $L_2$:
  $$\vec{u} = \frac{\frac{1}{L} \sum_{i=1}^L \vec{h}_i}{\left\| \frac{1}{L} \sum_{i=1}^L \vec{h}_i \right\|_2}$$

### 1.2 Catálogo Semântico e Estrutura de Conhecimento
- **15 Setores Oficiais:** `ILUMINACAO_PUBLICA`, `INFRAESTRUTURA`, `LIMPEZA_URBANA`, `SANEAMENTO`, `MOBILIDADE_URBANA`, `MEIO_AMBIENTE`, `SAUDE`, `EDUCACAO`, `SEGURANCA_PUBLICA`, `DEFESA_CIVIL`, `HABITACAO`, `TRANSPORTE_PUBLICO`, `CULTURA_TURISMO`, `ESPORTE_LAZER` e `ASSISTENCIA_SOCIAL`.
- **Catálogo Expandido:** Estruturado em 40 subcategorias municipais contendo **623 exemplares textuais vetorizados** pré-computados em cache estático JSON (`exemplares_embeddings_v2.json`, **4,92 MB**).
- **Camada Léxica Híbrida (Soft Keyword Boosting):**
  $$\text{ScoreFinal} = \cos(\vec{u}, \vec{e}) + \text{bônus\_léxico}$$
  onde $\text{bônus\_léxico} = 0.04 \times \min(N_{\text{termos}}, 2) \le 0.08$.

### 1.3 Decisão Operacional e Abstenção
- A decisão de encaminhamento automático apoia-se no par:
  $$\begin{cases} \text{ScoreTop1} \ge 0.52 \\ \text{Margem} = \text{ScoreTop1} - \text{ScoreTop2} \ge 0.05 \end{cases}$$
- **Abstenção Ativa:** Quando a demanda apresenta pontuação inferior a $0.52$ ou margem estreita ($< 0.05$), o sistema emite `statusProcessamento = ABSTENCAO` e encaminha a demanda com `setorSugerido = null`, garantindo que nenhuma secretaria receba falsos positivos por deduções fracas.

### 1.4 Integração com Firestore e Processamento em Segundo Plano
- As demandas são recebidas pela API Express e persistidas com `status_classificacao = PENDENTE`.
- Um worker desacoplado (`classificadorWorker.ts`) drena as pendências com bloqueio por lease atômico (`execution_id` e `lease_expira_em`), processa a inferência ONNX em CPU e registra a sugestão sem onerar a latência de submissão do cidadão.

---

## 2. EVOLUÇÃO DOS EXPERIMENTOS E BENCHMARKS (MISSÕES 03 A 09)

Durante as Missões 3 a 9, foram avaliados exaustivamente os algoritmos candidatos sobre quatro conjuntos de teste com embeddings idênticos:

### 2.1 Algoritmos Investigados
1. **MaxSim:** Pontuação do setor definida pelo cosseno máximo isolado entre a consulta e qualquer exemplar do setor:
   $$S_{\text{MaxSim}}(c) = \max_{e \in E_c} \cos(\vec{u}, \vec{e}) + \text{bônus}$$
2. **Top-3 Mean:** Média das três maiores similaridades de cosseno registradas nos exemplares do setor:
   $$S_{\text{Top3}}(c) = \left( \frac{1}{3} \sum_{k=1}^3 \text{top\_cos}_k(c) \right) + \text{bônus}$$
3. **Abordagem Hierárquica:** Avaliação das 40 subcategorias municipais com posterior consolidação na pasta correspondente.

### 2.2 Tabela Consolidada de Métricas Auditadas

| Conjunto | Algoritmo | Acurácia Ranking Top-1 | Cobertura Operacional | Precisão Operacional | Taxa de Abstenção | Taxa de Erro Operacional | Falsos Positivos OOD |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Benchmark35** ($N=35$) | **MaxSim (com bônus)** | 100,00% (35/35) | 97,14% (34/35) | 100,00% (34/34) | 2,86% (1/35) | 0,00% (0/35) | 0/0 |
| *(Com vício de leakage)* | **Top-3 Mean (com bônus)** | 97,14% (34/35) | 94,29% (33/35) | 100,00% (33/33) | 5,71% (2/35) | 0,00% (0/35) | 0/0 |
| **Holdout60** ($N=60$) | **MaxSim (com bônus)** | 83,33% (50/60) | 70,00% (42/60) | 100,00% (42/42) | 30,00% (18/60) | 0,00% (0/60) | 0/0 |
| *(Conjunto não-vazado)* | **Top-3 Mean (com bônus)** | **90,00%** (54/60) | **76,67%** (46/60) | 100,00% (46/46) | **23,33%** (14/60) | 0,00% (0/60) | 0/0 |
| **Estresse20** ($N=18^*$) | **MaxSim (com bônus)** | 66,67% (12/18) | 72,22% (13/18) | 84,62% (11/13) | 27,78% (5/18) | 11,11% (2/18) | 1/1 (100%) |
| *(Variações ortográficas)*| **Top-3 Mean (com bônus)** | **77,78%** (14/18) | **77,78%** (14/18) | 85,71% (12/14) | **22,22%** (4/18) | 11,11% (2/18) | 0/1 (0%) |
| **Desafio46** ($N=27^\dagger$) | **MaxSim (com bônus)** | 74,07% (20/27) | 66,67% (18/27) | **88,89%** (16/18) | 33,33% (9/27) | **7,41%** (2/27) | 6/13 (46,2%) |
| *(Fronteiras e complexas)*| **Top-3 Mean (com bônus)** | **77,78%** (21/27) | **70,37%** (19/27) | 84,21% (16/19) | **29,63%** (8/27) | 11,11% (3/27) | **3/13 (23,1%)** |

*\* No Estresse20, 2 dos 20 casos são fora de domínio (OOD) ou vazios, restando 18 válidos.*  
*$\dagger$ No Desafio46, 19 dos 46 casos são OOD deliberados ou ambíguos sem setor único, restando 27 válidos.*

### 2.3 Auditoria Estatística Rigorosa (McNemar e Multi-Seed)
- **Teste Exato de McNemar (Holdout60):** O pareamento entre MaxSim e Top-3 Mean revelou 48 acertos mútuos, 4 erros mútuos, 6 casos onde apenas o Top-3 acertou e 2 casos onde apenas o MaxSim acertou. O teste binomial bicaudal exato resultou em:
  $$p = 0.2891 \quad (\chi^2_{\text{Edwards}} = 1.125)$$
  **Conclusão Estatística:** Embora o Top-3 Mean apresente ganho prático visível ($83,3\% \rightarrow 90,0\%$), a diferença **não é estatisticamente significativa ao nível de 5%** na amostra de 60 casos.
- **Equalização Multi-Seed (Catálogo Uniforme):** Testado sob três sementes aleatórias (42, 100, 2026) subamostrando 15 exemplares por setor:
  - Seed 42: MaxSim = 81,67% | Top-3 Mean = **91,67%**
  - Seed 100: MaxSim = 76,67% | Top-3 Mean = **88,33%**
  - Seed 2026: MaxSim = 81,67% | Top-3 Mean = **93,33%**
  Comprovou-se que o Top-3 Mean é genuinamente mais estável contra ruído e menos suscetível ao "efeito ímã" de exemplares isolados no catálogo.

---

## 3. LIMITAÇÕES METODOLÓGICAS DESCOBERTAS

A auditoria científica estabeleceu a separação rigorosa entre dados sintéticos e dados de produção:

1. **Vazamento Exato no Benchmark35:** 13 dos 35 casos (37,1%) eram cópias literais de exemplares cadastrados no catálogo, invalidando o Benchmark35 como métrica de generalização.
2. **Natureza Sintética do Holdout60:** As 60 amostras foram concebidas pela própria equipe de desenvolvimento. Não possuem a riqueza linguística, coloquialismos e ambiguidades de munícipes reais.
3. **Reamostragem não é Independência:** Os testes multi-seed comprovaram equilíbrio volumétrico, mas operaram sobre o mesmo conjunto fixo de 60 relatos.
4. **Ausência de Validação com Dados Reais:** Não existem registros de munícipes em banco ou dumps autorizados para auditoria externa.
5. **Limiares Paramétricos:** O limiar de $0.52$ e a margem de $0.05$ são parametrizações conservadoras estabelecidas para garantir precisão máxima nos conjuntos de teste, não parâmetros calibrados por curvas ROC/PR em ambiente de tráfego real.

---

## 4. ESTADO DO FEEDBACK HUMANO E APRENDIZADO (MISSÕES 10 E 11)

A auditoria das trilhas de auditoria administrativa revelou a lacuna estrutural do aprendizado de máquina:

1. **Captura Ativa no Firestore:**  
   Quando o gestor municipal confirma ou reclassifica uma demanda via `PATCH /api/admin/demandas/:id`, o backend executa gravação atômica em `demandas/{id}`, subcoleção `historico` e na coleção dedicada `classificacoes_feedback/{id}`.
2. **A Lacuna do Texto:**  
   A coleção `classificacoes_feedback` registra `setorSugeridoOriginal`, `setorDefinitivoAposRevisao`, `statusRevisao` (`CONFIRMADA` ou `ALTERADA`), `revisadoPor`, `scoreConfianca` e `margemDelta`, **porém não salva a string da descrição** (mantém apenas `descricaoHash`).
3. **Aprendizado Atualmente Inexistente:**  
   Nenhum processo no sistema consome a coleção `classificacoes_feedback`. O catálogo de 623 exemplares é um array estático compilado em código TypeScript, e os pesos do MiniLM permanecem estritamente congelados.
4. **Arquitetura de Curadoria Aprovada:**  
   Definiu-se a criação futura da coleção intermediária de quarentena `candidatos_exemplares`, na qual textos corrigidos por gestores serão higienizados de dados pessoais (PII) e submetidos a curadoria humana antes da incorporação ao catálogo e recálculo offline dos embeddings.
5. **Necessidade do Blind Holdout:**  
   Para blindar futuras publicações do catálogo, é imperativo manter um conjunto cego de teste (*Blind Holdout*) isolado de curadores e desenvolvedores.

---

## 5. QUADRO SÍNTESE DE STATUS (O QUE EXISTE VS. O QUE É PROPOSTA)

| Componente / Funcionalidade | Status Real no Repositório | Descrição / Implementação |
| :--- | :---: | :--- |
| **Modelo MiniLM-L12 INT8 Local** | **IMPLEMENTADO** | Arquivo ONNX de 112,8 MB operando via `@xenova/transformers` em CPU. |
| **Normalização L2 e Mean Pooling** | **IMPLEMENTADO** | Extração matemática padrão para similaridade de cosseno. |
| **Catálogo Expandido (623 Exemplares)** | **IMPLEMENTADO** | `catalogoSemanticoExpandido.ts` com 40 subcategorias e cache JSON de 4,9 MB. |
| **Worker Assíncrono com Lease** | **IMPLEMENTADO** | Drenagem com concorrência controlada e recuperação contra falhas. |
| **Registro Atômico de Feedback** | **IMPLEMENTADO** | Coleção `classificacoes_feedback` populada no ato da triagem do gestor. |
| **Preservação de PII no Relato** | **PENDENTE DE HIGIENIZAÇÃO** | Texto da demanda é salvo integralmente sem filtro regex de dados pessoais. |
| **Algoritmo Top-3 Mean em Produção** | **INVESTIGADO / VALIDADO** | Testado em suíte experimental; produção utilizava MaxSim. |
| **Pipeline de Curadoria e Quarentena** | **PROPOSTA ARQUITETURAL** | Especificado na Missão 10/11 para implementação futura. |
| **Fine-Tuning de Pesos Neurais** | **DESCARTADO** | Desnecessário e inviável para infraestrutura leve serverless sem GPU. |
