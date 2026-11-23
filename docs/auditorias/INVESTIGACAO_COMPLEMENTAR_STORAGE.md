# FALA CIDADÃO — INVESTIGAÇÃO COMPLEMENTAR DE SEGURANÇA DO SUPABASE STORAGE

**Data:** 23 de Novembro de 2026  
**Auditor:** Engenharia Backend & Especialista em Segurança  
**Tipo de Auditoria:** Estritamente READ-ONLY (Sem modificação de código)  
**Ambiente:** Node.js v24.11.0 / Express / TypeScript / Firebase Firestore / Supabase Storage  
**Branch:** `feature/configuracao-ambientes-firebase`  
**Parecer Geral:** **APTA COM RESSALVAS**

---

## 1. Vínculo Upload-Demanda

### 1.1 Respostas Objetivas aos 8 Questionamentos

1. **O backend aceita qualquer `storagePath` enviado pelo frontend?**
   - **SIM.** Em `backend/src/controllers/demandaController.ts` (`criarDemanda`), o campo `fotoUrl` não possui validação de tipo ou schema. Em `storageService.ts` (`extrairReferenciaEstavel`), qualquer string com prefixo `demandas/` é aceita como caminho do Supabase, e qualquer outra string cai na regra de fallback (`return str;`), sendo persistida literalmente no Firestore.
2. **O backend verifica se o objeto existe no Supabase antes de associá-lo à demanda?**
   - **NÃO.** Nem o `demandaController.ts` nem o `demandaService.ts` realizam chamada de checagem (`stat`, `list` ou `head`) no Supabase Storage para averiguar a existência física do objeto antes de gravar o documento no Firestore.
3. **Existe alguma comprovação de que o upload foi realizado pelo mesmo fluxo de criação da demanda?**
   - **NÃO.** O endpoint `POST /api/upload` e o endpoint `POST /api/demandas` são transações HTTP completamente desacopladas e sem estado compartilhado. Não há token de correlação, nonce, assinatura criptográfica (HMAC) ou reserva prévia em banco que comprove que a foto enviada em `fotoUrl` foi carregada pelo autor daquela demanda.
4. **Um usuário poderia associar à sua demanda uma fotografia cujo caminho pertence a outra demanda?**
   - **SIM.** Caso um usuário conheça ou adivinhe o caminho relativo de outra fotografia (ex.: `demandas/2026/11/foto-<UUID>.jpg`), ele pode enviar esse caminho no corpo do `POST /api/demandas`. O backend não verifica se a referência já pertence a outra demanda cadastrada no Firestore.
5. **Uma Signed URL arbitrária pode ser transformada em referência estável e persistida?**
   - **SIM.** O regex em `extrairReferenciaEstavel`:
     ```typescript
     const matchSupabaseUrl = str.match(/\/storage\/v1\/object\/(?:sign|public)\/[^/]+\/(demandas\/[^?#]+)/i);
     ```
     Captura qualquer URL que contenha o fragmento `/storage/v1/object/sign/<qualquer_bucket>/demandas/...`, inclusive de projetos ou buckets de terceiros. Se a URL assinada for de outro provedor (ex.: AWS S3 ou Cloudinary), a regra 3 a preserva na íntegra e a grava no Firestore.
6. **Existe validação de prefixo, formato, extensão e integridade do caminho?**
   - **NÃO.** Não há validação rígida por expressão regular (ex.: `^demandas\/\d{4}\/\d{2}\/foto-[0-9a-fA-F-]{36}\.(jpg|png|webp)$`). Qualquer valor iniciando com `demandas/` (como `demandas/teste.txt` ou caminhos arbitrários) é tratado como referência válida de storage.
7. **O endpoint de upload permite criar objetos sem vínculo com uma demanda?**
   - **SIM.** Um cliente pode invocar `POST /api/upload` de forma avulsa, carregar arquivos de até 10 MB e nunca submeter a criação da demanda correspondente. Os arquivos permanecem gravados no bucket Supabase por tempo indeterminado.
8. **Existem limites que evitem abuso e acúmulo excessivo de arquivos?**
   - **PARCIAL.** O endpoint `POST /api/upload` é protegido apenas pelo middleware `limitadorIp` (30 requisições por minuto por IP armazenadas em memória volátil). Não há autenticação, não há CAPTCHA no upload, não há quota global e a memória do limitador é reiniciada a cada reinício do servidor. No plano gratuito do Supabase (1 GB de storage), 100 uploads de 10 MB esgotam 100% da capacidade total do bucket.

### 1.2 Classificação da Dimensão: **RESSALVA**
- **Justificativa:** O desacoplamento atual não quebra a funcionalidade principal em ambiente controlado de homologação acadêmica, mas apresenta vulnerabilidade a arquivos órfãos, spoofing de referências entre demandas e esgotamento de quota caso exposto publicamente sem salvaguardas adicionais.

---

## 2. Autorização das Rotas Legadas

Foi realizada auditoria exaustiva nas 4 rotas de consulta de demandas no backend, comparando mecanismos de segurança, middlewares e dados expostos.

### 2.1 Matriz Comparativa de Segurança de Rotas

| Rota e Método | Middlewares Aplicados | Campos Obrigatórios | Validação de Identidade (CPF/UUID/Protocolo) | Exige CAPTCHA? | Rate Limiters Ativos | Expõe `fotoUrl`? | Permite Obter Signed URL? |
| :--- | :--- | :--- | :--- | :---: | :---: | :---: | :---: |
| `GET /api/demandas/:protocolo` *(legada)* | `deprecationMiddleware` | `:protocolo` (path) + `cpf` ou `uuid` (query) | `protocolo` limpo; `uuid` busca CPF em `cidadaos`; valida `buscarPorProtocoloECpfHash` | **NÃO** | **Nenhum** (Nem IP, nem CPF) | **SIM** | **SIM** (`resolverUrlFotoParaLeitura`) |
| `GET /api/demandas/cidadao` *(legada)* | `deprecationMiddleware` | `cpf` ou `uuid` (query) | `uuid` busca CPF em `cidadaos`; lista todas as demandas por CPF hash | **NÃO** | **Nenhum** (Nem IP, nem CPF) | **SIM** | **SIM** (`resolverUrlFotoParaLeitura`) |
| `POST /api/cidadao/demandas/consulta` *(moderna - Nível 1)* | `limitadorIp`, `limitadorCpf` | `cpf` (body) | Validação algorítmica de CPF (`validarCPF`); hash SHA-256 | **NÃO** | `limitadorIp` (30/min) + `limitadorCpf` (10/min) | **NÃO** (Resumo não expõe foto) | **NÃO** |
| `POST /api/cidadao/demandas/detalhe` *(moderna - Nível 2)* | `limitadorIp`, `limitadorCpf`, `captchaGuard` | `protocolo`, `cpf`, `captcha_token` (body) | Validação estrita de CPF algorítmico + hash do protocolo; auditoria em banco | **SIM** (`captchaGuard`) | `limitadorIp` (30/min) + `limitadorCpf` (10/min) | **SIM** | **SIM** (`resolverUrlFotoParaLeitura`) |

### 2.2 Investigação de Vetores de Consulta e Bypass
1. **Somente o Protocolo é suficiente para obter a foto?**
   - **NÃO.** Em `GET /api/demandas/:protocolo`, a função `obterCpfDaRequisicao(req)` lança `AppError('CPF ou UUID são obrigatórios.', 400)` se nem `cpf` nem `uuid` forem passados. Conhecer apenas o protocolo não permite acessar a demanda nem sua foto.
2. **Somente o UUID do Cidadão é suficiente para obter as fotos?**
   - **SIM nas rotas legadas.** Se um agente obtiver o UUID do cidadão (gerado em `cidadaoRepository.ts`), ele pode chamar:
     - `GET /api/demandas/cidadao?uuid=<UUID>`: retorna todas as demandas do cidadão com URLs assinadas válidas para todas as fotos.
     - `GET /api/demandas/<protocolo>?uuid=<UUID>`: retorna a demanda específica e sua foto assinada.
   - O UUID atua efetivamente como chave mestra nas rotas legadas, sem exigir conhecimento do CPF e sem proteção de CAPTCHA ou rate limit.
3. **Os frontends utilizam as rotas legadas?**
   - **NÃO.** A inspeção em `frontend/cidadao` e `frontend/prefeitura` comprovou que **nenhum dos dois frontends consome `GET /api/demandas/:protocolo` ou `GET /api/demandas/cidadao`**. O frontend do cidadão utiliza exclusivamente `POST /api/cidadao/demandas/consulta` (Nível 1) e `POST /api/cidadao/demandas/detalhe` (Nível 2). O frontend da prefeitura utiliza exclusivamente as rotas autenticadas sob `/api/admin/demandas`.

### 2.3 Classificação da Dimensão: **RESSALVA**
- **Justificativa:** As rotas legadas mantêm brechas conceituais (ausência de rate limiter e possibilidade de consulta somente com UUID sem CAPTCHA), embora já estejam depreciadas com headers HTTP RFC (`Deprecation`, `Sunset`, `Link`) e não sejam mais utilizadas pelos frontends oficiais.

---

## 3. Comportamento do Fallback

### 3.1 Mapeamento Detalhado por Cenário

A inspeção em `backend/src/services/storageService.ts` e `backend/src/config/supabase.ts` revelou como o sistema se comporta sob diferentes condições operacionais:

```
[Fluxo de Decisão em salvarFoto]
           |
           +---> isSupabaseStorageConfigured()?
                    |
                    |-- [NÃO] ----------------------------------------------+
                    |                                                       |
                    +-- [SIM]                                               |
                          |                                                 |
                          v                                                 |
                     getSupabaseAdminClient()                               |
                          |                                                 |
                          +--> upload(storagePath, buffer)                  |
                                 |                                          |
                                 |-- Sucesso: retorna { provedor: 'supabase' }
                                 |                                          |
                                 +-- Erro remoto/rede: LANÇA AppError 502   |
                                                                            |
    +-----------------------------------------------------------------------+
    |
    v
[salvarArquivoLocal] ---> Salva em process.cwd()/uploads/
                     ---> Retorna { provedor: 'local', storagePath: null }
```

| Cenário Analisado | O Fallback Local é Ativado? | Comportamento Real do Sistema | Risco Associado |
| :--- | :---: | :--- | :--- |
| **1. Supabase Não Configurado** (`SUPABASE_URL` ou chave ausente no `.env`) | **SIM** | `isSupabaseStorageConfigured()` retorna `false`. Emite log de aviso e grava em disco local (`backend/uploads/`). | **ALTO em Produção:** Se esquecido no deploy de produção, grava silenciosamente em disco efêmero. |
| **2. Supabase Configurado, mas Indisponível** (Queda de rede, DNS, timeout) | **NÃO** | O método `upload()` rejeita a Promise ou retorna erro de conexão. O bloco `if (error)` lança `AppError(..., 502, 'E_STORAGE')`. A requisição é abortada. | **BAIXO:** Comportamento correto (Fail Fast). Não mascara falhas de infraestrutura. |
| **3. Falha de Autenticação no Supabase** (Chave expirada ou inválida) | **NÃO** | A API do Supabase retorna status 401/403 com mensagem de erro. O código captura o erro e lança `AppError(..., 502, 'E_STORAGE')`. | **BAIXO:** Fail Fast adequado. |
| **4. Falha Durante o Upload** (Cota cheia, bucket inexistente) | **NÃO** | Supabase retorna objeto `error`. Código lança `AppError(..., 502, 'E_STORAGE')`. | **BAIXO:** Não há fallback acidental. |
| **5. Desenvolvimento Local Offline** | **SIM** | Sem credenciais no `.env.emulator`, opera normalmente em modo desconectado no disco local. | **NENHUM:** Comportamento desejado e ergonômico para a equipe de desenvolvimento. |
| **6. Ambiente de Produção Serverless** | **SIM (Silencioso se desconfigurado)** | Se as variáveis de ambiente forem omitidas no painel de hospedagem, o backend fará fallback local para o filesystem da Function (read-only ou descartado após execução). | **CRÍTICO:** Imagens desaparecem no ciclo de vida de cold starts da Vercel. |

### 3.2 Confirmação sobre Falhas Remotas
- **Uma falha remota provoca fallback local silencioso?**  
  **NÃO.** Foi comprovado no código que se o Supabase estiver configurado e falhar remotamente (queda, autenticação, cota ou erro 500), o sistema **NÃO** recorre ao disco local. Ele interrompe a requisição e devolve erro 502 Bad Gateway com código `E_STORAGE`.
- **Onde reside o perigo do fallback?**  
  Reside unicamente na **inicialização sem variáveis de ambiente** em ambiente de produção, onde o sistema não impede a subida da aplicação e não bloqueia o upload local.

### 3.3 Classificação da Dimensão: **RESSALVA**

---

## 4. Reconciliação dos Testes

### 4.1 Tabela de Reexecução Completa dos Testes

Todas as suítes disponíveis foram reexecutadas individualmente de forma controlada e não destrutiva no diretório `backend`:

| Suíte de Testes | Comando Exato Executado | Aprovados | Reprovados | Ignorados | Incluído na Bateria Anterior (60)? |
| :--- | :--- | :---: | :---: | :---: | :---: |
| `validacaoImagem.test.ts` | `npx tsx --test test/utils/validacaoImagem.test.ts` | **12** | 0 | 0 | **SIM** |
| `storageService.test.ts` | `npx tsx --test test/services/storageService.test.ts` | **16** | 0 | 0 | **SIM** |
| `uploadController.test.ts` | `npx tsx --test test/controllers/uploadController.test.ts` | **1** | 0 | 0 | **SIM** |
| `demandaLocalizacao.test.ts` | `npx tsx --test test/controllers/demandaLocalizacao.test.ts` | **7** | 0 | 0 | **SIM** |
| `sugestaoSetorService.test.ts` | `npx tsx --test test/services/sugestaoSetorService.test.ts` | **12** | 0 | 0 | **SIM** |
| `cpfSecurity.test.ts` | `npx tsx --test test/utils/cpfSecurity.test.ts` | **6** | 0 | 0 | **SIM** |
| `protocoloService.test.ts` | `npx tsx --test test/services/protocoloService.test.ts` | **3** | 0 | 0 | **SIM** |
| `AppError.test.ts` | `npx tsx --test test/utils/AppError.test.ts` | **3** | 0 | 0 | **SIM** |
| `cidadaoDemandaController.test.ts` | `npx tsx --test test/controllers/cidadaoDemandaController.test.ts` | **5** | 0 | 0 | **NÃO** *(Auditada separadamente)* |

### 4.2 Balanço Numérico Exato
- **Total de testes da bateria original (8 suítes agrupadas):** **60 testes aprovados** (0 falhas).
- **Testes adicionais auditados individualmente:** **5 testes** (`cidadaoDemandaController.test.ts`).
- **Total de testes únicos avaliados e aprovados:** **65 testes** (0 falhas).
- **Total acumulado de execuções de testes durante as auditorias:** **130 execuções individuais** (100% de consistência determinística).

### 4.3 Lacuna de Testes de Integração
- **LACUNA IDENTIFICADA:** Não existe atualmente nenhum teste de integração end-to-end que execute a cadeia completa:
  `[Arquivo Binário] -> POST /api/upload -> [Captura storagePath] -> POST /api/demandas -> [Persistência Firestore] -> GET /api/admin/demandas/:id ou POST /api/cidadao/demandas/detalhe -> [Validação da Signed URL gerada]`.
- As suítes cobrem os elos de forma isolada e com mocks, mas o pipeline completo em conjunto depende de verificação de integração futura.

---

## 5. Riscos Encontrados

1. **Risco de Abuso de Upload Avulso (Nível: Médio):**
   - Ausência de CAPTCHA no `POST /api/upload` e limite de 30 req/min por IP permitem que scripts automatizados façam upload contínuo de arquivos de 10 MB, consumindo rapidamente a cota de 1 GB do Supabase Free Tier.
2. **Risco de Associação de Imagens de Terceiros (Nível: Médio):**
   - Como `POST /api/demandas` aceita qualquer `storagePath` sem verificar autoria ou prévia utilização, um cidadão pode cadastrar uma demanda reaproveitando o caminho de foto de outro cidadão se descobrir o UUID.
3. **Risco de Fallback Silencioso em Produção (Nível: Alto em caso de falha de configuração):**
   - Se o backend for deployado em ambiente serverless com as variáveis do Supabase não configuradas, ele tentará gravar localmente e perderá as fotos sem gerar erro imediato de inicialização.
4. **Vazamento Potencial por UUID nas Rotas Legadas (Nível: Baixo/Médio):**
   - O endpoint `GET /api/demandas/cidadao?uuid=<UUID>` entrega todas as demandas e fotos do cidadão sem CAPTCHA e sem rate limiter de CPF.

---

## 6. Recomendações Técnicas

Sem alterar o código nesta etapa, recomendam-se as seguintes intervenções futuras de menor impacto e máxima coerência arquitetural:

1. **Validação Rígida de Schema para `fotoUrl`:**
   - Em `backend/src/controllers/demandaController.ts`, validar se `fotoUrl`, quando fornecido, atende a uma das seguintes regras estritas:
     - Regex canônico: `^demandas\/\d{4}\/\d{2}\/foto-[0-9a-fA-F-]{36}\.(jpg|png|webp)$`
     - URL assinada do domínio Supabase configurado (`SUPABASE_URL`)
     - Caminho legado local: `^https?:\/\/[^\/]+\/uploads\/foto-[0-9a-fA-F-]{36}\.(jpg|png|webp)$`
   - Rejeitar com erro 400 qualquer caminho fora desses padrões.
2. **Proteção Contra Fallback Silencioso:**
   - Em `backend/src/services/storageService.ts` e `backend/src/config/supabase.ts`, verificar:
     ```typescript
     if ((process.env.NODE_ENV === 'production' || process.env.FIREBASE_ENV === 'cloud') && !isSupabaseStorageConfigured()) {
         throw new AppError('Armazenamento em nuvem não configurado para o ambiente de produção.', 500, 'E_CONFIGURACAO');
     }
     ```
3. **Desativação ou Blindagem das Rotas Legadas:**
   - Como os frontends não utilizam `GET /api/demandas/:protocolo` nem `GET /api/demandas/cidadao`, essas duas rotas podem ser desativadas com segurança ou restritas com `limitadorIp` e remoção da consulta exclusiva por `uuid`.
4. **Criação de Teste de Integração E2E:**
   - Implementar uma suíte `test/integration/uploadDemandaE2E.test.ts` utilizando mock do cliente Supabase e emulador do Firestore para validar todo o ciclo de vida da imagem.

---

## 7. Classificação Final

| Componente Auditado | Classificação | Parecer |
| :--- | :---: | :--- |
| **Vínculo Upload-Demanda** | **RESSALVA** | Funcional e desacoplado; requer validação de formato e token futuro contra abuso. |
| **Autorização Rotas Legadas** | **RESSALVA** | Rotas depreciadas contêm brechas de consulta por UUID, mas estão fora de uso pelos frontends. |
| **Comportamento do Fallback** | **RESSALVA** | Robusto contra falhas remotas (Fail Fast 502); necessita trava em produção para evitar disco local. |
| **Reconciliação dos Testes** | **APROVADO** | 65 testes únicos rigorosamente validados, 0 falhas, 100% determinísticos. |
| **Integridade do Repositório** | **APROVADO** | Nenhuma linha de código foi modificada; total isolamento read-only preservado. |

### PARECER TÉCNICO CONCLUSIVO: **APTA COM RESSALVAS**

A aplicação está tecnicamente apta para prosseguir com a **homologação local acadêmica**. As ressalvas documentadas devem ser apreciadas pela equipe antes de um deploy público em produção.
