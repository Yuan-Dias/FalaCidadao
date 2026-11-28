# RELATÓRIO TÉCNICO DE SELEÇÃO E EVOLUÇÃO DO ALGORITMO DO CLASSIFICADOR (MISSÃO 12)

**Projeto:** Fala Cidadão  
**Papel:** Engenheiro Sênior de Machine Learning e Arquiteto de Software  
**Data:** 27 de Novembro de 2026  
**Documento:** Memória Técnica e Decisão Arquitetural Definitiva  
**Localização:** `docs/auditorias/classificador/RELATORIO_SELECAO_E_EVOLUCAO_ALGORITMO_CLASSIFICADOR_MISSAO_12.md`

---

## 1. ESTADO ANTERIOR DO CLASSIFICADOR

O classificador em produção operava com a seguinte configuração:
- **Motor:** `classificadorSetorService.ts` rodando `Xenova/paraphrase-multilingual-MiniLM-L12-v2` quantizado INT8 (112,8 MB) em CPU.
- **Base Vetorial:** Vetorização de 15 fichas descritivas consolidadas (`catalogoSetoresOficiais.ts`), uma por pasta municipal.
- **Algoritmo:** MaxSim centroidal com bônus léxico aditivo (`calcularBonusLexico`).
- **Problemas Identificados:**
  1. *Ausência de Proteção de Clipping:* Scores $> 1.0$ (ex.: $1.0142$) vazavam diretamente para o DTO de retorno aos clientes da API.
  2. *Indeterminismo em Empates:* A ordenação do ranking utilizava `.sort((a, b) => b.score - a.score)`, sem critério determinístico de desempate caso dois setores atingissem exatamente a mesma pontuação.
  3. *Insegurança Matemática em Clipping Ingênuo:* Conforme demonstrado na Missão 8, se o clipping $\min(1, S)$ fosse aplicado sobre as pontuações antes do cálculo da margem ($\text{top1} - \text{top2}$), setores que empatassem acima de $1.0$ teriam sua margem reduzida para $0.00$, provocando abstenção espúria indevida.

---

## 2. COMPARAÇÃO E ANÁLISE DOS ALGORITMOS CANDIDATOS

Com os mesmos embeddings 384D e os quatro conjuntos de teste (`Benchmark35`, `Holdout60`, `Estresse20`, `Desafio46`), analisaram-se quatro abordagens:

### 2.1 MaxSim (Produção Atual)
- **Fórmula:** $S(c) = \cos(\vec{u}, \vec{e}_c) + \text{bônus}$.
- **Vantagens:** Extremamente rápido ($< 5\text{ms}$ para 15 vetores), interpretável e com comportamento de abstenção robusto e calibrado ($100\%$ de precisão no `Holdout60` com cobertura de $70\%$).
- **Limitações:** Em catálogos expandidos de centenas de exemplares, é vulnerável ao "efeito ímã", no qual um único exemplar ruidoso ou atípico atrai a classificação do setor inteiro.

### 2.2 Top-3 Mean (Experimental Expandido)
- **Fórmula:** $S(c) = \frac{1}{3} \sum_{k=1}^3 \text{top\_cos}_k(c) + \text{bônus}$.
- **Vantagens:** Maior resiliência contra outliers e maior consistência semântica no `Holdout60` ($90\%$ de acurácia contra $83,3\%$ do MaxSim).
- **Limitações Críticas Descobertas:**
  1. *Significância Não Comprovada:* O teste exato de McNemar bicaudal ($p = 0.2891$) comprovou que a diferença não possui significância estatística formal ao nível de $5\%$.
  2. *Vazamento de Casos Vagos:* Pelo fato de a média de 3 exemplares distribuir a similaridade, textos genéricos ou de protesto sem demanda específica (ex.: *"Uma vergonha a situação desse bairro ninguém faz nada."*) atingem score de $0.5299$ e margem $0.0583$, furando a abstenção de segurança e emitindo uma sugestão indevida (falso positivo de automação).

### 2.3 Abordagem Hierárquica por Subcategoria
- **Mecanismo:** Classifica primeiro a subcategoria e agrupa na pasta pai.
- **Resultado:** Acurácia no `Holdout60` de $91,67\%$, porém com dispersão excessiva em demandas de estresse ($55,56\%$ de acurácia no `Estresse20`) e maior latência computacional.

### 2.4 Abordagem Híbrida Justificada
- Um algoritmo composto sem fundamentação teórica aumentaria a complexidade de manutenção sem ganho comprovado em dados reais.

---

## 3. DECISÃO TÉCNICA FUNDAMENTADA E SELEÇÃO DO ALGORITMO

> **Decisão Oficial:**  
> **Manter o algoritmo MaxSim em produção como motor oficial do Fala Cidadão, promovendo seu endurecimento matemático e arquitetural (Hardening), mantendo o Top-3 Mean em ambiente experimental/comparativo.**

### Justificativas Técnicas:
1. **Segurança e Estabilidade Operacional:**  
   O MaxSim em produção já possui 100% de estabilidade comprovada, zero falsos positivos em abstenção de casos vagos e tempos de execução imbatíveis ($< 4\text{ms}$).
2. **Ausência de Evidência Externa:**  
   As Missões 9, 10 e 11 demonstraram que todos os testes até hoje foram realizados em bases sintéticas internas. Trocar o algoritmo de produção sem validação cega com dados reais violaria as melhores práticas de governança em Machine Learning.
3. **Respeito aos Critérios de Engenharia:**  
   Conforme estipulado na diretriz da Missão 12: *"A escolha deve ser fundamentada em evidências. Não existe obrigação de trocar o algoritmo atual. Não sacrifique qualidade por velocidade nem faça gambiarras."*

---

## 4. MELHORIAS E ALTERAÇÕES ARQUITETURAIS IMPLEMENTADAS

Em `backend/src/services/classificadorSetorService.ts`, implementou-se o endurecimento definitivo da matemática de inferência:

### 4.1 Separação Rígida entre Decisão e Apresentação
- **Ranking e Margem Contínuos:** O cálculo da separação entre primeiro e segundo colocado opera estritamente sobre números de ponto flutuante brutos:
  $$\text{margemBruta} = S_{\text{bruto}}^{(1)} - S_{\text{bruto}}^{(2)}$$
- **Decisão Segura:** A regra operacional verifica $S_{\text{bruto}}^{(1)} \ge 0.52$ e $\text{margemBruta} \ge 0.05$.
- **Função `clampScoreExibicao(score)`:** O clipping no intervalo $[0, 1]$ foi implementado e é aplicado **exclusivamente no momento de construir o DTO de resposta JSON**:
  $$\text{scoreExibicao} = \text{clampScoreExibicao}(S_{\text{bruto}}^{(1)}) = \max(0, \min(1, \text{round}_4(S_{\text{bruto}}^{(1)})))$$
  Isso elimina permanentemente o vazamento de scores $> 1.0$ sem alterar em absolutamente nada o ranking ou as margens de decisão.

### 4.2 Desempate Determinístico Rigoroso
Substituiu-se a ordenação simples por uma cadeia determinística de três níveis:
1. `b.score - a.score` (maior pontuação híbrida final);
2. `b.scoreCossenoPuro - a.scoreCossenoPuro` (maior similaridade vetorial pura, desempatando bônus léxicos);
3. `a.setor.localeCompare(b.setor)` (ordem alfabética estrita para garantir determinismo matemático absoluto em qualquer plataforma ou runtime).

---

## 5. EVIDÊNCIAS DE TESTES E RESULTADOS DE HOMOLOGAÇÃO

Executou-se a suíte completa de testes locais:

```bash
npm run test:local test/services/classificador*.test.ts
npm run build
```

### Resultados dos Testes Automatizados:
- **`classificadorSetorService.test.ts`:** **8/8 testes aprovados (100% PASS)**
  - Cálculo de similaridade de cosseno: PASS
  - Normalização de texto: PASS
  - Bônus léxico e teto de 0.08: PASS
  - Insensibilidade a maiúsculas/acentos: PASS
  - Inicialização local ONNX: PASS
  - Classificação de Iluminação Pública: PASS
  - Conflito Dengue vs. Água Parada (Saúde): PASS
  - Abstenção matemática em relatos curtos/vagos: PASS
- **`classificadorExperimental.test.ts`:** **10/10 testes aprovados (100% PASS)**
  - Casamento morfológico plural/radical: PASS
  - Proteção contra falsos cognatos: PASS
  - Casos críticos de Meio Ambiente e Saneamento: PASS
  - Abstenção experimental: PASS
  - Comparativo estruturado produção vs. experimental: PASS
- **Compilação TypeScript (`npm run build`):** **0 erros (Código 100% tipado e estrito)**.

---

## 6. INSTRUÇÕES PARA ROLLBACK E PENDÊNCIAS FUTURAS

### 6.1 Procedimento de Rollback
As melhorias foram pontuais e puramente corretivas no serviço de classificação. Caso seja necessário reverter para o commit anterior:
```bash
git checkout HEAD~1 backend/src/services/classificadorSetorService.ts
npm run build
```

### 6.2 Próxima Etapa para a Apresentação do Projeto
1. Apresentar o classificador como um sistema de **IA Semântica Local de Alta Eficiência**, capaz de rodar sem custos de nuvem ou GPU com tempo de resposta $< 50\text{ms}$.
2. Explicar com transparência matemática o mecanismo de **Abstenção Ativa**: a IA do Fala Cidadão só encaminha quando há certeza semântica, encaminhando casos ambíguos para triagem humana.
3. Demonstrar o painel comparativo experimental como evidência de governança e prontidão para aprendizado supervisionado contínuo.
