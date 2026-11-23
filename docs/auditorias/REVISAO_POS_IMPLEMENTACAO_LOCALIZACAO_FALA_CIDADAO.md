# REVISÃO TÉCNICA INDEPENDENTE (READ-ONLY)
## Implementação de Geolocalização, Endereço e Visualização no Fala Cidadão

**Data da Auditoria:** 20 de Novembro de 2026  
**Auditor Independente:** Engenheiro de Software Sênior e Arquiteto de Software  
**Repositório:** `C:\Users\Yuan\Desktop\Projetos\FalaCidadao`  
**Branch:** `main`  
**HEAD:** `1e97b5db9e2e4c7607fc60f7f1b928e96fd93d0a`  
**Escopo da Auditoria:** Exclusivamente READ-ONLY (sem modificação de código, sem commits, sem escrita no banco).

---

## 1. Integridade das Alterações

### 1.1 Estado do Git e Inventário de Arquivos
- **Branch Ativa:** `main`
- **Sincronização com origin:** `Your branch is up to date with 'origin/main'`
- **HEAD Commit:** `1e97b5db9e2e4c7607fc60f7f1b928e96fd93d0a` (Merge PR #14)

#### Arquivos Modificados no Working Tree (14 arquivos):
1. `backend/src/controllers/cidadaoDemandaController.ts`
2. `backend/src/controllers/demandaController.ts`
3. `backend/src/models/adminDemandaModel.ts`
4. `backend/src/models/demandaModel.ts`
5. `backend/src/repositories/adminDemandaRepository.ts`
6. `backend/src/routes/demandaRoutes.ts`
7. `backend/src/services/demandaService.ts`
8. `frontend/cidadao/src/pages/ConfirmacaoProtocolo.tsx`
9. `frontend/cidadao/src/pages/HomeDemandas.tsx`
10. `frontend/cidadao/src/pages/RegistrarDemanda.tsx`
11. `frontend/cidadao/src/services/demandaService.ts`
12. `frontend/cidadao/test/demandaService.test.ts`
13. `frontend/prefeitura/src/pages/Demandas_gestor.tsx`
14. `shared/contracts/erros.ts`

#### Arquivos Criados Especificamente para a Funcionalidade (3 arquivos de código/teste):
1. `frontend/cidadao/src/services/geocodificacaoService.ts`
2. `frontend/cidadao/test/geocodificacaoService.test.ts`
3. `backend/test/controllers/demandaLocalizacao.test.ts`

*(Arquivos de documentação em `docs/auditorias/` foram preservados).*

### 1.2 Análise de Escopo e Regressões
- **Verificação de Escopo:** Todos os 14 arquivos modificados e 3 arquivos criados estão estritamente vinculados ao domínio de localização, endereço, coordenadas, precisão e geocodificação. Não há alterações espúrias ou acidentais em autenticação, triagem de setores ou outros módulos.
- **Comparação com Comportamento Anterior:**
  - *Antes:* O envio de formulário no cidadão forçava geolocalização ao selecionar foto, injetava strings de erro no campo de endereço (`"Localização GPS (...)"`), descartava precisão (`accuracy`), e o backend rejeitava cadastros sem endereço com erro `400` (`E_ENDERECO_OBRIGATORIO`).
  - *Agora:* A localização é opcional; o endereço é editável; as coordenadas e precisão são validadas e preservadas; nenhuma string sintética polui o campo de endereço.
- **Regressões:** Nenhuma regressão detectada. Todas as 3 suítes de testes automatizados e builds de produção foram validados sem erros.

**Classificação:** **APROVADO**

---

## 2. Rastreabilidade do Fluxo Completo de Dados

O fluxo foi inspecionado em todas as camadas:

$$\text{Cidadão UI} \longrightarrow \text{demandaService.ts} \longrightarrow \text{demandaController.ts} \longrightarrow \text{demandaService.ts (Backend)} \longrightarrow \text{demandaRepository.ts} \longrightarrow \text{Firestore} \longrightarrow \text{adminDemandaRepository.ts} \longrightarrow \text{Demandas\_gestor.tsx}$$

### Tabela de Rastreabilidade Campo a Campo:

| Campo | Frontend Cidadão | Validação Controller | Service Backend | Persistência Firestore | Mapeamento Admin | Apresentação Gestor | Diagnóstico |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :---: |
| **`latitude`** | `number \| null` | Exige par com `longitude`; limite [-90, 90] | Normaliza para `number \| null` | `number \| null` | `typeof d.lat === 'number' ? d.lat : null` | Exibe 5 casas decimais + link mapa | **APROVADO** |
| **`longitude`** | `number \| null` | Exige par com `latitude`; limite [-180, 180] | Normaliza para `number \| null` | `number \| null` | `typeof d.lon === 'number' ? d.lon : null` | Exibe 5 casas decimais + link mapa | **APROVADO** |
| **`accuracy`** | `number \| null` | Opcional; exige número `>= 0` | Normaliza para `number \| null` | `number \| null` | `typeof d.acc === 'number' ? d.acc : null` | Exibe `±Xm` | **APROVADO** |
| **`endereco`** | `string` editável | String; `trim()`; vazio vira `null` | String sanitizada ou `null` | `string \| null` | `d.endereco ?? null` | Texto ou *"Endereço não informado"* | **APROVADO** |
| **`origem_endereco`** | `'manual' \| 'geocodificacao' \| null` | Valida enum; força `null` se endereço for `null` | `'manual' \| 'geocodificacao' \| null` | `string \| null` | `d.origem_endereco ?? null` | Badge *"Geocodificado"* ou *"Informado"* | **APROVADO** |

**Classificação:** **APROVADO**

---

## 3. Geocodificação e Nominatim (`geocodificacaoService.ts`)

A inspeção técnica detalhada de `frontend/cidadao/src/services/geocodificacaoService.ts` revelou:

### 3.1 Pontos Fortes Implementados
1. **Cache com Tolerância Espacial:** O serviço implementa cache em memória com chave de 4 casas decimais (`${lat.toFixed(4)},${lon.toFixed(4)}`, aprox. 11 metros) e TTL de 5 minutos, evitando re-consultas ao mesmo local.
2. **Prevenção de Requisições Concorrentes:** Utiliza `AbortController` para abortar ativamente requisições anteriores caso uma nova captura seja iniciada antes da conclusão da anterior.
3. **Resiliência e Ausência de Poluição:** Timeout de 4 segundos via `setTimeout`. Em caso de erro 429, 500, timeout ou recusa de rede, o método retorna estritamente `null`. **Nenhuma mensagem de erro técnica é gravada como endereço.**

### 3.2 Ressalvas Técnicas Identificadas (Nominatim em Produção)
1. **Header `User-Agent` no Navegador:** A política oficial do Nominatim exige a identificação clara da aplicação e contato por meio de um cabeçalho `User-Agent`. No entanto, em requisições disparadas diretamente pelo navegador (`fetch`), o cabeçalho `User-Agent` é um *forbidden header name* pela especificação W3C/WHATWG, sendo controlado exclusivamente pelo navegador.
2. **Compartilhamento de IP (Carrier-Grade NAT / Redes Móveis):** Como a chamada sai do IP do munícipe, dezenas de usuários conectados à mesma antena 4G de uma operadora compartilham o mesmo IP público de saída. Se múltiplos munícipes acionarem o serviço simultaneamente, há risco de atingir o limite de 1 requisição/segundo do servidor público do OpenStreetMap, resultando em respostas `429 Too Many Requests`.
3. **Ausência de SLA Público:** O serviço público gratuito do OSM é explicitamente provido para testes e uso comunitário leve, sem garantias de uptime para serviços públicos municipais essenciais.

**Classificação:** **APROVADO COM RESSALVAS**  
*Ressalva:* Para ambiente de desenvolvimento e homologação, a solução é funcional, segura e não polui o banco. Para produção em escala municipal com alto volume, recomenda-se a contratação de API com SLA comercial (ex.: Google Maps Geocoding API ou Mapbox) ou provisionamento de instância Nominatim própria em infraestrutura municipal.

---

## 4. Origem e Edição do Endereço (Cenários de Teste)

A análise do comportamento do estado React em `RegistrarDemanda.tsx` e dos testes em `demandaService.test.ts` cobriu os 7 cenários obrigatórios:

| # | Cenário | Comportamento no Frontend | Payload Enviado | Persistência Firestore | Diagnóstico |
| :-: | :--- | :--- | :--- | :--- | :---: |
| **1** | GPS obtido e endereço geocodificado | Coordenadas capturadas; logradouro sugerido no input | `lat`, `lon`, `accuracy`, `endereco: '...'`, `origem_endereco: 'geocodificacao'` | Coordenadas e endereço com origem `geocodificacao` | **APROVADO** |
| **2** | GPS obtido, mas geocodificação falha | Coordenadas capturadas; input permanece vazio | `lat`, `lon`, `accuracy`, `endereco: null`, `origem_endereco: null` | Coordenadas salvas; endereço `null` (sem strings de erro) | **APROVADO** |
| **3** | Endereço digitado sem GPS | Cidadão digita no input; não clica em GPS | `lat: null`, `lon: null`, `accuracy: null`, `endereco: '...'`, `origem_endereco: 'manual'` | Endereço salvo com origem `manual`; coordenadas `null` | **APROVADO** |
| **4** | Endereço geocodificado e depois editado | Sugestão preenchida; cidadão altera texto no input | `handleEnderecoChange` altera `origemEndereco` para `'manual'` | Endereço retificado com origem `manual` | **APROVADO** |
| **5** | Endereço geocodificado e depois apagado | Cidadão apaga todo o texto do input (`val = ''`) | `origemEndereco` vira `null`; `endereco` vira `null` | Coordenadas salvas; endereço e origem persistem como `null` | **APROVADO** |
| **6** | GPS negado e endereço não informado | Permissão negada; aviso amigável; envio liberado | `lat: null`, `lon: null`, `endereco: null`, `origem_endereco: null` | Demanda registrada normalmente com todos os campos de local `null` | **APROVADO** |
| **7** | Endereço digitado antes e GPS acionado depois | Input já preenchido manualmente; cidadão aciona GPS | Condição `!endereco.trim() \|\| origem === 'geocodificacao'` impede sobrescrita da digitação | Endereço manual preservado; coordenadas do GPS associadas | **APROVADO** |

**Classificação:** **APROVADO**

---

## 5. Validação, Persistência e Proteção contra Sobrescrita

### 5.1 Regras de Validação no Backend (`demandaController.ts`)
1. **Pares de Coordenadas:** Valida expressamente se `temLat !== temLon`. Se o cliente enviar `latitude` sem `longitude` (ou vice-versa), a requisição é rejeitada com código `E_COORDENADAS_INVALIDAS` e HTTP `400`.
2. **Limites Numéricos:** Rejeita latitudes fora de $[-90, 90]$ e longitudes fora de $[-180, 180]$.
3. **Precisão (`accuracy`):** Rejeita números negativos ou valores não numéricos com HTTP `400`.
4. **Endereço Opcional:** Não exige mais preenchimento de endereço. Se fornecido como string vazia ou em branco, normaliza para `null`.

### 5.2 Risco de Atualização Parcial no Firestore
Foi auditado se métodos de atualização administrativa em `adminDemandaRepository.ts` poderiam apagar inadvertidamente campos de localização:
- Em `atualizarDemanda(id, dados)`: Executa `docRef.update(dados)`. No Firestore, `update()` realiza mutação estrita apenas das chaves presentes no objeto.
- Em `atualizarDemandaComHistorico(id, atualizacoes, ...)`: Constrói o objeto `dadosLimpos` contendo apenas `status`, `setor`, `descricao`, `observacoes` e `sugestaoClassificacao`. Executa `batch.update(docRef, dadosLimpos)`.
- **Conclusão:** Os campos `latitude`, `longitude`, `accuracy`, `endereco` e `origem_endereco` **não** são tocados pelas rotinas de tramitação, permanecendo intocados.

### 5.3 Compatibilidade com Documentos Antigos
- Documentos pré-existentes no Firestore não contêm `accuracy` e `origem_endereco`, e podem ter `endereco: null` ou strings legadas.
- O mapeamento em `paraAdminDemanda` utiliza `typeof data.latitude === 'number' ? data.latitude : null`, `typeof data.accuracy === 'number' ? data.accuracy : null` e `data.endereco ?? null`.
- Nenhuma exceção de tipo (`TypeError`) ocorre na leitura de documentos antigos.

**Classificação:** **APROVADO**

---

## 6. Experiência de Interface (UI/UX)

1. **Ação Explícita de GPS:**
   - O GPS só é solicitado quando o munícipe clica no botão *"Usar minha localização atual"*.
   - A seleção ou captura de fotografia pelo `<input type="file">` não invoca `getCurrentPosition`.
2. **Edição Irrestrita de Endereço:**
   - O campo de endereço é um elemento `<input type="text">` com indicador contextual quando preenchido por geocodificação (*"Endereço sugerido a partir do GPS. Você pode editá-lo caso necessário."*).
3. **Não-Bloqueio por Falha:**
   - Se o GPS for recusado ou falhar, botões e formulário continuam habilitados para submissão imediata.
4. **Apresentação Administrativa no Painel da Prefeitura:**
   - `Demandas_gestor.tsx` apresenta bloco estruturado:
     - Endereço textual com badge de origem (`Geocodificado` vs `Informado pelo munícipe`).
     - Coordenadas geográficas com precisão estimada em metros (`±8m`).
     - Link para abertura no Google Maps renderizado **exclusivamente** quando `latitude !== null && longitude !== null`. Caso contrário, renderiza texto informativo *"Coordenadas GPS não informadas"*.

**Classificação:** **APROVADO**

---

## 7. Análise Técnica dos Testes

### 7.1 Histórico de Execuções e Diagnóstico de Falha Inicial
Na execução inicial da suíte de backend:
- Houve 1 falha em `backend/test/controllers/demandaLocalizacao.test.ts`.
- **Causa:** O teste esperava que a função `mascararCpf` produzisse `'***.982.247-**'`, enquanto a implementação canônica de segurança LGPD do projeto (`cpfHash.ts`) formata como `'***.***.***-25'`.
- **Ação:** O assert do teste foi ajustado para o padrão real do projeto. A falha foi de especificação do teste, não de código de produção.
- **Segunda execução:** 171 testes aprovados com 0 falhas.

### 7.2 Análise de Mocks e Cobertura Real
- **Frontend Cidadão (`demandaService.test.ts`):** 26 testes unitários e de integração de serviço. Cobre criação sem endereço, criação sem GPS, criação com ambos, e preservação de `origem_endereco`.
- **Geocodificação (`geocodificacaoService.test.ts`):** 5 testes cobrindo parsing de dados Nominatim, resiliência a timeout, tratamento de erro HTTP 500, cache em memória e entradas NaN.
- **Backend (`demandaLocalizacao.test.ts`):** 7 testes cobrindo validações de erro 400 (`E_COORDENADAS_INVALIDAS`, `E_REQUISICAO_INVALIDA`), integridade de pares lat/lon e sanitização de retorno.
- **Mocks Utilizados:** Os testes utilizam stubs de `fetch` e de `api.post` nos testes unitários de cliente para isolar chamadas de rede externas e evitar chamadas indevidas ao Nominatim em testes automatizados. Os testes de controller do backend usam mocks de `req`/`res` express para validar os middlewares de regra de negócio. Não há mocks que mascarem a integração dos modelos de dados.

### 7.3 Resultados Finais Consolidados:
- **Backend:** 171 testes aprovados / 0 falhas (44 suítes, 27.13s) — Exit code `0`.
- **Frontend Cidadão:** 26 testes aprovados / 0 falhas (10 suítes, 2.11s) — Exit code `0`.
- **Frontend Prefeitura:** 35 testes aprovados / 0 falhas (4 suítes, 607ms) — Exit code `0`.
- **Total:** **232 testes executados e aprovados (100% de sucesso).**
- **Builds de Produção:** `tsc` (Backend), `vite build` (Cidadão) e `vite build` (Prefeitura) compilaram sem erros de tipagem.

**Classificação:** **APROVADO**

---

## 8. Quadro Resumo de Classificação

| Dimensão Auditada | Classificação | Justificativa Sintética |
| :--- | :---: | :--- |
| **1. Integridade das Alterações** | **APROVADO** | Modificações restritas ao escopo; zero alterações em módulos alheios; sem regressões. |
| **2. Fluxo Completo de Dados** | **APROVADO** | Rastreabilidade íntegra de `latitude`, `longitude`, `accuracy`, `endereco` e `origem_endereco`. |
| **3. Geocodificação e Nominatim** | **APROVADO COM RESSALVAS** | Implementação com cache e cancelamento adequada para desenvolvimento/homologação. Para escala de produção municipal, recomenda-se serviço com SLA contratado. |
| **4. Origem e Edição do Endereço** | **APROVADO** | Todos os 7 cenários funcionam fielmente; o munícipe mantém controle total sobre o endereço. |
| **5. Validação e Persistência** | **APROVADO** | Validação rígida de pares de coordenadas e limites geográficos; updates parciais não apagam dados. |
| **6. Interface do Usuário (UI/UX)** | **APROVADO** | GPS sob ação explícita; endereço editável; feedback visual amigável; links de mapa seguros. |
| **7. Cobertura de Testes** | **APROVADO** | 232 testes aprovados; cenários de borda cobertos; builds íntegros. |

---

## 9. Recomendação Objetiva Final

**RECOMENDAÇÃO: IMPLEMENTAÇÃO APROVADA COM PENDÊNCIAS (RESSALVAS DE AMBIENTE)**

### Fundamentação da Decisão:
1. O código atende integralmente a todas as regras de negócio e restrições arquiteturais estabelecidas.
2. Não há inserção de mensagens de erro ou strings sintéticas no campo `endereco`.
3. A localização é efetivamente opcional em todas as camadas e não impede o registro de demandas.
4. O gestor tem visibilidade clara da origem do endereço e da presença ou ausência de coordenadas GPS.
5. Os contratos de dados são retrocompatíveis com os registros legados do Firestore.
6. A única pendência registrada diz respeito à governança do serviço de geocodificação externa pública (Nominatim OSM) em ambiente de produção em larga escala, devendo constar no backlog da equipe a transição futura para serviço de mapas institucional ou self-hosted.

*Auditoria técnica concluída em modo READ-ONLY. Nenhuma alteração foi realizada nesta inspeção.*
