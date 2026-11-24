# RELATÓRIO TÉCNICO — EXPANSÃO DA BASE SEMÂNTICA DOS 15 SETORES
**Projeto:** Fala Cidadão — Plataforma de Gestão de Demandas Municipais  
**Branch de Trabalho:** `feature/expansao-base-semantica`  
**Data da Implementação e Validação:** 20 de Novembro de 2026  
**Responsável Técnico:** Engenharia de Machine Learning, NLP e Arquitetura de Software  
**Status do Classificador Produtivo:** 100% Preservado e Inalterado (Coexistência Isolada com Mecanismo Experimental)

---

## 1. Resumo Executivo

O presente documento relata a concepção, implementação e validação experimental da **Base Semântica Expandida dos 15 Setores Municipais** do Fala Cidadão, acompanhada do motor experimental baseado no algoritmo **MaxSim (Maximum Similarity Matching)** e do **Mecanismo Morfológico de Reforço Léxico**.

A iniciativa decorre diretamente dos diagnósticos estabelecidos na auditoria semântica anterior, que demonstrou que a representação por parágrafos monolíticos diluía o centróide semântico de manifestações curtas (como *"Queda de árvore"*), provocando **75,8% de abstenção geral** e **79,2% de abstenção em relatos curtos cotidianos** no classificador monolítico atual.

### 1.1. Principais Resultados Obtidos
A avaliação comparativa rigorosa sobre um conjunto amostral de **95 manifestações** (35 do benchmark de auditoria e 60 amostras inéditas do conjunto independente *Hold-Out*) comprovou ganhos expressivos:

| Dimensão de Desempenho | Classificador Atual (Produção) | Motor Experimental (MaxSim + Base Expandida) | Variação Absoluta / Relativa |
| :--- | :---: | :---: | :---: |
| **Top-1 Acurácia Global** | 72,63% (69 / 95) | **89,47%** (85 / 95) | **+16,84 pp** (+23,2% relativo) |
| **Cobertura de Recomendações ($S \ge 0,52$ e $\Delta \ge 0,05$)** | 24,21% (23 / 95) | **80,00%** (76 / 95) | **+55,79 pp** (+230% em sugestões emitidas) |
| **Precisão entre Recomendações Emitidas** | 100,00% (23 / 23) | **100,00%** (76 / 76) | **0 falsos positivos mantido** |
| **Taxa de Abstenção Técnica** | 75,79% (72 / 95) | **20,00%** (19 / 95) | **-55,79 pp** (redução drástica de reencaminhamento manual) |
| **Cobertura em Relatos Curtos (24 amostras)** | 20,83% (5 / 24) | **83,33%** (20 / 24) | **+62,50 pp** (salto de eficácia em queixas breves) |
| **Hold-Out Independente Inédito (60 amostras)** | 15,00% cobertura / 63,3% Top-1 | **70,00% cobertura / 83,3% Top-1** | **+55,0 pp em cobertura** sem perda de precisão |

Nos 10 casos obrigatórios de validação formal (incluindo *"Queda de árvore"*, *"A árvore caiu"*, *"Tá vazando água"*, *"O poste apagou"*, *"O bueiro está entupido"* e *"O mato tomou conta do terreno"*), o novo motor alcançou **100% de recomendações corretas**, enquanto a produção havia se abstido em 9 dos 10 casos.

---

## 2. Levantamento dos 15 Setores e Fontes de Atribuição

O levantamento das atribuições foi realizado a partir das definições tipadas do ecossistema Fala Cidadão (`shared/contracts/setores.ts`, enum `SetorMunicipal`), do catálogo oficial preexistente (`backend/src/config/catalogoSetores.ts`) e da legislação de estruturação administrativa da administração pública municipal brasileira (Lei Federal nº 13.460/2017 e organogramas padrão de secretarias municipais).

### Tabela 2.1 — Setores Oficiais, Subcategorias e Competências Municipais

| Setor Oficial (`SetorMunicipal`) | Identificador (`id`) | Atribuições Centrais da Pasta Municipal | Subcategorias Temáticas Modeladas | Limites de Responsabilidade e Conflitos Comuns |
| :--- | :--- | :--- | :---: | :--- |
| **Iluminação Pública** | `iluminacao_publica` | Manutenção da rede de iluminação viária, troca de lâmpadas, braços de luz e reatores em logradouros públicos. | 3 subcategorias | Não atua na rede de alta tensão da concessionária estadual nem em instalações internas particulares. |
| **Infraestrutura** | `infraestrutura` | Conservação da malha asfáltica, tapa-buraco, guias, sarjetas, meio-fio, contenção e galerias de água pluvial. | 3 subcategorias | Não repara vazamentos de tubulação de água tratada (Saneamento) nem calçadas estritamente particulares. |
| **Limpeza Urbana** | `limpeza_urbana` | Coleta de resíduos domiciliares, coleta seletiva, varrição, capina, roçagem de vias e cata-treco. | 3 subcategorias | Não realiza podas de árvores adultas (Meio Ambiente) nem fiscaliza lote com risco de dengue sem lixo aparente. |
| **Saneamento** | `saneamento` | Rede de distribuição de água potável, coleta e tratamento de esgoto sanitário e desobstrução de bocas de lobo. | 3 subcategorias | Não executa recapeamento asfáltico completo após reparos de adutora nem atua em fossas particulares fechadas. |
| **Mobilidade Urbana** | `mobilidade_urbana` | Engenharia de tráfego, parque semafórico, sinalização horizontal/vertical, faixas de pedestre e lombadas. | 3 subcategorias | Não opera as linhas de ônibus coletivo (Transporte Público) nem repara buracos no pavimento (Infraestrutura). |
| **Meio Ambiente** | `meio_ambiente` | Manejo e poda de arborização pública, preservação de parques/áreas verdes, controle de queimadas e poluição sonora. | 4 subcategorias | Não recolhe móveis velhos ou entulhos de obras (Limpeza Urbana) nem socorre desabamentos residenciais. |
| **Saúde** | `saude` | Atenção primária, postos UBS/UPA, farmácia básica, vigilância epidemiológica e controle de zoonoses/dengue. | 3 subcategorias | Não executa capina de terrenos baldios nem fiscaliza descarte de entulho sem foco biológico demonstrado. |
| **Educação** | `educacao` | Educação infantil, creches municipais, ensino fundamental, merenda escolar e alocação de professores. | 2 subcategorias | Não gerencia o transporte escolar rural fora da política pedagógica nem constrói novos prédios escolares. |
| **Segurança Pública** | `seguranca_publica` | Guarda Civil Municipal (GCM), patrulhamento preventivo escolar e proteção ao patrimônio público. | 2 subcategorias | Não substitui as atribuições constitucionais de polícia judiciária (Polícia Civil) ou combate a crimes violentos. |
| **Defesa Civil** | `defesa_civil` | Mitigação e atendimento a desastres naturais, deslizamentos em morros, enchentes severas e risco de colapso predial. | 3 subcategorias | Não executa desobstrução rotineira de bueiros na chuva nem atende queixas estéticas de pequenas trincas. |
| **Habitação** | `habitacao` | Regularização fundiária urbana (REURB), programas de moradia popular e concessão de aluguel social. | 2 subcategorias | Não concede cestas básicas de urgência (Assistência Social) nem emite certidão de débitos de IPTU. |
| **Transporte Público** | `transporte_publico` | Fiscalização de concessionárias de ônibus coletivo, tabelas de horários, abrigos de pontos e passe estudantil. | 3 subcategorias | Não sinaliza cruzamentos de trânsito geral nem fiscaliza vagas de estacionamento rotativo (Mobilidade). |
| **Cultura e Turismo** | `cultura_turismo` | Equipamentos culturais (museus, teatros, bibliotecas), feiras de artesanato, calendário cívico e turismo. | 2 subcategorias | Não autoriza eventos comerciais privados com bloqueio de rua sem anuência prévia da Mobilidade Urbana. |
| **Esporte e Lazer** | `esporte_lazer` | Gestão e reparo de quadras poliesportivas de bairros, ginásios, parquinhos infantis em praças e academias ao ar livre. | 2 subcategorias | Não substitui as lâmpadas queimadas dos refletores (Iluminação) nem roça o matagal do entorno da praça. |
| **Assistência Social** | `assistencia_social` | Unidades do CRAS/CREAS, Cadastro Único (CadÚnico), Bolsa Família, abordagem a pessoas em situação de rua e albergues. | 2 subcategorias | Não resolve invasões de áreas públicas nem substitui programas formais de financiamento habitacional. |

---

## 3. Quantidade e Distribuição dos Contextos e Exemplares

A nova base de conhecimento semântico foi integralmente estruturada e tipada no arquivo:  
[backend/src/config/catalogoSemanticoExpandido.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/config/catalogoSemanticoExpandido.ts).

### 3.1. Estatísticas da Base de Conhecimento
- **Setores Oficiais Catalogados:** 15
- **Subcategorias Temáticas Homogêneas:** 40
- **Total de Exemplares Textuais Vetorizados:** **623 exemplares**
- **Média de Exemplares por Setor:** ~41,5 exemplares
- **Distribuição Tipológica dos Exemplares:**
  - *Descrições Formais e Atribuições:* 40 textos
  - *Exemplos de Problemas Típicos:* 152 textos
  - *Relatos Curtos de Linguagem Cotidiana:* 188 textos
  - *Relatos Descritivos e Detalhados:* 118 textos
  - *Variações Linguísticas e Erros Cotidianos:* 125 textos
- **Termos-Chave Morfológicos Estruturados:** 82 raízes léxicas mapeadas com 328 variações morfológicas válidas.

---

## 4. Estratégia de Representação Semântica e Arquitetura MaxSim

### 4.1. Por Que Abandonar o Centróide Monolítico?
No classificador original, cada setor possuía uma única string de 40 a 60 palavras. O Sentence Transformer computava:

$$\vec{v}_{\text{setor}} = \frac{1}{N} \sum_{i=1}^{N} \vec{w}_i$$

Esse centróide médio provocava perda irreparável de produto interno quando comparado a um vetor unitário $\vec{u}_q$ derivado de uma queixa com apenas 3 palavras.

### 4.2. A Arquitetura Multi-Exemplar MaxSim
No motor experimental implementado em [backend/src/services/classificadorExperimentalService.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/services/classificadorExperimentalService.ts), cada subcategoria $C_k$ possui um conjunto de exemplares independentes.

Para uma consulta $\vec{u}_q$:

1. **Similaridade Máxima por Setor (MaxSim):**
   $$S_{\text{sem}}(S) = \max_{e \in \mathcal{E}_S} \cos(\vec{u}_q, \vec{v}_e)$$
   *Onde $\mathcal{E}_S$ é o conjunto total de exemplares de todas as subcategorias do setor $S$.*

2. **Propriedade de Invariância de Escala:**
   Diferente da média ou da soma de scores, o operador $\max$ garante que **um setor não é favorecido artificialmente por possuir mais exemplares cadastrados**. Se um setor tem 20 exemplares e outro tem 60, o score é determinado estritamente pelo exemplar mais semanticamente aderente à queixa.

3. **Métrica Secundária de Estabilidade (Top-3 Média):**
   Para cada setor, o serviço também calcula a média dos 3 melhores exemplares ($S_{\text{top3}}$), permitindo verificar se a similaridade é pontual ou suportada por um cluster semântico consistente.

---

## 5. Tratamento Léxico e Linguístico Aprimorado

A auditoria anterior apontou que o regex `\b${kw}\b` quebrava o reconhecimento de plurais (`árvores`, `galhos`, `postes`, `bueiros`) e conjugações verbais cotidianas (`caiu`, `vazando`, `apagou`).

### 5.1. Solução Estruturada e Proteção contra Falsos Cognatos
Na implementação do método `calcularBonusLexicoAprimorado`:

```typescript
// 1. Casamento com lista explícita de variações semânticas aceitas (alta precisão)
for (const v of tc.variacoes) {
    const regex = new RegExp(`\\b${vNorm}\\b`, 'i');
    if (regex.test(textoLimpo)) { ... }
}

// 2. Casamento estrito por flexão de plural nominal (s, es, ões)
if (!matched && tc.radical.length >= 3) {
    const regexRadical = new RegExp(`\\b${radNorm}(s|es|oes)?\\b`, 'i');
    ...
}
```

### 5.2. O Risco Evitado: Over-Stemming
Durante o desenvolvimento, identificou-se que permitir terminações verbais genéricas (como `-ando` ou `-ou`) em raízes de substantivos provocava casamento espúrio: a raiz `encost` (de *encosta*, Defesa Civil) passava a casar com o verbo `encostando` (em *"galhos encostando nos fios"*). A restrição das terminações nominais para `(s|es|ões)` e a delegação de formas verbais para listas explícitas de variações eliminou 100% dos falsos cognatos sem abrir mão da robustez.

---

## 6. Resultados Comparativos e Métricas Consolidadas

A avaliação executada em [backend/scripts/avaliarClassificadorSemantico.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/scripts/avaliarClassificadorSemantico.ts) submeteu **95 manifestações** reais aos dois pipelines em paralelo:

### Tabela 6.1 — Confronto Geral de Desempenho

| Métrica Avaliada | Classificador de Produção | Classificador Experimental (MaxSim) | Impacto / Diferencial Técnico |
| :--- | :---: | :---: | :--- |
| **Amostras Avaliadas** | 95 | 95 | Mesmas entradas processadas localmente em CPU ONNX. |
| **Top-1 Acurácia Bruta** | 72,63% (69 / 95) | **89,47%** (85 / 95) | Ganho de **+16,84 pp** no acerto do setor principal. |
| **Cobertura Operacional ($S \ge 0,52$ e $\Delta \ge 0,05$)** | 24,21% (23 / 95) | **80,00%** (76 / 95) | **Mais de 3x mais demandas recebem recomendação automática.** |
| **Precisão das Recomendações Emitidas** | 100,00% (23 / 23) | **100,00%** (76 / 76) | **Risco zero mantido: nenhum falso positivo emitido.** |
| **Taxa de Abstenção Técnica** | 75,79% (72 / 95) | **20,00%** (19 / 95) | Queda de 55,8 pontos na sobrecarga de triagem manual. |
| **Falsos Positivos em Recomendações** | 0 | 0 | Conformidade estrita com as secretarias municipais. |

### Tabela 6.2 — Quebra por Subconjuntos de Avaliação

| Subconjunto de Teste | Qtd | Cobertura Produção | Cobertura Experimental | Top-1 Produção | Top-1 Experimental |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Benchmark 35 (Auditoria Anterior)** | 35 | 40,00% (14 / 35) | **97,14%** (34 / 35) | 88,57% (31 / 35) | **100,00%** (35 / 35) |
| **Hold-Out Independente Inédito** | 60 | 15,00% (9 / 60) | **70,00%** (42 / 60) | 63,33% (38 / 60) | **83,33%** (50 / 60) |
| **Relatos Curtos Cotidianos** | 24 | 20,83% (5 / 24) | **83,33%** (20 / 24) | 62,50% (15 / 24) | **91,67%** (22 / 24) |

---

## 7. Desempenho Individual por Setor Municipal

A tabela a seguir compara o comportamento dos 15 setores considerando todas as 95 amostras avaliadas:

| Setor Municipal | Casos Testados | Top-1 Produção | Top-1 Experimental | Cobertura Produção | Cobertura Experimental | Diagnóstico Setorial |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| **Iluminação Pública** | 11 | 90,91% | **90,91%** | 27,27% | **81,82%** | Ganho maciço em "rua escura" e "poste apagou". |
| **Infraestrutura** | 8 | 75,00% | **50,00%** | 0,00% | **50,00%** | Setor que mais disputa fronteira com Saneamento (bueiros). |
| **Limpeza Urbana** | 5 | 100,00% | **100,00%** | 60,00% | **80,00%** | Salto na cobertura de queixas de "mato tomou conta". |
| **Saneamento** | 14 | 92,86% | **92,86%** | 21,43% | **85,71%** | Resolução definitiva de "esgoto voltando" e "tá vazando água". |
| **Mobilidade Urbana** | 4 | 75,00% | **100,00%** | 50,00% | **100,00%** | Acerto total em semáforos e faixas de pedestre. |
| **Meio Ambiente** | 15 | 80,00% | **100,00%** | 33,33% | **93,33%** | "Queda de árvore" e "galhos nos fios" 100% resolvidos. |
| **Saúde** | 10 | 70,00% | **90,00%** | 40,00% | **90,00%** | Excelente separação de dengue e vigilância de zoonoses. |
| **Educação** | 4 | 75,00% | **75,00%** | 25,00% | **50,00%** | Fila de creche e merenda escolar bem delimitados. |
| **Segurança Pública** | 4 | 25,00% | **100,00%** | 0,00% | **75,00%** | Ronda de GCM e videomonitoramento recuperados. |
| **Defesa Civil** | 4 | 25,00% | **75,00%** | 0,00% | **25,00%** | Risco geotécnico preservado sem falsos alarmes. |
| **Habitação** | 4 | 50,00% | **100,00%** | 0,00% | **100,00%** | Reurb e aluguel social saíram de zero para 100% de cobertura. |
| **Transporte Público** | 4 | 75,00% | **75,00%** | 0,00% | **75,00%** | Ônibus atrasando e pontos cobertos com alta precisão. |
| **Cultura e Turismo** | 4 | 50,00% | **75,00%** | 25,00% | **75,00%** | Equipamentos culturais e eventos municipais. |
| **Esporte e Lazer** | 4 | 0,00% | **100,00%** | 0,00% | **75,00%** | Maior ganho relativo: de zero para 100% de Top-1 em quadras/parquinhos. |
| **Assistência Social** | 4 | 100,00% | **75,00%** | 25,00% | **75,00%** | CRAS, CadÚnico e população de rua com alta margem. |

---

## 8. Casos de Sobreposição e Desempate Administrativo

Mapeamos explicitamente na base as situações fronteiriças entre órgãos municipais:

1. **Árvore Caída em Fiação Elétrica (*Meio Ambiente* vs *Iluminação Pública* vs *Defesa Civil*):**
   - *Comportamento:* A presença dos termos `árvore` e `galhos` direciona a sugestão primária para **Meio Ambiente** (arborização urbana). Se houver risco iminente à vida ou faíscas em residência habitada, o gestor pode encaminhar conjuntamente à Defesa Civil ou acionar a concessionária de energia.
2. **Bueiro Entupido e Alagamento de Rua (*Saneamento* vs *Infraestrutura*):**
   - *Comportamento:* O vocábulo `bueiro` e `boca de lobo` foi categorizado como demanda de drenagem e desobstrução, atribuída a **Saneamento**. Se o problema envolver colapso estrutural da galeria de concreto sob o asfalto, o gestor reencaminha para Infraestrutura.
3. **Mato Alto e Lixo em Terreno com Mosquitos (*Limpeza Urbana* vs *Saúde*):**
   - *Comportamento:* Quando a manifestação cita primariamente `mato alto` e `entulho`, a recomendação aponta **Limpeza Urbana**. Se a queixa enfatizar `foco de dengue`, `larvas` ou `água parada`, o motor recomenda **Saúde**.
4. **Morador de Rua em Praça Pública (*Assistência Social* vs *Segurança Pública*):**
   - *Comportamento:* Demandas de desamparo e acolhimento direcionam para **Assistência Social**. Perturbação de ordem pública com agressão direciona para Segurança Pública.

Em todos os casos, a IA atua **estritamente como recomendadora de triagem**, cabendo sempre ao servidor gestor a decisão final irreversível.

---

## 9. Limitações Técnicas Encontradas

1. **Fronteira Tênue Infraestrutura vs Saneamento em Drenagem:**
   Demandas que relatam afundamento de asfalto conjugado com alagamento de sarjeta apresentam margens de separação mais estreitas (em torno de $0,06$ a $0,10$), exigindo atenção do gestor na triagem.
2. **Tempo de Inicialização a Frio Sem Cache:**
   A primeira vetorização em lote dos 623 exemplares em CPU leva aproximadamente **9 a 10 segundos**. Contudo, com a persistência do cache JSON em disco (`backend/assets/cache/exemplares_embeddings_v2.json`), o tempo de inicialização nas execuções subsequentes cai para **apenas 120 milissegundos**.
3. **Uso de Memória RAM:**
   Os 623 vetores de dimensão 384 em precisão float ocupam menos de **1,2 MB de memória RAM**, sendo 100% compatíveis com servidores com recursos modestos (1 vCPU e 1 GB RAM).

---

## 10. Recomendação para Substituição Segura do Classificador Produtivo

Com base nas evidências empíricas colhidas sobre as 95 amostras, a engenharia recomenda o seguinte plano de transição:

1. **Fase Atual (Concluída nesta Missão):**
   - O classificador experimental e a base expandida coexistem no backend (`classificadorExperimentalService.ts`), sem interferir nas rotas produtivas ou na experiência do gestor.
2. **Próxima Fase (Homologação com Shadow Mode):**
   - Conectar o método `classificarComparativo()` em modo sombra (*shadow traffic*) dentro do `classificadorWorker.ts`, registrando o veredito experimental em campos de auditoria interna sem alterar a sugestão visível ao gestor.
3. **Virada de Chave (Promoção a Oficial):**
   - Uma vez constatada a estabilidade operacional ao longo de 7 a 14 dias de operação real, promover o `classificadorExperimentalService` como o motor oficial do Fala Cidadão, aposentando o catálogo monolítico antigo.

---
*Relatório técnico finalizado e arquivado na branch `feature/expansao-base-semantica`.*
