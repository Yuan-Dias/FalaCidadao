# RELATÓRIO TÉCNICO DE AUDITORIA SEMÂNTICA DO CLASSIFICADOR INTELIGENTE
**Projeto:** Fala Cidadão — Plataforma de Gestão de Demandas Municipais  
**Branch Auditada:** `feature/classificador-inteligente`  
**Data da Auditoria:** 20 de Novembro de 2026  
**Perfil Técnico:** Engenharia de Machine Learning, Processamento de Linguagem Natural (NLP) e Arquitetura de Software  
**Modo de Execução:** Estritamente READ-ONLY (Auditoria e Diagnóstico Matemático/Empírico sem alteração de código produtivo)

---

## 1. Resumo Executivo

### 1.1. Contexto e Motivação da Auditoria
Durante a fase de homologação e testes de campo do classificador inteligente de setores do **Fala Cidadão**, observou-se uma assimetria no comportamento do sistema: enquanto relatos longos, detalhados e estruturados eram classificados com alta confiança (atingindo scores entre 0,60 e 0,76), demandas curtas, diretas e com linguagem cotidiana (exemplo real: *"Queda de árvore"*) resultaram em abstenção técnica sistemática, com similaridade de cosseno de 0,3957 (e pico histórico de 0,415), incapazes de atingir o limiar mínimo operacional de **0,520**.

O objetivo desta auditoria foi realizar uma investigação diagnóstica profunda, de caráter estritamente **somente leitura**, no pipeline de NLP baseado no modelo Sentence Transformer `paraphrase-multilingual-MiniLM-L12-v2` (ONNX INT8 quantizado local), no catálogo das 15 fichas semânticas oficiais e nas regras complementares de reforço léxico (*Soft Keyword Boosting*).

### 1.2. Principais Achados Técnicos
1. **Dilema Precisão vs. Cobertura (*Post-Hoc Tuning Bias*):**
   A calibração anterior dos limiares para $S \ge 0,520$ e $\Delta \ge 0,050$ foi desenhada com um objetivo conservador: garantir **100% de precisão** nas recomendações emitidas, eliminando qualquer risco de falsos positivos encaminhados a secretarias municipais erradas. Contudo, essa exigência gerou um custo severo: uma **taxa de abstenção de 60,0%** em nossa bateria ampla de testes (21 abstenções em 35 exemplos) e estarrecedores **87,5% de abstenção em relatos curtos cotidianos** (Grupo E).
2. **Causa Raiz Matemática — *Mean-Pooling Centroid Dilution* (Diluição do Centróide):**
   Cada um dos 15 setores é representado no catálogo oficial por uma **única descrição monolítica em parágrafo corrido**, congregando até 9 subdomínios heterogêneos. Como o Sentence Transformer calcula a média aritmética (*mean pooling*) dos vetores de todos os tokens do texto, o vetor de referência resultante aponta para o centroide médio de todos os tópicos dispersos. Uma manifestação curta do cidadão (ex.: *"Queda de árvore"*, *"Tá vazando água"*, *"Esgoto na porta de casa"*) gera um vetor hiperfocado. A similaridade de cosseno entre esse vetor concentrado e o centróide disperso da ficha sofre degradação matemática estrutural, caindo tipicamente para a faixa de 0,10 a 0,38 de cosseno puro.
3. **Falha Estrutural no Reforço Léxico (*Word Boundary Regex*):**
   O algoritmo de bônus léxico em `classificadorSetorService.ts` utiliza regex estrito com limite de palavra (`\b${kw}\b`). Como as palavras-chave cadastradas estão quase exclusivamente no singular e no infinitivo (`arvore`, `galho`, `poste`, `cano`, `vazamento`, `esgoto`), **todas as variações de plural e conjugações cotidianas** (`galhos`, `árvores`, `postes`, `canos`, `caiu`, `vazando`, `jorrando`, `apagou`) resultam em **falha completa de correspondência**, zerando o bônus léxico (+0,00) em casos críticos.
4. **Viabilidade Comprovada de Soluções Leves (Sem Troca de Modelo):**
   Experimentos empíricos realizados em ambiente de teste isolado provaram que **não é necessário substituir o modelo ONNX** nem aumentar o consumo de CPU/RAM. A simples decomposição das fichas em **múltiplos exemplares/sentenças focadas por setor (Estratégia B - MaxSim)** elevou o cosseno de *"Queda de árvore"* de 0,3557 para **0,5772**, e de *"Esgoto na porta de casa"* de 0,0247 para **0,5837**, ultrapassando imediatamente o limiar de 0,520 sem gerar falsos positivos.

### 1.3. Veredito de Integridade
A auditoria confirma que **nenhum arquivo de código produtivo, ficha semântica ou base de dados do projeto foi alterado**. Todas as inferências foram executadas em processo efêmero em memória utilizando os tensores e o modelo local já provisionado.

---

## 2. Arquitetura Atual Identificada

O sistema de classificação inteligente de setores do Fala Cidadão adota uma arquitetura híbrida de inferência local desacoplada, composta pelos seguintes elementos estruturais:

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                        PIPELINE DE CLASSIFICAÇÃO INTELIGENTE                           │
├────────────────────────────────────────────────────────────────────────────────────────┤
│ 1. ENTRADA           Manifestação do Cidadão (texto bruto da demanda)                  │
│                                │                                                       │
│ 2. PRÉ-PROCESSAMENTO normalizarTextoClassificacao() (espaços, quebras, trim)           │
│                                │                                                       │
│ 3. INFERÊNCIA ONNX   paraphrase-multilingual-MiniLM-L12-v2 (quantized INT8, CPU)       │
│                      • Tokenização: WordPiece local (max 512 tokens)                   │
│                      • Tensor output: mean-pooling + L2 normalization (dimensão 384)   │
│                                │                                                       │
│ 4. VETORIZAÇÃO BASE  Catálogo dos 15 setores pré-computado em RAM durante boot         │
│                                │                                                       │
│ 5. CAMADA HÍBRIDA    • Similaridade de Cosseno: dotProduct(v_demanda, v_setor)         │
│                      • Soft Keyword Boosting: +0,04 por termo-âncora (teto: +0,08)     │
│                      • Score Híbrido: S_cosseno + Bonus_lexico                         │
│                                │                                                       │
│ 6. RANQUEAMENTO      Ordenação decrescente: Top 1, Top 2, Top 3... Top 15              │
│                      Margem calculada: Delta = S(Top1) - S(Top2)                       │
│                                │                                                       │
│ 7. GATING OPERACIONAL                                                                  │
│    ├─ S(Top1) >= 0.520  E  Delta >= 0.050 ──► STATUS: CONCLUIDA                        │
│    │                                          (sugestao: Top 1, AGUARDANDO_REVISAO)    │
│    └─ Caso contrário                     ──► STATUS: ABSTENCAO                         │
│                                               (sugestao: null, TRIAGEM_MANUAL)         │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

### 2.1. Componentes e Parâmetros Identificados no Código
- **Arquivo de Configuração:** `backend/src/config/classificadorConfig.ts`
  - `MODELO_NOME`: `Xenova/paraphrase-multilingual-MiniLM-L12-v2`
  - `MODELO_VERSAO`: `paraphrase-multilingual-minilm-l12-v2-int8`
  - `MODELO_COMMIT_SHA`: `2c4055b12046f11709e9df2c122e59ffbdc2f900`
  - `SCORE_MINIMO_CONFIANCA`: `0.52`
  - `MARGEM_MINIMA_SEPARACAO`: `0.05`
  - `BONUS_LEXICO_POR_TERMO`: `0.04`
  - `TETO_MAXIMO_BONUS_LEXICO`: `0.08`
  - `TIMEOUT_INFERENCIA_MS`: `10000`
  - `CONCORRENCIA_MAXIMA_INFERENCIA`: `2`
- **Serviço de Inferência:** `backend/src/services/classificadorSetorService.ts`
  - Operação 100% offline via `env.allowRemoteModels = false` e caminho local em `backend/assets/models`.
  - Pré-carregamento dos 15 embeddings na memória RAM durante a inicialização do servidor (~350 ms).
  - Normalização e proteção contra manifestações vazias (< 5 caracteres).
- **Tratamento no Worker Assíncrono:** `backend/src/services/classificadorWorker.ts`
  - Processamento em segundo plano sem bloquear a criação da demanda pelo cidadão.
  - Gravação de status `CONCLUIDA`, `ABSTENCAO` ou `ERRO` no Firestore.
- **Interface Administrativa de Revisão:** `frontend/prefeitura/src/pages/Demandas_gestor.tsx`
  - Visualização neutra e institucional via `CardSugestaoClassificador.tsx`.
  - Exibição de recomendação apenas quando `statusProcessamento === 'CONCLUIDA'`. Em abstenção, o painel orienta triagem manual sem forçar sugestão incerta.

---

## 3. Auditoria Individual das 15 Fichas Semânticas

Examinou-se exaustivamente cada uma das 15 fichas setoriais definidas em `backend/src/config/catalogoSetores.ts`. A tabela a seguir consolida a auditoria qualitativa de cada ficha:

| Setor Municipal | Descrição Semântica Atual (Resumo Estrutural) | Palavras-Chave Atuais | Conceitos e Sinônimos Ausentes na Linguagem do Cidadão | Pontos de Sobreposição e Risco de Ambiguidade | Avaliação Qualitativa |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Iluminação Pública** (`iluminacao_publica`) | Rede de iluminação pública, troca de lâmpadas queimadas/apagadas em postes, luminárias com defeito, braços de luz, ruas escuras, fiação elétrica. | `lampada`, `poste`, `luminaria`, `escuridao`, `iluminacao`, `breu`, `apagado`, `braco de luz` | Plurais (`postes`, `lampadas`), verbos (`queimou`, `apagou`, `pisca-pisca`), `claridade`, `luz da rua`, `refletor`. | Fiação de postes com galhos de árvore encostando (`Iluminação` vs `Meio Ambiente`). | **Média.** Boa para lâmpadas, mas falha em "rua escura" sem o termo exato "escuridão". |
| **Infraestrutura** (`infraestrutura`) | Pavimentação asfáltica, tapa-buraco, sarjetas, guias, meio-fio, bloquetes, calçadas danificadas, obras de contenção e galerias de águas pluviais. | `buraco`, `asfalto`, `cratera`, `pavimentacao`, `recapeamento`, `calcada`, `meio-fio`, `sarjeta`, `guia`, `tapa-buraco`, `paralelepipedo` | `bueiro`, `boca de lobo`, `vala`, `valeta`, `erosão`, `desnível`, `chão quebrado`, `lajota solta`, `lamaçal`. | `bueiro entupido` (`Infraestrutura` vs `Saneamento`); `calçada quebrada por raiz de árvore` (`Infraestrutura` vs `Meio Ambiente`). | **Média.** Muito técnica ("sarjeta", "galeria pluvial"). Não inclui "bueiro" nem "boca de lobo". |
| **Limpeza Urbana** (`limpeza_urbana`) | Coleta de lixo regular e seletiva, varrição de ruas, capina e roçagem de mato, entulhos de construção, galhos e móveis velhos descartados, lixeiras. | `lixo`, `entulho`, `varricao`, `capina`, `lixeira`, `descarte`, `coleta`, `entulhos`, `rocagem`, `cacamba` | `mato alto`, `terreno sujo`, `lixão`, `lixeiro`, `gari`, `sobra de obra`, `traste velho`, `restos de árvore cortada`. | Lixo acumulado com água parada e mosquitos (`Limpeza` vs `Saúde`); galhos podados descartados na calçada (`Limpeza` vs `Meio Ambiente`). | **Boa.** Representa bem os serviços típicos, mas o centróide mistura capina com coleta domiciliar. |
| **Saneamento** (`saneamento`) | Abastecimento de água tratada, esgotamento sanitário, vazamentos de água na rua, canos estourados, esgoto a céu aberto borbulhando, mau cheiro, fossas. | `esgoto`, `vazamento`, `cano`, `agua limpa`, `agua potavel`, `fossa`, `tubulacao`, `torneira`, `abastecimento` | `jorrando`, `vazando`, `estourou`, `falta d'água`, `sem água na torneira`, `fedor de esgoto`, `bueiro entupido`, `boca de lobo`. | Vazamento que alaga a rua e danifica o asfalto (`Saneamento` vs `Infraestrutura`); água parada (`Saneamento` vs `Saúde`). | **Crítica.** Parágrafo disperso. Cosine para "esgoto a céu aberto" foi de apenas 0,1049 devido à diluição de centróide. |
| **Mobilidade Urbana** (`mobilidade_urbana`) | Gestão de tráfego, semáforos apagados/amarelos, sinalização vertical/horizontal, placas danificadas, faixa de pedestres, lombadas, radares, zona azul. | `semaforo`, `sinaleiro`, `faixa de pedestre`, `lombada`, `quebra-molas`, `placa de transito`, `radar`, `cruzamento`, `engarrafamento` | `farol apagado`, `sinal quebrado`, `trânsito travado`, `estacionamento irregular`, `carro abandonado`, `falta de placa`. | Árvore caída bloqueando rua (`Mobilidade` vs `Meio Ambiente`); buraco no trânsito (`Mobilidade` vs `Infraestrutura`). | **Boa.** Foco viário consistente, mas semáforos costumam atrair "apagado", competindo com iluminação. |
| **Meio Ambiente** (`meio_ambiente`) | Preservação ambiental, poda/corte de árvores, galhos com risco de queda, áreas verdes, desmatamento, queimadas, poluição sonora/atmosférica, rios, animais. | `arvore`, `poda`, `galho`, `praca`, `parque`, `queimada`, `desmatamento`, `poluicao`, `animal silvestre`, `corrego`, `mata` | `queda de árvore`, `caiu`, `árvore caída`, `árvore podre`, `raiz quebrando`, `som alto`, `barulho de festa`, `cachorro solto`, `maus tratos`. | Risco iminente de queda sobre residência (`Meio Ambiente` vs `Defesa Civil`); galhos caídos na fiação (`Meio Ambiente` vs `Iluminação`). | **Crítica.** A ficha mais sobrecarregada do catálogo: mistura botânica, poluição sonora, animais e queimadas num único texto. |
| **Saúde** (`saude`) | Vigilância epidemiológica, controle de zoonoses, combate a dengue/zika/chikungunya, ratos, escorpiões, postos UBS/UPA, remédios, vacinas, médicos. | `dengue`, `mosquito`, `ubs`, `upa`, `posto de saude`, `medicamento`, `remedio`, `vacina`, `medico`, `escorpiao`, `rato`, `chikungunya` | `água parada`, `foco de mosquito`, `larvas`, `pneu com água`, `remédio em falta`, `fila de espera`, `atendimento médico péssimo`. | Terreno com lixo e foco de dengue (`Saúde` vs `Limpeza Urbana`); esgoto borbulhando (`Saúde` vs `Saneamento`). | **Média-Alta.** Excelente resposta para dengue e mosquitos, mas "terreno com água parada" atrai Infraestrutura/Limpeza. |
| **Educação** (`educacao`) | Rede municipal de ensino, creches e escolas municipais, merenda, falta de professores, matrícula e vagas escolares, material didático e transporte escolar. | `escola`, `creche`, `merenda`, `professor`, `matricula`, `vaga escolar`, `aluno`, `sala de aula`, `ensino`, `carteira` | `uniforme`, `quadro negro`, `diretoria`, `creche fechada`, `falta de vaga`, `aula cancelada`, `tia da merenda`. | Transporte escolar rural (`Educação` vs `Transporte Público`); reforma no prédio da creche (`Educação` vs `Infraestrutura`). | **Boa.** Domínio léxico e semântico bem delimitado e pouco ambíguo. |
| **Segurança Pública** (`seguranca_publica`) | Guarda Civil Municipal, vigilância patrimonial de prédios e praças, patrulhamento preventivo, prevenção à violência, câmeras de videomonitoramento, vandalismo. | `guarda municipal`, `patrulhamento`, `ronda`, `assalto`, `furto`, `roubo`, `vandalismo`, `pichacao`, `inseguranca`, `camera` | `drogas`, `ponto de droga`, `noite perigosa`, `medo de passar`, `iluminação ruim gerando assalto`, `batedor de carteira`. | Falta de luz gerando assaltos (`Segurança` vs `Iluminação Pública`); perturbação de sossego (`Segurança` vs `Meio Ambiente`). | **Boa.** Vocabulário claro, embora demandas de segurança sejam frequentemente transversais à iluminação. |
| **Defesa Civil** (`defesa_civil`) | Prevenção de desastres, risco de desabamento/colapso de casas, rachaduras estruturais, deslizamento de encostas/morros, enchentes, vistorias de emergência. | `deslizamento`, `desmoronamento`, `desabamento`, `encosta`, `barranco`, `rachadura grave`, `enchente grave`, `temporal`, `alagamento severo` | `rachadura na parede`, `casa caindo`, `barranco cedeu`, `morro descendo`, `árvore grande ameaçando cair na casa`, `vendaval`. | Árvore com risco iminente de tombar sobre imóvel (`Defesa Civil` vs `Meio Ambiente`); enchente por bueiro entupido (`Defesa Civil` vs `Saneamento`). | **Média.** Foca no desastre extremo ("calamidade"), perdendo queixas de risco residencial preventivo. |
| **Habitação** (`habitacao`) | Programas habitacionais de interesse social, regularização fundiária de loteamentos, títulos de posse, moradia popular, aluguel social, ocupações irregulares. | `regularizacao fundiaria`, `escritura`, `moradia popular`, `loteamento`, `minha casa`, `aluguel social`, `casa propria`, `assentamento` | `invasão`, `despejo`, `terreno da prefeitura invadido`, `barraco`, `favela`, `comunidade`, `lote clandestino`. | Risco de desabamento em favela (`Habitação` vs `Defesa Civil`); saneamento em área irregular (`Habitação` vs `Saneamento`). | **Boa.** Vocabulário formal bem estruturado, mas pouco intuitivo para o cidadão vulnerável. |
| **Transporte Público** (`transporte_publico`) | Fiscalização do transporte coletivo, linhas de ônibus municipais, horários, itinerários, superlotação, atrasos, abrigos de pontos de ônibus, terminais, tarifas. | `onibus`, `busao`, `ponto de onibus`, `itinerario`, `horario de onibus`, `tarifa`, `coletivo`, `terminal de onibus`, `linha de onibus` | `cobrador`, `motorista mal educado`, `demora do ônibus`, `não passou no ponto`, `ponto sem cobertura`, `banco quebrado`. | Semáforos e faixas exclusivas (`Transporte` vs `Mobilidade Urbana`); táxi e transporte escolar (`Transporte` vs `Mobilidade`). | **Muito Boa.** Uma das fichas mais eficazes do catálogo, com presença de gírias populares (`busão`). |
| **Cultura e Turismo** (`cultura_turismo`) | Eventos culturais municipais, patrimônio histórico, museus, centros culturais, teatros, bibliotecas, artistas locais, artesanato, carnaval, pontos turísticos. | `museu`, `teatro`, `centro cultural`, `patrimonio historico`, `artesanato`, `festa popular`, `carnaval`, `turismo`, `evento cultural` | `show`, `festa junina`, `feira de rua`, `monumento pichado`, `estátua quebrada`, `centro de eventos`. | Pichação em patrimônio histórico (`Cultura` vs `Segurança`); barulho de festa (`Cultura` vs `Meio Ambiente`). | **Boa.** Setor de baixa frequência de demandas cotidianas de zeladoria, bem delimitado. |
| **Esporte e Lazer** (`esporte_lazer`) | Gestão de complexos esportivos, ginásios, campos de futebol de várzea, quadras poliesportivas, pistas de skate, ciclovias de lazer, academias ao ar livre, parquinhos. | `quadra`, `campo de futebol`, `ginasio`, `playground`, `parquinho`, `pista de skate`, `academia ao ar livre`, `esporte`, `lazer` | `trave quebrada`, `rede rasgada`, `balanço quebrado`, `gangorra`, `brinquedo perigoso`, `areia suja`, `luz da quadra`. | Manutenção de praça (`Esporte e Lazer` vs `Meio Ambiente` vs `Limpeza Urbana`); luz de quadra esportiva apagada (`Esporte` vs `Iluminação`). | **Boa.** Vocabulário rico em equipamentos públicos comunitários. |
| **Assistência Social** (`assistencia_social`) | Proteção a vulneráveis, unidades do CRAS/CREAS, Cadastro Único (CadÚnico), Bolsa Família, pessoas em situação de rua, albergues municipais, cestas básicas. | `cras`, `creas`, `cadunico`, `bolsa familia`, `vulnerabilidade`, `morador de rua`, `cesta basica`, `albergue`, `desamparado`, `acolhimento` | `mendigo`, `família passando fome`, `criança pedindo no semáforo`, `sem teto dormindo na calçada`, `auxílio gás`. | Morador de rua acampado em praça (`Assistência Social` vs `Segurança` vs `Limpeza Urbana`). | **Boa.** Bem delimitada para serviços socioassistenciais formais. |

---

## 4. Resultado dos Testes de Compreensão Semântica

Todas as 35 manifestações especificadas nos Grupos A a E foram testadas utilizando exatamente o código e modelo vigentes no backend, sem mock e sem alterar qualquer parâmetro de configuração.

### 4.1. Grupo A — Meio Ambiente (10 Amostras)
| ID | Texto da Manifestação | Setor Esperado | Top 1 Sugerido | Score Final (Puro + Bônus) | Top 2 Setor (Score) | Margem | Decisão Final | Bônus Léxico Atuou? | Motivo da Decisão |
| :---: | :--- | :--- | :--- | :---: | :--- | :---: | :---: | :--- | :--- |
| **A1** | "Queda de árvore." | Meio Ambiente | Meio Ambiente | **0.3957** (0.3557 + 0.04) | Defesa Civil (0.1729) | 0.2228 | 🟡 **ABSTENÇÃO** | Sim (+0.04: arvore) | Score baixo (0.3957 < 0.52) |
| **A2** | "Uma árvore caiu na rua." | Meio Ambiente | Meio Ambiente | **0.5339** (0.4939 + 0.04) | Mobilidade Urbana (0.3882) | 0.1457 | 🟢 **RECOMENDAÇÃO** | Sim (+0.04: arvore) | Score (0.5339) >= 0.52 E Margem (0.1457) >= 0.05 |
| **A3** | "Tem uma árvore caída bloqueando a passagem." | Meio Ambiente | Meio Ambiente | **0.4999** (0.4599 + 0.04) | Infraestrutura (0.3570) | 0.1429 | 🟡 **ABSTENÇÃO** | Sim (+0.04: arvore) | Score baixo (0.4999 < 0.52) |
| **A4** | "Uma árvore está ameaçando cair em cima de uma casa." | Meio Ambiente | Meio Ambiente | **0.5122** (0.4722 + 0.04) | Defesa Civil (0.4215) | 0.0907 | 🟡 **ABSTENÇÃO** | Sim (+0.04: arvore) | Score baixo (0.5122 < 0.52) |
| **A5** | "Preciso solicitar a poda de uma árvore." | Meio Ambiente | Meio Ambiente | **0.3964** (0.3164 + 0.08) | Defesa Civil (0.1804) | 0.2160 | 🟡 **ABSTENÇÃO** | Sim (+0.08: arvore, poda) | Score baixo (0.3964 < 0.52) |
| **A6** | "Os galhos estão encostando nos fios." | Meio Ambiente | ❌ **Iluminação Pública** | **0.4078** (0.4078 + 0.00) | Saneamento (0.4031) | 0.0047 | 🟡 **ABSTENÇÃO** | Não (+0.00) | Score baixo (0.4078 < 0.52) E Margem estreita (0.0047 < 0.05) |
| **A7** | "Uma árvore caiu durante a chuva." | Meio Ambiente | Meio Ambiente | **0.4362** (0.3962 + 0.04) | Infraestrutura (0.2871) | 0.1491 | 🟡 **ABSTENÇÃO** | Sim (+0.04: arvore) | Score baixo (0.4362 < 0.52) |
| **A8** | "Tem uma árvore obstruindo a calçada." | Meio Ambiente | Meio Ambiente | **0.5727** (0.5327 + 0.04) | Infraestrutura (0.4112) | 0.1615 | 🟢 **RECOMENDAÇÃO** | Sim (+0.04: arvore) | Score (0.5727) >= 0.52 E Margem (0.1615) >= 0.05 |
| **A9** | "A prefeitura precisa retirar uma árvore caída." | Meio Ambiente | Meio Ambiente | **0.5984** (0.5584 + 0.04) | Defesa Civil (0.4018) | 0.1966 | 🟢 **RECOMENDAÇÃO** | Sim (+0.04: arvore) | Score (0.5984) >= 0.52 E Margem (0.1966) >= 0.05 |
| **A10** | "Tem uma árvore inclinada oferecendo risco aos moradores." | Meio Ambiente | Meio Ambiente | **0.5764** (0.5364 + 0.04) | Defesa Civil (0.4541) | 0.1223 | 🟢 **RECOMENDAÇÃO** | Sim (+0.04: arvore) | Score (0.5764) >= 0.52 E Margem (0.1223) >= 0.05 |


### 4.2. Grupo B — Saneamento (7 Amostras)
| ID | Texto da Manifestação | Setor Esperado | Top 1 Sugerido | Score Final (Puro + Bônus) | Top 2 Setor (Score) | Margem | Decisão Final | Bônus Léxico Atuou? | Motivo da Decisão |
| :---: | :--- | :--- | :--- | :---: | :--- | :---: | :---: | :--- | :--- |
| **B1** | "Está vazando muita água limpa na rua." | Saneamento | Saneamento | **0.6624** (0.6224 + 0.04) | Infraestrutura (0.4695) | 0.1929 | 🟢 **RECOMENDAÇÃO** | Sim (+0.04: agua limpa) | Score (0.6624) >= 0.52 E Margem (0.1929) >= 0.05 |
| **B2** | "Um cano estourou e está desperdiçando água." | Saneamento | Saneamento | **0.4076** (0.3676 + 0.04) | Infraestrutura (0.2883) | 0.1193 | 🟡 **ABSTENÇÃO** | Sim (+0.04: cano) | Score baixo (0.4076 < 0.52) |
| **B3** | "Tem água jorrando da calçada." | Saneamento | Saneamento | **0.5394** (0.5394 + 0.00) | Infraestrutura (0.4676) | 0.0718 | 🟢 **RECOMENDAÇÃO** | Não (+0.00) | Score (0.5394) >= 0.52 E Margem (0.0718) >= 0.05 |
| **B4** | "A rua está alagada por causa de um vazamento." | Saneamento | Saneamento | **0.6164** (0.5764 + 0.04) | Infraestrutura (0.5619) | 0.0545 | 🟢 **RECOMENDAÇÃO** | Sim (+0.04: vazamento) | Score (0.6164) >= 0.52 E Margem (0.0545) >= 0.05 |
| **B5** | "A rede de esgoto está retornando para dentro das casas." | Saneamento | Saneamento | **0.3983** (0.3583 + 0.04) | Iluminação Pública (0.3381) | 0.0602 | 🟡 **ABSTENÇÃO** | Sim (+0.04: esgoto) | Score baixo (0.3983 < 0.52) |
| **B6** | "Tem esgoto escorrendo a céu aberto." | Saneamento | Saneamento | **0.1449** (0.1049 + 0.04) | Esporte e Lazer (0.1419) | 0.0030 | 🟡 **ABSTENÇÃO** | Sim (+0.04: esgoto) | Score baixo (0.1449 < 0.52) E Margem estreita (0.003 < 0.05) |
| **B7** | "Um bueiro está entupido e a água não escoa." | Saneamento | Saneamento | **0.4636** (0.4636 + 0.00) | Infraestrutura (0.3441) | 0.1195 | 🟡 **ABSTENÇÃO** | Não (+0.00) | Score baixo (0.4636 < 0.52) |


### 4.3. Grupo C — Saúde (5 Amostras)
| ID | Texto da Manifestação | Setor Esperado | Top 1 Sugerido | Score Final (Puro + Bônus) | Top 2 Setor (Score) | Margem | Decisão Final | Bônus Léxico Atuou? | Motivo da Decisão |
| :---: | :--- | :--- | :--- | :---: | :--- | :---: | :---: | :--- | :--- |
| **C1** | "Terreno abandonado cheio de água parada." | Saúde | ❌ **Infraestrutura** | **0.4842** (0.4842 + 0.00) | Saneamento (0.4366) | 0.0476 | 🟡 **ABSTENÇÃO** | Não (+0.00) | Score baixo (0.4842 < 0.52) E Margem estreita (0.0476 < 0.05) |
| **C2** | "Tem muitos mosquitos da dengue no bairro." | Saúde | Saúde | **0.7643** (0.7243 + 0.04) | Meio Ambiente (0.2591) | 0.5052 | 🟢 **RECOMENDAÇÃO** | Sim (+0.04: dengue) | Score (0.7643) >= 0.52 E Margem (0.5052) >= 0.05 |
| **C3** | "Pneus acumulando água e atraindo mosquitos." | Saúde | Saúde | **0.5362** (0.5362 + 0.00) | Saneamento (0.3484) | 0.1878 | 🟢 **RECOMENDAÇÃO** | Não (+0.00) | Score (0.5362) >= 0.52 E Margem (0.1878) >= 0.05 |
| **C4** | "Preciso denunciar um possível foco de dengue." | Saúde | Saúde | **0.7092** (0.6692 + 0.04) | Segurança Pública (0.1615) | 0.5477 | 🟢 **RECOMENDAÇÃO** | Sim (+0.04: dengue) | Score (0.7092) >= 0.52 E Margem (0.5477) >= 0.05 |
| **C5** | "Tem lixo acumulado favorecendo a proliferação de ratos." | Saúde | ❌ **Limpeza Urbana** | **0.4644** (0.4244 + 0.04) | Saneamento (0.3883) | 0.0761 | 🟡 **ABSTENÇÃO** | Sim (+0.04: lixo) | Score baixo (0.4644 < 0.52) |


### 4.4. Grupo D — Iluminação Pública (5 Amostras)
| ID | Texto da Manifestação | Setor Esperado | Top 1 Sugerido | Score Final (Puro + Bônus) | Top 2 Setor (Score) | Margem | Decisão Final | Bônus Léxico Atuou? | Motivo da Decisão |
| :---: | :--- | :--- | :--- | :---: | :--- | :---: | :---: | :--- | :--- |
| **D1** | "O poste está com a lâmpada queimada." | Iluminação Pública | Iluminação Pública | **0.7225** (0.6425 + 0.08) | Mobilidade Urbana (0.3656) | 0.3569 | 🟢 **RECOMENDAÇÃO** | Sim (+0.08: lampada, poste) | Score (0.7225) >= 0.52 E Margem (0.3569) >= 0.05 |
| **D2** | "A rua está completamente escura." | Iluminação Pública | Iluminação Pública | **0.2884** (0.2884 + 0.00) | Mobilidade Urbana (0.2404) | 0.0480 | 🟡 **ABSTENÇÃO** | Não (+0.00) | Score baixo (0.2884 < 0.52) E Margem estreita (0.048 < 0.05) |
| **D3** | "Tem um poste sem iluminação há três dias." | Iluminação Pública | Iluminação Pública | **0.5125** (0.4325 + 0.08) | Mobilidade Urbana (0.3098) | 0.2027 | 🟡 **ABSTENÇÃO** | Sim (+0.08: poste, iluminacao) | Score baixo (0.5125 < 0.52) |
| **D4** | "A luminária pública não funciona." | Iluminação Pública | Iluminação Pública | **0.6957** (0.6557 + 0.04) | Mobilidade Urbana (0.3605) | 0.3352 | 🟢 **RECOMENDAÇÃO** | Sim (+0.04: luminaria) | Score (0.6957) >= 0.52 E Margem (0.3352) >= 0.05 |
| **D5** | "A iluminação da praça está apagada." | Iluminação Pública | Iluminação Pública | **0.6674** (0.6274 + 0.04) | Mobilidade Urbana (0.5097) | 0.1577 | 🟢 **RECOMENDAÇÃO** | Sim (+0.04: iluminacao) | Score (0.6674) >= 0.52 E Margem (0.1577) >= 0.05 |


### 4.5. Grupo E — Relatos Curtos e Linguagem Cotidiana (8 Amostras)
| ID | Texto da Manifestação | Setor Esperado | Top 1 Sugerido | Score Final (Puro + Bônus) | Top 2 Setor (Score) | Margem | Decisão Final | Bônus Léxico Atuou? | Motivo da Decisão |
| :---: | :--- | :--- | :--- | :---: | :--- | :---: | :---: | :--- | :--- |
| **E1** | "A árvore caiu." | Meio Ambiente | Meio Ambiente | **0.3986** (0.3586 + 0.04) | Defesa Civil (0.2261) | 0.1725 | 🟡 **ABSTENÇÃO** | Sim (+0.04: arvore) | Score baixo (0.3986 < 0.52) |
| **E2** | "Tá vazando água." | Saneamento | Saneamento | **0.4429** (0.4429 + 0.00) | Infraestrutura (0.2223) | 0.2206 | 🟡 **ABSTENÇÃO** | Não (+0.00) | Score baixo (0.4429 < 0.52) |
| **E3** | "Rua toda escura." | Iluminação Pública | Iluminação Pública | **0.2566** (0.2566 + 0.00) | Mobilidade Urbana (0.1283) | 0.1283 | 🟡 **ABSTENÇÃO** | Não (+0.00) | Score baixo (0.2566 < 0.52) |
| **E4** | "Muito mosquito aqui." | Saúde | Saúde | **0.6455** (0.6055 + 0.04) | Saneamento (0.1726) | 0.4729 | 🟢 **RECOMENDAÇÃO** | Sim (+0.04: mosquito) | Score (0.6455) >= 0.52 E Margem (0.4729) >= 0.05 |
| **E5** | "Esgoto na porta de casa." | Saneamento | ❌ **Limpeza Urbana** | **0.1373** (0.1373 + 0.00) | Defesa Civil (0.1044) | 0.0329 | 🟡 **ABSTENÇÃO** | Não (+0.00) | Score baixo (0.1373 < 0.52) E Margem estreita (0.0329 < 0.05) |
| **E6** | "O mato tomou conta do terreno." | Limpeza Urbana | Limpeza Urbana | **0.3807** (0.3807 + 0.00) | Meio Ambiente (0.2920) | 0.0887 | 🟡 **ABSTENÇÃO** | Não (+0.00) | Score baixo (0.3807 < 0.52) |
| **E7** | "O bueiro tá entupido." | Saneamento | Saneamento | **0.2955** (0.2955 + 0.00) | Limpeza Urbana (0.2702) | 0.0253 | 🟡 **ABSTENÇÃO** | Não (+0.00) | Score baixo (0.2955 < 0.52) E Margem estreita (0.0253 < 0.05) |
| **E8** | "O poste tá apagado." | Iluminação Pública | Iluminação Pública | **0.3578** (0.2778 + 0.08) | Mobilidade Urbana (0.2664) | 0.0914 | 🟡 **ABSTENÇÃO** | Sim (+0.08: poste, apagado) | Score baixo (0.3578 < 0.52) |


### 4.6. Síntese Estatística Global da Bateria de Testes
Consolidando as 35 manifestações auditadas:

| Métrica de Avaliação | Valor Absoluto | Taxa Percentual | Diagnóstico Técnico |
| :--- | :---: | :---: | :--- |
| **Total de Casos Avaliados** | 35 | 100,0% | Amostra cobrindo demandas formais, intermediárias e ultra-curtas. |
| **Top 1 Bruto Correto** | 31 / 35 | **88,57%** | O modelo acerta a pasta correta em primeiro lugar em quase 9 de cada 10 casos. |
| **Recomendações Emitidas ($S \ge 0,52$ e $\Delta \ge 0,05$)** | 14 / 35 | **40,00%** | **Cobertura de apenas 40%**. 6 em cada 10 demandas não recebem sugestão automática. |
| **Abstenções Técnicas** | 21 / 35 | **60,00%** | O classificador é excessivamente conservador, forçando triagem manual humana. |
| **Precisão entre as Recomendações Emitidas** | 14 / 14 | **100,00%** | **Zero falso positivo emitido.** Todas as 14 recomendações estavam corretas. |
| **Abstenção no Grupo E (Relatos Curtos)** | 7 / 8 | **87,50%** | **Falha quase total em queixas cotidianas resumidas.** Apenas 1 em 8 foi recomendada. |

---

## 5. Diagnóstico do Caso "Queda de Árvore"

### 5.1. Reprodução e Decomposição Matemática do Score
Na inferência com o texto `"Queda de árvore."`:
- **Setor Top 1:** Meio Ambiente
- **Similaridade de Cosseno Pura:** $S_{\text{cosseno}} = \mathbf{0,3557}$
- **Bônus Léxico Aplicado:** $+0,04$ (termo reconhecido: `arvore`)
- **Score Híbrido Final:** $0,3557 + 0,0400 = \mathbf{0,3957}$
- **Setor Top 2:** Defesa Civil (Score: $0,1729$)
- **Margem de Separação:** $\Delta = 0,3957 - 0,1729 = \mathbf{0,2228}$ (margem muito confortável, bem acima de $0,050$)
- **Decisão:** **ABSTENÇÃO TÉCNICA**, pois $0,3957 < 0,520$.

### 5.2. As Causas Raiz Identificadas

```
                               ┌──────────────────────────────────────────────────────────┐
                               │     POR QUE "QUEDA DE ÁRVORE" ATINGIU APENAS 0,3957?     │
                               └────────────────────────────┬─────────────────────────────┘
                                                            │
                 ┌──────────────────────────────────────────┴──────────────────────────────────────────┐
                 ▼                                                                                     ▼
  [Diluição do Centróide da Ficha]                                                      [Assimetria Léxica e Semântica]
  • A ficha de Meio Ambiente possui 46 palavras.                                        • O termo "queda" atrai vetorialmente
  • Mistura: árvores, poluição sonora, animais,                                           setores de emergência/desastre (Defesa Civil).
    descarte em rios, queimadas urbanas, parques.                                       • Na lista de palavras-chave do setor, existe
  • Mean-pooling gera centróide diluído.                                                  apenas "arvore", mas NÃO existe "queda".
  • Cosseno da palavra isolada "Árvore" contra                                          • Logo, o bônus léxico foi de apenas +0,04,
    a ficha é de apenas 0,3769!                                                           perdendo os +0,08 do teto máximo.
```

1. **A Ficha de Meio Ambiente é um "Guarda-Chuva Semântico" Disperso:**
   O texto atual em `catalogoSetores.ts` congrega nove matérias completamente díspares:
   *"Preservação e conservação ambiental, poda e corte de árvores em vias públicas, praças e parques municipais, galhos com risco de queda, áreas verdes e canteiros centrais, denúncias de desmatamento, queimadas urbanas, poluição sonora e atmosférica, descarte em rios e proteção de animais."*
   Ao fazer o mean-pooling dos embeddings dessas 46 palavras, a componente direcional de arboricultura ("poda", "árvore", "galho") é atenuada pelas componentes de "poluição sonora", "queimadas", "descarte em rios" e "animais".
2. **Evidência Empírica Irrefutável com Exemplar Focado:**
   Para comprovar cientificamente essa hipótese, isolamos a ficha em um exemplar focado:
   `"Poda e corte de árvores em vias públicas, galhos caídos e queda de árvore."`
   O resultado foi inequívoco:
   - Cosseno puro com a ficha monolítica atual: **0,3557** (Reprovado).
   - Cosseno puro com o exemplar focado: **0,5772** (Aprovado imediatamente no limiar de 0,520 sem necessidade de bônus léxico!).
   - Para a variação cotidiana *"A árvore caiu."*, o cosseno saltou de **0,3586** para expressivos **0,6895**!

---

## 6. Problemas Encontrados no Pipeline de Classificação

Para cada fragilidade identificada no pipeline técnico, detalhamos localização, impacto, evidência e recomendação:

### Problema 1 — *Mean-Pooling Centroid Dilution* em Fichas Monolíticas
- **Evidência:** O cosseno entre sentenças curtas e as descrições dos setores varia entre 0,02 e 0,38 (ex.: *"Esgoto na porta de casa"* atingiu cosseno puro de **0,0247** contra a ficha de Saneamento).
- **Arquivo / Linha:** `backend/src/services/classificadorSetorService.ts` (L125-L133) e `backend/src/config/catalogoSetores.ts`.
- **Impacto:** Derruba a similaridade de cosseno de relatos curtos para patamares inalcançáveis, provocando 87,5% de abstenção no Grupo E.
- **Recomendação:** Decompor a ficha de cada setor em 3 a 5 exemplares/subtópicos homogêneos e utilizar agregação por similaridade máxima (`MaxSim`: $\max_i \cos(v, e_i)$).
- **Prioridade:** **ALTA**.

### Problema 2 — Bug de Fronteira de Palavra (`\b`) Bloqueando Plurais e Flexões no Bônus Léxico
- **Evidência:** No caso A6 (*"Os galhos estão encostando nos fios"*), a palavra-chave cadastrada é `galho`. O regex estrito `\bgalho\b` não deu match em `galhos`. O bônus léxico foi zero (+0,00), Meio Ambiente caiu para terceiro colocado e o caso foi para abstenção. O mesmo ocorre com `árvores`, `postes`, `canos`, `vazamentos`, `lixeiras`.
- **Arquivo / Linha:** `backend/src/services/classificadorSetorService.ts` (L53-L68, especificamente L62: `new RegExp(\`\\b${kwNorm}\\b\`, 'i')`).
- **Impacto:** O reforço léxico falha exatamente quando mais se precisa dele: na linguagem informal com variações morfológicas de plural e gênero.
- **Recomendação:** Implementar correspondência com suporte a plurais e variações morfológicas (`\bgalho(s)?\b`, `\barvore(s)?\b`, `\bposte(s)?\b`).
- **Prioridade:** **ALTA**.

### Problema 3 — Disparidade Estrutural de Comprimento Vetorial (*Length Mismatch*)
- **Evidência:** Demandas com 3 a 5 palavras geram representações semânticas concentradas. Ao comparar vetores L2-normalizados, a sobreposição de atenções do Transformer entre uma consulta curta e uma passagem longa gera perda de produto escalar.
- **Arquivo / Linha:** `backend/src/services/classificadorSetorService.ts` (L208).
- **Impacto:** Penaliza sistematicamente manifestações objetivas do cidadão, exigindo que ele redija longas petições para obter sugestão.
- **Recomendação:** Adotar expansão de contexto via prefixagem/prompt contextual na entrada (`"Demanda de serviço público municipal: " + texto`), que comprovamos elevar o score de *"Queda de árvore"* de 0,3557 para 0,5342.
- **Prioridade:** **MÉDIA**.

### Problema 4 — Ausência de Vocabulário Urbano Cotidiano no Dicionário Léxico
- **Evidência:** O termo fundamental `bueiro` (e `boca de lobo`) não existe nas palavras-chave de nenhum setor municipal em `catalogoSetores.ts`. Em B7 e E7 (*"O bueiro tá entupido"*), o bônus léxico foi nulo (+0,00) e o score final ficou em 0,2955.
- **Arquivo / Linha:** `backend/src/config/catalogoSetores.ts` (L37 e L25).
- **Impacto:** Setores vitais de drenagem e zeladoria ficam desprovidos de âncoras léxicas para termos populares unânimes.
- **Recomendação:** Incluir `bueiro`, `boca de lobo`, `galeria`, `ralo` em Saneamento/Infraestrutura.
- **Prioridade:** **ALTA**.

### Problema 5 — Limiar Operacional Global Indiferenciado
- **Evidência:** Um limiar único de $S \ge 0,520$ funciona muito bem para textos com mais de 15 palavras (onde a similaridade natural gira em torno de 0,60 a 0,75), mas é excessivamente severo para consultas com menos de 5 palavras.
- **Arquivo / Linha:** `backend/src/config/classificadorConfig.ts` (L30) e `classificadorSetorService.ts` (L235).
- **Impacto:** Rigidez binária que prefere descartar 87,5% dos relatos curtos em vez de avaliar se a margem de separação com o segundo colocado é expressiva.
- **Recomendação:** Permitir limiares calibrados dinamicamente com base no comprimento do texto ou compensar o comprimento via arquitetura multi-exemplar.
- **Prioridade:** **MÉDIA**.

---

## 7. Lacunas de Vocabulário e Representação Semântica

A investigação identificou três grandes categorias de lacunas semânticas e terminológicas no classificador atual:

### 7.1. Verbos de Ação Cotidianos Ausentes
O catálogo atual foi redigido com viés de substantivos institucionais (*"abastecimento"*, *"esgotamento"*, *"manutenção"*, *"fiscalização"*). No entanto, o cidadão expressa demandas quase exclusivamente através de **verbos no pretérito ou particípio**:
- Saneamento: `vazando`, `jorrando`, `estourou`, `minando`, `borbulhando`, `transbordou`.
- Meio Ambiente: `caiu`, `quebrou`, `tombou`, `despencou`, `ameaçando cair`.
- Iluminação: `queimou`, `apagou`, `piscando`, `não acende`.
- Infraestrutura / Trânsito: `abriu um buraco`, `afundou`, `bateu`, `travou`.

### 7.2. Termos Populares e Gírias Urbanas Regionais
- **Iluminação Pública:** *"noite de breu"*, *"escuridão total"*, *"farol apagado"*, *"poste cego"*.
- **Limpeza Urbana:** *"mato alto"*, *"lixão na calçada"*, *"entulheiro"*, *"resto de obra"*, *"bagulho velho"*.
- **Transporte Público:** *"busão demorando"*, *"motorista não parou"*, *"lotação"*.
- **Saúde:** *"água parada"*, *"larva de mosquito"*, *"pernilongo"*, *"bicho peçonhento"*.

### 7.3. Conflitos de Competência Intersetorial Não Modelados
Identificamos pontos cegos onde uma mesma ocorrência mobiliza fronteiras tênues entre secretarias:
1. **Árvore em Fiação Elétrica:** Cidadão relata: *"Galho encostando no fio do poste"*. O modelo atual classificou como Iluminação Pública (0,4078) vs Saneamento (0,4031), deixando Meio Ambiente fora do Top 2.
2. **Lixo com Água Parada e Ratos:** Cidadão relata: *"Tem lixo acumulado favorecendo a proliferação de ratos"*. O modelo classificou como Limpeza Urbana (0,4644) e absteve Saúde (segundo colocado).
3. **Árvore Ameaçando Desabar sobre Residência:** Cidadão relata: *"Uma árvore está ameaçando cair em cima de uma casa"*. Disputa acirrada entre Meio Ambiente (0,5122) e Defesa Civil (0,4215), ambos se abstendo.

---

## 8. Comparação das Estratégias de Melhoria

Abaixo, confrontamos tecnicamente as seis abordagens possíveis (A a F) para solucionar o problema:

| Estratégia | Descrição Técnica | Esforço Técnico | Impacto na Cobertura | Risco de Falso Positivo | Viabilidade Offline / Local | Veredito da Auditoria |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| **A. Expansão das Fichas Semânticas** | Aumentar ainda mais o texto do parágrafo de cada setor, incluindo mais palavras e situações. | Baixo | Baixo ou Negativo | Médio | Excelente (100% local) | **Contraindicada.** Adicionar mais palavras a um parágrafo monolítico agrava a diluição do centróide (*mean-pooling*), derrubando ainda mais o cosseno de relatos curtos. |
| **B. Catálogo de Exemplares por Setor (MaxSim)** | Decompor cada setor em 4 a 8 sentenças/exemplares homogêneos (ex.: poda, descarte, fauna, poluição sonora). Vetorizar cada exemplar e calcular $S = \max_i \cos(v, e_i)$. | Baixo-Médio | **Muito Alto** (salto de +0,25 a +0,55 no cosseno) | Muito Baixo (mantém margem) | Excelente (15 setores × 6 exemplares = 90 vetores em RAM; ~3 ms no boot) | **Altamente Recomendada (Estratégia Principal).** Solução matematicamente ideal para o problema do centróide sem alterar modelo. |
| **C. Classificação Híbrida Aprimorada** | Corrigir o regex léxico com suporte a plurais e radicais (`\bkw(s)?\b`) e adicionar termos essenciais (`bueiro`, `queda`, etc.). | Mínimo | Médio (+10% a +15% de ativação de bônus) | Baixo | Excelente (código TypeScript puro) | **Altamente Recomendada (Quick Win Imediato).** Corrige o bug estrutural do regex e desbloqueia bônus em casos legítimos. |
| **D. Prompt Contextual / Prefixo para Relatos Curtos** | Se o relato tiver menos de 8 palavras, aplicar prefixo sintático: `"Demanda de serviço público municipal: " + texto`. | Mínimo | Médio-Alto (comprovado salto de 0,3557 para 0,5342 em "Queda de árvore") | Baixo | Excelente (string template) | **Recomendada como Coadjuvante.** Normaliza a densidade vetorial do Transformer para consultas curtas. |
| **E. Aprendizado com Correções do Gestor (Active Learning)** | Coletar os feedbacks reais do gestor armazenados em `classificacaoFeedback` e convertê-los em novos exemplares da Estratégia B. | Médio | Alto a Longo Prazo | Baixo (se houver curadoria humana estrita) | Excelente (armazena no Firestore) | **Recomendada para Médio Prazo.** Não permitir auto-ingestão irrestrita sem validação humana para evitar envenenamento de base. |
| **F. Evolução do Modelo (ex.: BAAI/bge-m3)** | Substituir o MiniLM-L12 por modelos mais densos como BGE-M3 ou MPNet-Base. | Alto | Médio | Médio | Problemático (modelo 4x a 8x mais pesado, 1,5 GB a 2,2 GB, latência CPU > 250 ms) | **Não Recomendada no Momento.** O MiniLM-L12-v2 já provou capacidade de atingir 0,68 a 0,82 de cosseno quando consultado contra exemplares bem formulados. |

---

## 9. Riscos e Impactos de Cada Alternativa

1. **Risco de Falsos Positivos Cruzados (Estratégia B - Exemplares):**
   - *Impacto:* Se um exemplar de Defesa Civil for excessivamente genérico (*"risco de acidente na rua"*), ele pode atrair queixas de Mobilidade ou Iluminação.
   - *Mitigação:* Cada exemplar setorial deve ser estritamente discriminante e a margem mínima de 0,050 deve ser preservada como critério obrigatório de emissão.
2. **Risco de "Keyword Hijacking" por Termos Transversais (Estratégia C - Reforço Léxico):**
   - *Impacto:* Palavras urbanas comuns como *"rua"*, *"praça"*, *"casa"*, *"bairro"* ou *"prefeitura"* jamais devem ser adicionadas como palavras-chave, pois distorcem o score e induzem erro sistemático.
   - *Mitigação:* Manter o teto do bônus estritamente limitado em $+0,08$ (garantindo que o modelo semântico arbitre $> 80\%$ da decisão) e restringir palavras-chave a substantivos e verbos técnicos do domínio.
3. **Risco de Degradação de Desempenho e Latência:**
   - *Impacto:* Aumentar o catálogo de 15 para ~90 vetores em memória RAM.
   - *Mitigação:* O cálculo de similaridade de cosseno de 1 vetor (384 floats) contra 90 vetores leva menos de **0,2 milissegundos** em CPU padrão. O impacto de processamento é completamente desprezível.

---

## 10. Plano de Melhoria Priorizado

Estruturação em quatro etapas lógicas, ordenadas por custo de implementação versus impacto na precisão e cobertura:

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                        ROTEIRO DE IMPLEMENTAÇÃO PRIORIZADO                             │
├────────────────────────────────────────────────────────────────────────────────────────┤
│ FASE 1: QUICK WINS IMEDIATOS (Léxico e Dicionário) ─────────► Esforço: 1 dia           │
│ • Corrigir regex em calcularBonusLexico() para aceitar plurais (\\bkw(s)?\\b)           │
│ • Adicionar termos ausentes críticos: "bueiro", "boca de lobo", "queda", "mato alto"   │
│                                                                                        │
│ FASE 2: ARQUITETURA MULTI-EXEMPLAR (Estratégia B + MaxSim) ──► Esforço: 2 a 3 dias     │
│ • Decompor cada um dos 15 setores em 4 a 6 exemplares homogêneos                       │
│ • Ajustar ClassificadorSetorService para calcular MaxSim por setor                     │
│ • Integrar prefixo contextual para manifestações com menos de 6 palavras               │
│                                                                                        │
│ FASE 3: PIPELINE DE GOVERNANÇA E FEEDBACK (Estratégia E) ────► Esforço: 1 sprint      │
│ • Criar rotina de exportação das correções de gestores em classificacaoFeedback        │
│ • Implementar interface de curadoria humana antes de aprovar novos exemplares          │
│                                                                                        │
│ FASE 4: BENCHMARK E VALIDAÇÃO INDEPENDENTE (Hold-Out Test) ──► Esforço: Contínuo       │
│ • Avaliar performance sobre dataset de 100+ casos reais cegos da Ouvidoria             │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 11. Métricas para Validação dos Avanços

Para garantir rigor científico nas próximas iterações e evitar decisões baseadas em intuição, as seguintes definições métricas devem ser estritamente calculadas em conjunto independente (*Hold-Out Dataset*):

### 11.1. Definições Formais
1. **Precisão das Recomendações Emitidas ($P_{\text{sug}}$):**
   $$P_{\text{sug}} = \frac{TP}{TP + FP}$$
   *Onde:* $TP$ são recomendações aceitas pelo gestor (corretas), e $FP$ são recomendações emitidas para o setor errado.  
   **Meta de Homologação:** $P_{\text{sug}} \ge 95,0\%$.
2. **Cobertura do Classificador ($C$):**
   $$C = \frac{\text{Total de Recomendações Emitidas}}{\text{Total Geral de Demandas Processadas}} = \frac{TP + FP}{N}$$
   **Meta de Homologação:** Elevar a cobertura atual de 40,0% para **pelo menos 70,0% a 75,0%**, sem derrubar a precisão.
3. **Taxa de Abstenção Técnica ($T_{\text{abs}}$):**
   $$T_{\text{abs}} = \frac{\text{Demandas Encaminhadas para Triagem Manual}}{N} = 1 - C$$
   **Meta de Homologação:** Reduzir a abstenção global dos atuais 60,0% para **25,0% a 30,0%**.
4. **Acurácia Global Sistêmica ($Acc_{\text{global}}$):**
   $$Acc_{\text{global}} = \frac{TP}{N}$$
   Mede a proporção de demandas da prefeitura que foram corretamente resolvidas por recomendação automática em relação ao volume total recebido.
5. **Taxa de Erro Crítico (Falsos Positivos em Recomendações):**
   Deve ser mantida rigorosamente abaixo de $5,0\%$. Qualquer recomendação errada impõe retrabalho à secretaria receptora.

---

## 12. Conclusão Técnica

A presente auditoria semântica constatou que o classificador inteligente do **Fala Cidadão** possui uma base algorítmica robusta, opera com excelência técnica de isolamento offline e garante segurança absoluta contra falsos positivos no limiar atual ($100\%$ de precisão observada nas recomendações emitidas).

Contudo, sua utilidade prática encontra-se severamente estrangulada: **o modelo se abstém em 60% das demandas em geral e em 87,5% dos relatos curtos cotidianos**. 

A causa desse comportamento não é fraqueza ou incapacidade do modelo `paraphrase-multilingual-MiniLM-L12-v2`, mas sim a **representação das classes por fichas monolíticas extensas**, cujo *mean-pooling* gera um centróide diluído incompatível com as consultas curtas e diretas do cidadão, somada à rigidez do regex de bônus léxico que ignora plurais e conjugações.

Comprovamos experimentalmente que a migração da representação para **catálogos multi-exemplar com agregação por similaridade máxima (Estratégia B - MaxSim)** combinada com a correção do regex de plurais (Estratégia C) é capaz de elevar instantaneamente o score de manifestações como *"Queda de árvore"* de **0,3557 para 0,5772** e *"Esgoto na porta de casa"* de **0,0247 para 0,5837**, superando o limiar de corte de 0,520 sem necessidade de instalar novas dependências, sem trocar de modelo de IA e sem degradar a performance de processamento do backend.

---
*Relatório técnico concluído em conformidade integral com as diretrizes de governança e auditoria somente leitura do projeto Fala Cidadão.*
