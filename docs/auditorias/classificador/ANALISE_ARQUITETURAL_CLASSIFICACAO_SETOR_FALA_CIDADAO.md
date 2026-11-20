# ANÁLISE ARQUITETURAL: CLASSIFICAÇÃO E SUGESTÃO INTELIGENTE DE SETOR
**Projeto:** Fala Cidadão  
**Papel:** Engenheiro de Software e Arquiteto de Soluções Sênior  
**Natureza do Documento:** Análise Diagnóstica, Estudo Comparativo, Proposta Arquitetural e Governança de Feedback Contínuo (Exclusivamente Investigativo e Propositivo)  
**Data da Versão Consolidada:** 19 de Novembro de 2026  
**Status:** Concluído para Revisão Executiva  

---

## 1. Resumo Executivo

O Fala Cidadão é uma plataforma de zeladoria urbana voltada para aproximar a população da administração pública municipal. Um dos pilares centrais do sistema é o roteamento eficiente das demandas abertas pelos cidadãos aos órgãos competentes da prefeitura (ex.: Iluminação Pública, Obras/Infraestrutura, Saneamento, Saúde).

A funcionalidade atual de sugestão de setor, entretanto, apresenta **baixa acurácia, comportamento frágil e falhas frequentes de roteamento**. A investigação arquitetural identificou que o problema **não é apenas algorítmico, mas estrutural**:
1. **Algoritmo Frágil:** A classificação consiste em uma cadeia sequencial de 15 estruturas `if` contendo expressões regulares (`RegExp`) estáticas ([sugestaoSetorService.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/services/sugestaoSetorService.ts#L8-L98)). O primeiro padrão que der correspondência vence (*first-match wins*), ignorando o contexto geral da manifestação e gerando precedências arbitrárias.
2. **Gravação Precoce e Sem Incerteza:** A sugestão de setor é invocada de modo síncrono no momento do registro da demanda e salva diretamente no campo definitivo `setor` de [demandaModel.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/models/demandaModel.ts#L14), sem campos auxiliares de auditoria (`confianca`, `metodo`, `revisado_por`), tratando uma inferência cega como fato consumado.
3. **Impacto Crítico no Modelo de Autorização (RBAC):** Servidores de secretarias possuem permissão restrita para visualizar e tratar apenas demandas de seu próprio setor ([adminDemandaService.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/services/adminDemandaService.ts#L26-L28)). Quando a heurística classifica uma manifestação de Saúde como Saneamento, a Secretaria de Saúde **perde visibilidade total** da demanda, enquanto a de Saneamento recebe um chamado alheio às suas atribuições.
4. **Desconexão de Domínio:** O backend reconhece 15 setores mais um fallback `Geral`, enquanto o painel do gestor no frontend ([Home_gestor.tsx](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Home_gestor.tsx#L382-L385)) possui filtros com apenas 3 setores hardcoded. Não existe uma entidade de domínio de setores compartilhada no catálogo do sistema.
5. **Inexistência de Ciclo de Feedback e Rastreabilidade:** A sugestão original da máquina é apagada e sobrescrita caso o gestor reatribua a demanda, impedindo qualquer mensuração científica de acurácia, auditoria de decisões administrativas ou evolução contínua da inteligência.

Para solucionar essas deficiências **sem incorrer em custos com APIs pagas**, **sem violar a LGPD** e **sem introduzir complexidade desnecessária**, esta arquitetura propõe:
- **Motor Híbrido Desacoplado de Dois Níveis:** Embeddings multilíngues locais via ONNX Runtime (~80 MB de memória, sem GPU, executado em processo Node.js) comparados por similaridade de cosseno com as Fichas Oficiais de Atribuição dos 15 setores, complementado por camada determinística de urgência.
- **Mecanismo Formal de Abstenção Matemática:** Casos ambíguos ou com baixa similaridade não sofrem chute forçado; são marcados como `REQUER_TRIAGEM_MANUAL` para decisão pela Ouvidoria Geral.
- **Estrutura Imutável de Rastreabilidade e Feedback (`classificacoes_feedback`):** Registro detalhado e desacoplado que preserva para sempre o setor originalmente sugerido, a pontuação de similaridade, a versão do modelo, a decisão do gestor (confirmar, alterar, pendenciar), o autor da revisão e o histórico cronológico de reclassificações.
- **Painel de Monitoramento da Qualidade e KPIs:** Acompanhamento em tempo real da Taxa de Confirmação Administrativa (TCA), Taxa de Correção (TCR), matriz de confusão intersetorial e comparação entre versões do classificador, diferenciando a confirmação operacional da precisão estatística independente.
- **Esteira Controlada de Aprendizado Ativo (*Active Learning*):** Processo seguro de quarentena, sanitização de PII e validação humana para transformar correções administrativas em melhorias nas Fichas de Competência, sem auto-treinamento cego e blindado contra *data poisoning*.

---

## 2. Diagnóstico da Implementação Atual

A análise minuciosa do repositório revelou como o fluxo de classificação de setores está estruturado, respondendo diretamente aos 10 pontos de investigação:

### 2.1. Onde está implementada a lógica de sugestão de setor
A lógica reside inteiramente em um único arquivo do backend:
- [backend/src/services/sugestaoSetorService.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/services/sugestaoSetorService.ts#L1-L98)
A função exportada é `sugerirSetor(descricao: string): string`.

### 2.2. Arquivos, funções, serviços e controladores participantes
O fluxo completo é composto pelos seguintes pontos de código:
- **Frontend Cidadão:** [frontend/cidadao/src/pages/RegistrarDemanda.tsx](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/cidadao/src/pages/RegistrarDemanda.tsx#L451-L461). Apenas exibe um aviso estático ("O setor responsável será identificado automaticamente com base na descrição..."). Não realiza pré-classificação e não envia setor no payload.
- **Controller de Criação:** [backend/src/controllers/demandaController.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/controllers/demandaController.ts#L30-L68) (`criarDemanda`). Recebe o payload HTTP e delega para o serviço de demandas.
- **Serviço de Negócio:** [backend/src/services/demandaService.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/services/demandaService.ts#L17-L50) (`registrarDemanda`). Executa síncronamente `const setorSugerido = sugerirSetor(descricao);` e salva na entidade de dados.
- **Repositório de Persistência:** [backend/src/repositories/demandaRepository.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/repositories/demandaRepository.ts) (`salvarDemanda`). Grava o documento no Firestore na coleção `demandas`.
- **Serviço Administrativo:** [backend/src/services/adminDemandaService.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/services/adminDemandaService.ts#L18-L64) (`obterDemandaPorIdAdmin`, `atualizarDemandaAdmin`). Enforça o isolamento por setor para usuários com perfil `secretaria`.
- **Frontend Gestor:** [frontend/prefeitura/src/pages/Demandas_gestor.tsx](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Demandas_gestor.tsx) e [frontend/prefeitura/src/pages/Home_gestor.tsx](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Home_gestor.tsx). Listagem e filtragem de demandas com base no campo `setor`.

### 2.3. Informações utilizadas para determinar o setor
Apenas e tão-somente a string **`descricao`** fornecida pelo cidadão. Metadados contextuais fundamentais presentes no payload — como coordenadas geográficas (`latitude`, `longitude`), `endereco` textual ou eventuais fotos anexadas — são totalmente ignorados para fins de classificação.

### 2.4. Mecanismo de classificação adotado
Trata-se de uma **árvore de decisão procedural estática baseada em Regex** com correspondência de limites de palavras (`\b... \b`). Não há pesos, cálculo de probabilidade, modelo vetorial, tokenização formal ou ponderação de frequência de termos (TF-IDF).

### 2.5. Como são definidos os setores e responsabilidades
Não existe uma tabela, coleção ou contrato formal de setores. Os setores são representados por literais de strings espalhados no código:
- Strings de retorno nos `if` de [sugestaoSetorService.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/services/sugestaoSetorService.ts): 15 setores + `'Geral'`.
- As "atribuições" são meramente listas de sinônimos inseridas diretamente dentro das expressões regulares.

### 2.6. Tratamento de ambiguidade, textos curtos, erros ortográficos e sinônimos
- **Textos ambíguos ou multi-assunto:** Ganha o primeiro bloco `if` que casar. Não há consolidação de pontuações de múltiplos setores.
- **Descrições curtas:** Se a descrição contiver uma única palavra mapeada (ex.: "muito escuro"), a classificação é acionada cegamente. Se não contiver nenhuma palavra do vocabulário estrito (ex.: "situação perigosa na esquina"), cai em `'Geral'`.
- **Erros ortográficos:** **Não há tolerância.** Variações comuns na língua portuguesa popular (como "asfauto", "boeiro", "lanpada", "remedio", "caucada") falham silenciosamente.
- **Sinônimos e regionalismos:** Mapeamento incompleto. Expressões cotidianas brasileiras ("farol queimado", "sinaleiro piscando", "cratera na pista", "vala aberta", "busão atrasado") não são compreendidas a menos que tenham sido explicitamente digitadas na regex.

### 2.7. Integração entre frontend e backend
A integração ocorre de forma opaca:
- O cidadão digita o relato no frontend e clica em enviar.
- O frontend envia `POST /api/demandas`.
- O backend classifica a demanda no momento da gravação.
- A resposta 201 retorna o setor, mas a tela de confirmação ([ConfirmacaoProtocolo.tsx](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/cidadao/src/pages/ConfirmacaoProtocolo.tsx#L110-L136)) não o exibe para o cidadão, ocultando qualquer oportunidade de correção pelo próprio autor.

### 2.8. Inconsistências entre setores cadastrados e setores reconhecidos
Há um desalinhamento gritante entre os subsistemas:
- [sugestaoSetorService.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/services/sugestaoSetorService.ts) prevê 15 setores: *Iluminação Pública, Infraestrutura, Limpeza Urbana, Saneamento, Mobilidade Urbana, Meio Ambiente, Saúde, Educação, Segurança Pública, Defesa Civil, Habitação, Transporte Público, Cultura e Turismo, Esporte e Lazer, Assistência Social*.
- [Home_gestor.tsx](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Home_gestor.tsx#L382-L385) possui um menu dropdown que lista somente 3 setores: *"Saúde"*, *"Educação"* e *"Infraestrutura"*. Uma demanda classificada como *"Meio Ambiente"* ou *"Limpeza Urbana"* torna-se invisível para filtragem no dashboard do gestor.
- O pacote unificado [@falacidadao/shared](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/shared/contracts/demandaStatus.ts) possui enums para `DemandaStatus`, mas não possui qualquer enum ou lista de `Setores`.

### 2.9. Onde a sugestão é gerada
É gerada **100% no backend**, dentro do ciclo de vida síncrono do método `registrarDemanda` em [demandaService.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/services/demandaService.ts#L26).

### 2.10. Apresentação de sugestão incorreta sem indicação de incerteza
**Sim, em 100% dos casos.** A função retorna uma string pura com o nome do setor. O sistema não armazena probabilidade, score de confiança, margem de erro ou alternativas secundárias. Um relato com 20 palavras irrelevantes e uma única palavra "poste" recebe `'Iluminação Pública'` com a mesma certeza aparente de um relato técnico e detalhado.

---

## 3. Evidências Encontradas no Código

A auditoria identificou evidências textuais irrefutáveis de falhas arquiteturais e de implementação:

### Evidência 1: Precedência Arbitrária Sequencial (*First-Match Wins*)
No arquivo [backend/src/services/sugestaoSetorService.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/services/sugestaoSetorService.ts#L8-L48):
```typescript
// 1º Testado: Iluminação Pública (Linha 9)
if (/\b(lampada|luminaria|iluminacao|poste|luz|apagao|escuro|clarao)\b/.test(texto) || ...) {
    return 'Iluminação Pública';
}

// 2º Testado: Infraestrutura (Linha 15)
if (/\b(buraco|asfalto|pavimentacao|calcada|...)\b/.test(texto) || ...) {
    return 'Infraestrutura';
}

// 4º Testado: Saneamento (Linha 27)
if (/\b(esgoto|vazamento|agua|enchente|alagamento|...|agua parada|...)\b/.test(texto) || ...) {
    return 'Saneamento';
}

// 7º Testado: Saúde (Linha 45)
if (/\b(dengue|mosquito|zika|chikungunya|criadouro|foco de mosquito|agua parada|...)\b/.test(texto) || ...) {
    return 'Saúde';
}
```
**Impacto:** Se um munícipe registrar: *"Água parada no quintal acumulando mosquito e gerando foco de dengue"*, a regex de Saneamento avalia `"agua parada"` na linha 27 e retorna imediatamente `'Saneamento'`. A seção de Saúde (linha 45) jamais será avaliada.

### Evidência 2: Aceitação Explícita da Falha nos Testes Automatizados
O arquivo de teste unitário [backend/test/services/sugestaoSetorService.test.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/test/services/sugestaoSetorService.test.ts#L49-L54) documenta e aceita esse comportamento anômalo como esperado:
```typescript
it('deve demonstrar a precedência sequencial da cadeia if quando há termos múltiplos', () => {
    // "descarte" aciona Limpeza Urbana antes de Meio Ambiente ser avaliado
    assert.strictEqual(sugerirSetor('Poluicao com descarte no lago'), 'Limpeza Urbana');
    // "agua parada" aciona Saneamento antes de Saúde ser avaliado
    assert.strictEqual(sugerirSetor('Agua parada com dengue no quintal'), 'Saneamento');
});
```
O teste comprova que a arquitetura atual é incapaz de resolver conflitos e entrega o setor incorreto conscientemente.

### Evidência 3: Bug de Normalização de Diacríticos e Cedilha
No início de [sugestaoSetorService.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/services/sugestaoSetorService.ts#L3-L6):
```typescript
const texto = descricao
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
```
No padrão Unicode NFD, a letra `"ç"` é decomposta em `"c"` (U+0063) mais o caractere combinatório de cedilha `\u0327`. O `replace` remove a cedilha, transformando qualquer `"praça"` em `"praca"` e `"fumaça"` em `"fumaca"`.
Contudo, na linha 40 do mesmo arquivo:
```typescript
/\b(corte de arvore|...|praça suja|jardim descuidado|queimada urbana|fumaça|poluicao do ar)\b/.test(texto)
```
A regex busca explicitamente `"praça suja"` e `"fumaça"` com cedilha. Como o texto de entrada foi normalizado para `"praca"` e `"fumaca"`, **essas expressões regulares nunca terão correspondência**, caracterizando um bug de código inerte.

### Evidência 4: Bloqueio de Acesso em Cascata no Modelo de Permissões (RBAC)
No arquivo [backend/src/services/adminDemandaService.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/services/adminDemandaService.ts#L26-L28):
```typescript
if (user.tipo === 'secretaria' && user.setor && demanda.setor && demanda.setor !== user.setor) {
    throw new AppError('Acesso não autorizado para demandas de outro setor.', 403);
}
```
E no repositório [backend/src/repositories/adminDemandaRepository.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/repositories/adminDemandaRepository.ts#L42):
```typescript
if (filtros?.setor) query = query.where('setor', '==', filtros.setor);
```
**Impacto:** Uma manifestação legítima de *"Surto de dengue por água parada no bairro"* classificada erroneamente como *"Saneamento"* será filtrada e exibida apenas para os servidores do Saneamento. O fiscal da Vigilância Sanitária (Saúde) não a verá na listagem e receberá `403 Forbidden` se tentar acessá-la diretamente. O processo fica paralisado.

### Evidência 5: Acoplamento Síncrono e Destruição de Histórico
No arquivo [backend/src/services/demandaService.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/services/demandaService.ts#L25-L46):
```typescript
const protocolo = await obterProximoProtocolo();
const setorSugerido = sugerirSetor(descricao); // <-- Síncrono e direto
...
const novaDemanda: Demanda = {
    protocolo,
    ...
    setor: setorSugerido, // <-- Gravado como setor final, sem rastreio de sugestão
    status: DemandaStatus.PENDENTE,
    ...
};
```
E em [backend/src/services/adminDemandaService.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/services/adminDemandaService.ts#L57):
```typescript
if (atualizacoes.setor) {
    historicoAcoes.push(`Setor alterado para "${atualizacoes.setor}"`);
}
```
O campo `setor` definitivo assume imediatamente a sugestão frágil. Se o administrador altera o setor, o valor anterior em `demanda.setor` é simplesmente substituído. O dado da sugestão original desaparece como entidade estruturada de análise, inviabilizando qualquer métrica real de acurácia ou aprendizado do modelo.

---

## 4. Causas Identificadas para os Erros

```
┌────────────────────────────────────────────────────────────────────────┐
│                        CAUSAS DOS ERROS ATUAIS                         │
├──────────────────────────┬─────────────────────────────────────────────┤
│ 1. Rigidez Sintática     │ Busca correspondências exatas (\b). Não     │
│    do Regex              │ tolera erros de digitação comuns no Brasil. │
├──────────────────────────┼─────────────────────────────────────────────┤
│ 2. Precedência           │ Cadeia if-else sequencial. O primeiro termo │
│    Arbitrária            │ encontrado define o setor de todo o texto.  │
├──────────────────────────┼─────────────────────────────────────────────┤
│ 3. Sobreposição de       │ Palavras idênticas ("água parada", "poste", │
│    Vocabulário           │ "ônibus") pertencem a setores concorrentes. │
├──────────────────────────┼─────────────────────────────────────────────┤
│ 4. Ausência de Semântica │ Não avalia o sentido geral, intenção do     │
│    e Contexto            │ cidadão ou negações ("não há lâmpadas").    │
├──────────────────────────┼─────────────────────────────────────────────┤
│ 5. Falta de Confiança    │ Não existe cálculo de incerteza ou margem;  │
│    e Abstenção           │ palpita mesmo com termos casuais isolados.  │
├──────────────────────────┼─────────────────────────────────────────────┤
│ 6. Falha de Normalização │ Inconsistência entre Unicode NFD e regexes  │
│    e Domínio Desalinhado │ acentuadas; setores na UI diferem da regra. │
├──────────────────────────┼─────────────────────────────────────────────┤
│ 7. Ausência de Estrutura │ Sobrescrita do setor sugerido sem registro  │
│    de Feedback           │ da sugestão original ou do motivo de troca. │
└──────────────────────────┴─────────────────────────────────────────────┘
```

---

## 5. Avaliação e Comparação de Alternativas Tecnológicas com Custo Zero

A diretriz do projeto proíbe expressamente:
- Custos recorrentes com assinaturas de nuvem ou APIs pagas (OpenAI, Anthropic, Google Gemini API em tier comercial);
- Gambiarras com acumulação infinita de `if` ou listas cegas de palavras-chave;
- Violação da LGPD por meio de tiers gratuitos que utilizem dados públicos para treino de modelos terceiros.

### Alternativa A: Classificação Baseada em Regras Estruturadas (Taxonomia Ponderada + BM25/TF)
- **Como funciona:** Pipeline determinístico formal: (1) Normalização e remoção de pontuação; (2) Remoção de *stopwords* em português; (3) *Stemming* com Snowball/RSLP para o radical léxico; (4) Pontuação ponderada de termos (BM25 ou TF heurístico) contra matriz de pesos por setor.
- **Vantagens:** Custo financeiro R$ 0,00; RAM < 5 MB; latência < 1 ms; 100% determinístico e auditável.
- **Desvantagens:** Baixa capacidade para metáforas, construções semânticas indiretas ou relatos coloquiais. Excelente para camada de contingência.

### Alternativa B: Machine Learning Tradicional (TF-IDF + Classificadores Lineares)
- **Como funciona:** Vetorização n-grama TF-IDF combinada com Naive Bayes ou Linear SVM.
- **Vantagens:** Inferência rápida (< 5 ms); custo de licença R$ 0,00.
- **Desvantagens no momento:** **Ausência de Dataset Histórico Confiável.** Exige entre 500 e 2.000 amostras higienizadas e balanceadas por setor. Treinar sobre a base legada contaminada pela heurística de Regex geraria *data poisoning* imediato.

### Alternativa C: Modelos de Linguagem Abertos Locais (LLM On-Premises via Ollama / llama.cpp)
- **Como funciona:** Daemon local executando `Qwen 2.5 3B Instruct` ou `Llama 3.2 3B Instruct` quantizados em GGUF Q4_K_M com prompt JSON estruturado.
- **Vantagens:** Compreensão semântica profunda de ironias, gírias e relatos complexos; geração simultânea de resumo e prioridade.
- **Desvantagens:** **Custo Oculto de Infraestrutura.** Consome entre 3,0 GB e 4,5 GB de RAM dedicados; em CPU comum (sem GPU), cada inferência satura múltiplos núcleos por 1 a 3 segundos, sendo inviável para servidores de prefeitura mais enxutos.

### Alternativa D: Embeddings Semânticos Multilíngues Locais (Busca Vetorial via ONNX Runtime)
- **Como funciona:** O modelo compacto `paraphrase-multilingual-MiniLM-L12-v2` roda diretamente no processo Node.js via `onnxruntime-node` ou `@xenova/transformers`. As 15 Fichas de Competência Setorial são vetorizadas (embeddings de 384 dimensões). A demanda é convertida em vetor e comparada por similaridade de cosseno contra os 15 setores.
- **Vantagens:**
  - Custo financeiro: R$ 0,00.
  - Consumo de RAM: Apenas ~80 a 120 MB.
  - Latência em CPU comum: 15 a 40 ms (sem necessidade de GPU).
  - Compreensão profunda de sinônimos populares e variações regionais brasileiras.
  - Não depende de histórico prévio para funcionar (utiliza as descrições oficiais de competência).
  - Permite abstenção matemática exata baseada em limiares de cosseno e margem de proximidade.

---

## 6. Comparação Arquitetural e Matriz de Decisão

| Critério de Avaliação | Atual (Regex Sequencial) | Alt. A: Regras Ponderadas + Stemming | Alt. B: ML Tradicional (TF-IDF) | Alt. C: LLM Local (Ollama Qwen 3B) | Alt. D: Embeddings Locais (ONNX) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Custo Direto de Licença / API** | R$ 0,00 | R$ 0,00 | R$ 0,00 | R$ 0,00 | **R$ 0,00** |
| **Consumo de Memória RAM** | < 1 MB | < 5 MB | < 20 MB | 3.000 a 4.500 MB | **~80 a 120 MB** |
| **Uso de CPU / GPU** | Mínimo | Mínimo | Mínimo | Alto (satura CPU se sem GPU) | **Baixo (< 5% CPU por shot)** |
| **Latência por Manifestação** | < 1 ms | < 2 ms | < 5 ms | 1.000 a 3.000 ms | **15 a 40 ms** |
| **Tratamento de Sinônimos** | Inexistente (só regex) | Parcial (dicionário) | Médio (se treinado) | Excepcional | **Excelente (Espaço Vetorial)** |
| **Tolerância a Erros Ortográficos** | Nula | Média (Stemmer) | Baixa a Média | Alta | **Alta (Sub-word tokenizers)** |
| **Dependência de Dados Históricos** | Nula | Nula | **Crítica (inviabiliza agora)** | Nula (zero-shot) | **Nula (baseada nas fichas)** |
| **Explicabilidade da Decisão** | Baixa | Alta (pesos) | Média | Média (prompt) | **Alta (distância semântica)** |
| **Risco de Violação LGPD** | Nulo (local) | Nulo (local) | Nulo (local) | Nulo (local) | **Nulo (local)** |
| **Complexidade de Implantação** | Nula | Baixa | Média | Média/Alta (daemon/host) | **Baixa/Média (npm package)** |

---

## 7. Arquitetura Recomendada: Motor Híbrido com Governança de Decisões e Feedback

A solução proposta une a precisão semântica dos embeddings locais com um arcabouço robusto de auditoria, rastreabilidade e melhoria contínua, mantendo a simplicidade operacional.

```
                          ARQUITETURA ALVO COM FEEDBACK ADMINISTRATIVO
                          
   [ Cidadão ]
        │  POST /api/demandas
        ▼
   ┌──────────────────────────────────────────────────────────┐
   │ 1. API Express (demandaController.ts)                    │
   │    - Salva Demanda: status="Pendente", setor=null        │
   │    - Retorna Protocolo em < 60 ms                        │
   └────────────────────────────┬─────────────────────────────┘
                                │ Enfileiramento Assíncrono
                                ▼
   ┌──────────────────────────────────────────────────────────┐
   │ 2. Pipeline de Triagem Inteligente (Worker Local)        │
   │    - Sanitização de PII (anonimização)                   │
   │    - Filtro de Urgência Iminente (Defesa Civil)          │
   │    - Motor ONNX (Embeddings + Similaridade de Cosseno)   │
   │    - Motor de Abstenção (Score >= 0.65 e Margem >= 0.08) │
   └────────────────────────────┬─────────────────────────────┘
                                │ Gravação da Inferência
                                ▼
   ┌──────────────────────────────────────────────────────────┐
   │ 3. Banco de Dados Firestore                              │
   │    - demandas/{id}: dados operacionais da demanda        │
   │    - classificacoes_feedback/{id}: REGISTRO IMUTÁVEL     │
   │      (setor_sugerido_original, score, versão do modelo)  │
   └────────────────────────────┬─────────────────────────────┘
                                │
                                ▼
   ┌──────────────────────────────────────────────────────────┐
   │ 4. Painel de Gestão Municipal                            │
   │    - Fila de Triagem da Ouvidoria / Secretaria           │
   │    - Servidor toma Decisão Administrativa:               │
   │      [Confirmar] [Alterar Setor] [Deixar Pendente]       │
   │    - Atualiza classificacoes_feedback sem sobrescrever   │
   │      o setor_sugerido_original                           │
   └────────────────────────────┬─────────────────────────────┘
                                │
                                ▼
   ┌──────────────────────────────────────────────────────────┐
   │ 5. Monitoramento e Esteira de Curadoria (Active Learning)│
   │    - Painel de Indicadores (TCA, TCR, Matriz de Confusão)│
   │    - Casos com divergência entram em quarentena          │
   │    - Curadoria humana refina as Fichas de Competência    │
   └──────────────────────────────────────────────────────────┘
```

### 7.1. Componentes do Mecanismo Inteligente

1. **Fichas Formais de Competência Setorial (`SetorDefinition`):** Catálogo no `@falacidadao/shared` com identificador, nome oficial, descrição detalhada de competências e termos de ancoragem para os 15 setores.
2. **Motor de Embeddings ONNX em Processo:** Modelo `paraphrase-multilingual-MiniLM-L12-v2` quantizado INT8 rodando em memória via `onnxruntime-node`. Vetorização de 384 dimensões em ~20 ms.
3. **Camada de Abstenção Matemática:**
   - **Alta Confiança:** Score $\ge 0.65$ e margem sobre o segundo colocado $\ge 0.08$. Sugestão emitida como `SUGERIDO`.
   - **Incerteza / Ambiguidade:** Score $< 0.50$ ou margem $< 0.08$. Motor se abstém: `setor_sugerido = null`, `status_triagem = 'REQUER_TRIAGEM_MANUAL'` com indicação dos setores candidatos.
4. **Motor de Contingência (Ultrabaixo Recurso):** Algoritmo nativo TypeScript com *Stemmer* PT-BR e cálculo de relevância ponderada sobre as fichas setoriais para ambientes com menos de 100 MB de RAM livre.

---

### 7.2. Estrutura de Armazenamento, Histórico e Rastreabilidade

Para garantir que a sugestão original **nunca seja apagada** e que múltiplas revisões de uma mesma demanda sejam plenamente rastreáveis, a arquitetura introduz uma **estrutura desacoplada e append-only**:

#### Coleção: `classificacoes_feedback` (Firestore)
Cada evento de triagem e cada revisão humana gera um registro próprio:

```typescript
export interface ClassificacaoFeedback {
    id: string;                          // UUID do registro de feedback
    demanda_id: string;                  // Referência à demanda
    protocolo: string;                   // Protocolo para busca rápida
    sequencial_revisao: number;          // 1 para triagem inicial; 2, 3... para reclassificações

    // --- Dados da Inferência da IA ---
    setor_sugerido_original: string | null; // Setor indicado pela IA (IMUTÁVEL)
    setores_candidatos: Array<{          // Top 3 setores avaliados no cosseno
        setor: string;
        similaridade: number;
    }>;
    pontuacao_similaridade: number;      // Score do Top 1 (0.00 a 1.00)
    grau_confianca: 'ALTA' | 'MEDIA' | 'BAIXA' | 'ABSTENCAO';
    margem_segunda_opcao: number;        // Diferença entre Top 1 e Top 2
    modelo_versao: string;               // Ex: "onnx-multilingual-minilm-v1.0.0"
    fichas_versao: string;               // Hash ou tag das competências vigentes
    data_classificacao: string;          // ISO Timestamp da inferência automática

    // --- Decisão Administrativa Humana ---
    decisao_administrativa: 'CONFIRMADA' | 'ALTERADA' | 'PENDENTE' | 'ENCAMINHADA_TRIAGEM_MANUAL';
    setor_efetivamente_definido: string | null; // Setor homologado após a decisão
    houve_divergencia: boolean;          // true se setor_efetivamente_definido != setor_sugerido_original
    justificativa_decisao?: string;      // Motivo informado pelo gestor ao alterar
    data_decisao: string | null;         // ISO Timestamp do feedback humano (null se pendente)
    responsavel_decisao: {               // Identificação do servidor (conforme RBAC)
        uid: string;
        email: string;
        nome: string;
        setor_usuario: string | null;
        tipo_perfil: 'gestor' | 'secretaria';
    } | null;

    // --- Governança de Dados e Curadoria ---
    status_curadoria: 'NAO_AVALIADO' | 'EM_QUARENTENA' | 'APROVADO_DATASET' | 'DESCARTADO_RUIDO';
    versao_dataset_exportado?: string;   // Tag do pacote de treino quando promovido
}
```

#### Preservação em Caso de Reclassificação Sucessiva
Caso a demanda seja transferida posteriormente de uma secretaria para outra (por exemplo, a Saúde analisa a ocorrência e constata que se trata de uma obra da Infraestrutura):
1. O registro anterior de `classificacoes_feedback` (com `sequencial_revisao: 1`) **permanece inalterado**, registrando fielmente o que a máquina sugeriu e o que o primeiro gestor fez.
2. Um novo registro é inserido (`sequencial_revisao: 2`), apontando o `setor_anterior`, o `novo_setor`, a nova justificativa e o novo responsável.
3. No documento principal `demandas/{id}`, atualizam-se apenas os campos de estado operacional (`setor`, `status`, `data_atualizacao`), mantendo o ponteiro `id_ultimo_feedback`.

---

## 8. Fluxos Propostos de Funcionamento

### 8.1. Fluxo de Sequência: Triagem, Decisão do Gestor e Auditoria

```mermaid
sequenceDiagram
    autonumber
    actor Cidadao as Cidadão
    participant API as API Express
    participant DB as Firestore (demandas)
    participant Worker as TriagemWorker (ONNX)
    participant FB as Firestore (classificacoes_feedback)
    actor Gestor as Servidor Municipal (Painel)

    Cidadao->>API: POST /api/demandas {descricao, ...}
    API->>DB: Salvar Demanda (setor=null, status="Pendente")
    API-->>Cidadao: 201 Created (Protocolo gerado em < 60ms)
    
    Note over Worker,FB: Triagem Assíncrona em Background
    Worker->>Worker: Sanitizar PII da descrição
    Worker->>Worker: Gerar Embedding e calcular similaridade
    Worker->>FB: Criar registro inicial {setor_sugerido_original, score, modelo_versao, decisao="PENDENTE"}
    Worker->>DB: Atualizar demanda {status_triagem: "SUGERIDO" ou "REQUER_TRIAGEM_MANUAL"}

    Note over Gestor,FB: Decisão Administrativa Humana
    Gestor->>API: GET /api/admin/demandas/triagem (Lista pendências)
    API-->>Gestor: Demandas com sugestão da IA e score
    
    alt Gestor Confirma Sugestão
        Gestor->>API: PATCH /api/admin/demandas/:id/triagem {acao: "CONFIRMAR"}
        API->>DB: Atualizar demanda {setor: setor_sugerido, status: "Em análise"}
        API->>FB: Atualizar feedback {decisao: "CONFIRMADA", setor_definido: setor_sugerido, responsavel}
    else Gestor Altera para Outro Setor
        Gestor->>API: PATCH /api/admin/demandas/:id/triagem {acao: "ALTERAR", novo_setor: "Saúde", motivo: "Foco de dengue"}
        API->>DB: Atualizar demanda {setor: "Saúde", status: "Em análise"}
        API->>FB: Atualizar feedback {decisao: "ALTERADA", setor_definido: "Saúde", houve_divergencia: true, responsavel}
    else Gestor Encaminha para Triagem Manual (Abstenção)
        Gestor->>API: PATCH /api/admin/demandas/:id/triagem {acao: "ENCAMINHAR_OUVIDORIA"}
        API->>DB: Atualizar demanda {status: "Triagem manual"}
        API->>FB: Atualizar feedback {decisao: "ENCAMINHADA_TRIAGEM_MANUAL", responsavel}
    end
```

---

### 8.2. As Quatro Ações Administrativas e o Impacto no RBAC

Para eliminar o problema de servidores ficarem impedidos de acessar ou encaminhar demandas atribuídas erroneamente, o sistema estabelece regras operacionais claras:

| Ação Administrativa | Condição de Uso | Efeito no Registro Operacional | Efeito no `classificacoes_feedback` |
| :--- | :--- | :--- | :--- |
| **1. Confirmar Sugestão** | O gestor valida que a sugestão da máquina está correta. | `demanda.setor = setor_sugerido`<br>`demanda.status = 'Em análise'` | `decisao = 'CONFIRMADA'`<br>`houve_divergencia = false` |
| **2. Alterar Setor** | O gestor identifica que o setor apontado não é o responsável. | `demanda.setor = novo_setor`<br>`demanda.status = 'Em análise'` | `decisao = 'ALTERADA'`<br>`houve_divergencia = true`<br>Preserva `setor_sugerido_original` |
| **3. Deixar Pendente** | A demanda precisa de vistoria prévia ou informações extras antes da definição. | Mantém `demanda.setor = null`<br>`demanda.status = 'Pendente'` | `decisao = 'PENDENTE'`<br>Permanece na fila de triagem |
| **4. Triagem Manual (Ouvidoria)** | Casos de abstenção da IA ou conflito de competência entre secretarias. | Encaminhado para a fila central da Ouvidoria Geral. | `decisao = 'ENCAMINHADA_TRIAGEM_MANUAL'`<br>Aguardando parecer |

#### Resolução do Conflito de RBAC Existente
- **Fila Central de Triagem (Perfil `gestor` - Ouvidoria Geral):** Usuários do tipo `gestor` possuem visão global de todas as demandas com `setor = null` ou `status_triagem = 'REQUER_TRIAGEM_MANUAL'`. Eles realizam a triagem primária e o despacho inicial.
- **Mecanismo de "Devolução/Redirecionamento" (Perfil `secretaria`):** Se uma demanda chegar à caixa de entrada da Secretaria de Saneamento e o atendente verificar que se trata de Meio Ambiente, o sistema disponibiliza a ação **[Solicitar Reclassificação]**. O atendente indica o setor correto e a justificativa; a alteração é gravada no histórico e a demanda é transferida imediatamente, **sem que o servidor tome erro 403**.

---

## 9. Painel Administrativo de Monitoramento e Indicadores de Desempenho

O monitoramento da qualidade deve operar como uma ferramenta executiva integrada ao painel da prefeitura ([frontend/prefeitura](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura)), oferecendo transparência total sobre a eficácia da triagem.

### 9.1. Indicadores Chave de Desempenho (KPIs)

1. **Total de Demandas Classificadas ($N_{total}$):** Volume de manifestações processadas pelo motor no período selecionado.
2. **Taxa de Confirmação Administrativa (TCA):**
   $$\text{TCA} = \frac{N_{\text{confirmadas}}}{N_{\text{confirmadas}} + N_{\text{alteradas}}} \times 100$$
   Indica a aderência das sugestões à rotina dos servidores.
3. **Taxa de Correção Administrativa (TCR):**
   $$\text{TCR} = \frac{N_{\text{alteradas}}}{N_{\text{confirmadas}} + N_{\text{alteradas}}} \times 100 = 100\% - \text{TCA}$$
   Mede a frequência com que o discernimento humano precisou intervir para corrigir o modelo.
4. **Taxa de Abstenção do Motor ($T_{abs}$):**
   $$T_{abs} = \frac{N_{\text{abstencoes}}}{N_{total}} \times 100$$
   Percentual de manifestações em que o motor reconheceu incerteza e delegou à Ouvidoria, evitando palpites arbitrários.
5. **Demandas Pendentes de Validação:** Volume de manifestações que ainda aguardam homologação humana.
6. **Desempenho Segmentado por Setor:** TCA e TCR calculadas individualmente para cada uma das 15 áreas municipais.
7. **Comparativo entre Versões do Classificador:** Gráfico comparativo de TCA entre a versão anterior (ex.: Regex legado ou ONNX v1.0) e a versão atual.

---

### 9.2. Distinção Metodológica Crucial: Confirmação Administrativa vs. Precisão Real

> [!CAUTION]
> **Risco de Viés de Confirmação na Operação:**  
> A Taxa de Confirmação Administrativa (TCA) **não deve ser tratada cegamente como a precisão real da IA**. Em rotinas sobrecarregadas, atendentes podem aceitar a sugestão pré-selecionada sem leitura aprofundada ("efeito carimbo").

Para evitar distorções estatísticas, a arquitetura estabelece duas réguas de medição:
1. **Métrica Operacional (TCA):** Mensurada diariamente no fluxo de produção para acompanhamento de produtividade e detecção de anomalias bruscas.
2. **Métrica Científica / Auditoria Independente (Acurácia Real):** Mensurada trimestralmente pela Ouvidoria Geral sobre uma amostra aleatória de **200 demandas auditadas às cegas** (onde o auditor não sabe se o setor foi sugerido pela máquina ou pelo atendente).

#### Regra da Amostra Mínima Estatística
Para evitar conclusões precipitadas em setores de baixo volume:
- Setores com **menos de 30 decisões registradas ($N < 30$)** no período selecionado não exibem porcentagens definitivas na interface, apresentando o selo: `Amostra insuficiente (N = X/30)`.

---

### 9.3. Especificação da Interface no Painel da Prefeitura (`frontend/prefeitura`)

O painel deve conter uma aba dedicada: **"Qualidade da Triagem & IA"**:

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│ PAINEL DA PREFEITURA: MONITORAMENTO DA TRIAGEM INTELIGENTE                             │
├────────────────────────────────────────────────────────────────────────────────────────┤
│ [ Período: Últimos 30 dias ▼ ]  [ Setor: Todos ▼ ]  [ Versão: onnx-multilingual-v1.0 ▼ ]│
├───────────────────┬───────────────────┬───────────────────┬────────────────────────────┤
│ CLASSIFICAÇÕES    │ TAXA CONFIRMAÇÃO  │ TAXA CORREÇÃO     │ ABSTENÇÕES (INCERTEZA)     │
│ 1.240             │ 88,4% (1.012)     │ 11,6% (133)       │ 95 (7,6%)                  │
│ [↑ 4,2% vs v0.9]  │ Meta: > 85% [OK]  │ Requer atenção    │ Casos encaminhados à triag │
├───────────────────┴───────────────────┴───────────────────┴────────────────────────────┤
│ MATRIZ DE REDIRECIONAMENTOS MAIS FREQUENTES (ONDE A IA MAIS ERRA)                       │
│ 1. Sugerido: Infraestrutura  ──► Corrigido para: Saúde (42 casos - foco em água/dengue)│
│ 2. Sugerido: Limpeza Urbana   ──► Corrigido para: Meio Ambiente (28 casos - poda mato) │
│ 3. Sugerido: Saneamento       ──► Corrigido para: Defesa Civil (15 casos - encosta)    │
├────────────────────────────────────────────────────────────────────────────────────────┤
│ TABELA DE DESEMPENHO POR SETOR                                                         │
│ Setor               Demandas   Sugeridas   Confirmadas   Corrigidas   TCA (%)   Status │
│ Iluminação Pública  310        302         288           14           95,3%     Ótimo  │
│ Infraestrutura      420        390         330           60           84,6%     Bom    │
│ Meio Ambiente       85         70          52            18           74,2%     Ajustar│
│ Habitação           12         10          9             1            -- (*)    Amostra│
│ (*) Amostra insuficiente (< 30 casos para significância estatística).                  │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 10. Aprendizagem e Evolução Controlada do Modelo (*Active Learning*)

O Fala Cidadão **não deve adotar treinamento automático e indiscriminado**. Se uma alteração for feita por equívoco de um servidor, um modelo que se auto-ajustasse em tempo real aprenderia o erro, propagando-o para as próximas classificações.

A evolução do motor segue uma **Esteira Controlada de Curadoria em 5 Etapas**:

```mermaid
flowchart LR
    A[Decisão: ALTERADA] --> B[Quarentena de Feedback]
    B --> C[Sanitização LGPD / PII]
    C --> D[Curadoria Humana Sênior]
    D --> E[Versionamento Dataset]
    E --> F[Atualização Fichas / Re-treino]
```

### 10.1. As 5 Etapas da Esteira de Curadoria

1. **Quarentena Automática:** Toda demanda em que o gestor alterar o setor (`houve_divergencia = true`) é marcada com `status_curadoria = 'EM_QUARENTENA'`.
2. **Sanitização de PII e Minimização de Dados:** Um processo automatizado higieniza a manifestação:
   - Nomes de cidadãos ou vizinhos são mascarados: `[NOME_REMOVIDO]`;
   - Endereços com números específicos são generalizados: `Rua das Flores, 123` $\rightarrow$ `Rua [LOGRADOURO_BAIRRO]`;
   - Telefones, e-mails e CPFs são permanentemente apagados.
3. **Validação por Curador Humano Sênior (Ouvidoria Geral):**
   - Um auditor da Ouvidoria acessa o painel de curadoria e avalia: *"A correção feita pelo servidor da secretaria é correta e didática para calibrar o modelo?"*
   - Se **Sim**: O caso é aprovado (`status_curadoria = 'APROVADO_DATASET'`).
   - Se **Não** (erro do atendente ou texto confuso): O caso é descartado (`status_curadoria = 'DESCARTADO_RUIDO'`).
4. **Versionamento Formal do Dataset de Calibração:** Amostras aprovadas são agregadas em pacotes versionados (ex.: `dataset-treino-v1.1.0.json`), garantindo total rastreabilidade sobre quais exemplos influenciaram o sistema.
5. **Atualização Segura do Modelo:**
   - **Na Solução Recomendada (Embeddings):** A Ficha Oficial de Competência do setor destino é enriquecida com as novas terminologias e sinônimos validados, elevando a proximidade vetorial sem necessidade de re-treinamento de pesos de rede neural.
   - **Na Solução de Contingência (Regras Ponderadas):** O termo validado é incluído na matriz de termos de ancoragem com peso ajustado.

---

## 11. Cuidados Arquiteturais, LGPD e Governança

1. **Conformidade com a LGPD (Lei 13.709/2018):**
   - **Minimização de Dados (Art. 6º, III):** O histórico de feedback armazena apenas o texto estritamente necessário para fins de triagem do serviço público. Dados sensíveis de munícipes nunca compõem métricas públicas.
   - **Direito à Revisão Humana (Art. 20):** A decisão administrativa é expressamente separada da sugestão algorítmica. O servidor público é a autoridade decisória.
2. **Imutabilidade e Integridade do Histórico de Auditoria:**
   - A coleção `classificacoes_feedback` possui regras de segurança que impedem comandos `DELETE`. Uma vez gravado o registro da sugestão original, ele se torna imutável.
3. **Controle de Acesso às Métricas:**
   - A visualização dos indicadores de qualidade da IA é restrita a usuários do tipo `gestor` (Administrador e Ouvidoria Geral), evitando comparações de produtividade distorcidas entre servidores setoriais.
4. **Resiliência contra Fadiga de Triagem:**
   - Casos com confiança superior a 0.85 são apresentados com interface simplificada de aceitação rápida; casos com confiança intermediária ou abstenção exigem obrigatoriamente a seleção ativa do setor pelo atendente.

---

## 12. Estratégia de Testes, Validação e Métricas de Qualidade

O protocolo de testes deve avaliar tanto o classificador quanto o sistema de captura de feedback:

### 12.1. Golden Benchmark Dataset (300 Casos de Referência)
- **100 Casos Típicos e Diretos:** Cobertura equilibrada dos 15 setores.
- **50 Casos Ambíguos / Multi-Setor:** Testar a capacidade de abstenção matemática do motor.
- **50 Casos de Linguagem Popular e Erros Ortográficos:** Validar a tolerância semântica do ONNX.
- **50 Casos Curtos / Genéricos:** Garantir que o sistema não dê chutes em descrições como "muito escuro".
- **50 Casos de Ruído e Fora de Escopo:** Elogios e dúvidas que devem cair em `Geral` ou abstenção.

### 12.2. Testes de Integração do Ciclo de Feedback
- **Teste de Imutabilidade:** Garantir que um `PATCH` alterando o setor da demanda não altere o campo `setor_sugerido_original` em `classificacoes_feedback`.
- **Teste de Reclassificação Sucessiva:** Simular 3 alterações consecutivas de setor na mesma ocorrência e verificar se os 3 registros cronológicos foram preservados com os respectivos autores.
- **Teste de Sanitização de PII:** Submeter uma manifestação contendo CPF e telefone e certificar que a cópia direcionada para a esteira de curadoria teve os dados mascarados.

---

## 13. Matriz de Riscos, Limitações e Mitigações

| Risco Identificado | Severidade | Probabilidade | Mitigação Arquitetural |
| :--- | :---: | :---: | :--- |
| **Sobrescrita inadvertida do histórico da IA** | Alta | Média | Isolamento em coleção dedicada `classificacoes_feedback` com regras de append-only. |
| **Viés de confirmação dos servidores (efeito carimbo)** | Média | Alta | Separação entre TCA operacional e auditoria cega periódica da Ouvidoria. |
| **Envenenamento de dados por erro humano** | Alta | Baixa | Bloqueio de auto-treino em tempo real; quarentena e validação humana obrigatória. |
| **Vazamento de dados pessoais no dataset de treino** | Alta | Baixa | Sanitização automatizada por regex antes do envio à esteira de curadoria. |
| **Sobrecarga de chamados na Ouvidoria por abstenção** | Média | Baixa | Calibração criteriosa dos limiares de cosseno (score $\ge 0.65$ e margem $\ge 0.08$). |

---

## 14. Plano de Implementação em Fases

```
┌────────────────────────────────────────────────────────────────────────┐
│                        CRONOGRAMA DE IMPLANTAÇÃO                       │
├────────────────────────────────────────────────────────────────────────┤
│ FASE 1: Contratos, Domínio e Fichas Setoriais (Sprints 1-2)            │
│ • Definição de SetorDefinition e Fichas dos 15 Setores no shared       │
│ • Criação da coleção classificacoes_feedback e schemas TypeScript      │
│ • Desacoplamento do campo setor em demandaModel.ts                     │
├────────────────────────────────────────────────────────────────────────┤
│ FASE 2: Motor Semântico ONNX e Triagem Assíncrona (Sprints 3-4)        │
│ • Integração da biblioteca ONNX Runtime local                          │
│ • Implementação do pipeline de cálculo de similaridade e abstenção     │
│ • Desacoplamento assíncrono no demandaService                          │
│ • Implementação da contingência em regras ponderadas                   │
├────────────────────────────────────────────────────────────────────────┤
│ FASE 3: Painel Administrativo de Decisão e Feedback (Sprint 5)         │
│ • Interface de triagem com botões [Confirmar] e [Alterar Setor]        │
│ • Resolução de permissões RBAC para redirecionamento entre secretarias │
│ • Gravação de auditoria em classificacoes_feedback                     │
├────────────────────────────────────────────────────────────────────────┤
│ FASE 4: Dashboard de Métricas e Esteira de Curadoria (Sprint 6)        │
│ • Construção da tela "Qualidade da Triagem" no frontend da prefeitura  │
│ • Implementação dos cálculos de TCA, TCR e matriz de redirecionamento  │
│ • Esteira de quarentena e sanitização de PII para Active Learning      │
├────────────────────────────────────────────────────────────────────────┤
│ FASE 5: Homologação com Golden Dataset e Virada de Chave (Sprint 7)    │
│ • Execução do benchmark comparativo contra a heurística antiga         │
│ • Treinamento das equipes de atendimento e deploy oficial              │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 15. Estimativa de Complexidade e Requisitos de Infraestrutura

- **Runtime:** Node.js 20+ LTS (ESM);
- **Memória RAM Adicional:** Entre 100 MB e 150 MB (execução do ONNX e cache de vetores das fichas);
- **Processamento:** 1 vCPU compartilhado supre a demanda (~25 ms por triagem e agregação de feedback);
- **Armazenamento:** ~70 MB para o arquivo `.onnx` e armazenamento leve de documentos NoSQL no Firestore;
- **Custo Financeiro Direto:** **R$ 0,00** (sem necessidade de GPUs, clusters dedicados ou APIs pagas).

---

## 16. Decisão Arquitetural Justificada (ADR-004 Consolidada)

### ADR-004: Motor Híbrido de Embeddings Locais, Abstenção Ativa e Governança de Feedback Administrativo

- **Status:** Proposta Aprovada e Complementada.
- **Contexto:** A classificação atual por Regex falha por precedência sequencial arbitrária, intolerância ortográfica e gravação cega imediata no banco, bloqueando servidores no RBAC. Não há histórico de feedback administrativo ou acompanhamento da qualidade das sugestões. Custos de APIs pagas e violações da LGPD são inadmissíveis.
- **Decisão Arquitetural:**
  1. Catálogo oficial e formal de 15 setores e fichas de competência em `@falacidadao/shared`;
  2. Motor de embeddings semânticos multilíngues locais via ONNX Runtime, com contingência determinística ponderada;
  3. Abstenção ativa formal para casos de baixa confiança ou ambiguidade;
  4. Triagem assíncrona desacoplada do endpoint HTTP de criação de demanda;
  5. Estrutura imutável e dedicada de feedback administrativo (`classificacoes_feedback`), preservando o setor originalmente sugerido, as métricas de inferência, a decisão do gestor e o histórico de reclassificações;
  6. Painel executivo na prefeitura com indicadores operacionais (TCA, TCR, abstenções, matriz de confusão) e bloqueio de conclusões com amostra insuficiente ($N < 30$);
  7. Esteira de aprendizado ativo com quarentena, anonimização rigorosa e curadoria humana obrigatória antes da atualização das Fichas de Competência.
- **Consequências Positivas:** Custo zero de licenças; garantia irrestrita de privacidade (LGPD); tolerância semântica natural a expressões populares brasileiras; rastreabilidade de ponta a ponta; autonomia para o gestor municipal auditar e aprimorar continuamente o sistema.
- **Consequências Negativas / Trade-offs:** Demanda um esforço inicial de curadoria das Fichas Setoriais e requer acréscimo modesto de ~120 MB de memória RAM no backend municipal.
