# FALA CIDADÃO — AUDITORIA TÉCNICA PÓS-IMPLEMENTAÇÃO DO SUPABASE STORAGE

**Data:** 23 de Novembro de 2026  
**Status do Projeto:** Auditoria Pós-Implementação (Estritamente Read-Only)  
**Ambiente:** Node.js v24.11.0 / Express / TypeScript / Firebase Firestore / Supabase Storage  
**Branch:** `feature/configuracao-ambientes-firebase`  
**Parecer Geral:** **APTA COM RESSALVAS**

---

## 1. Escopo e Arquivos Inspecionados

A auditoria teve como escopo exclusivo a inspeção estática de código, rastreamento de fluxo de dados, verificação de segurança de contratos e execução de baterias de testes automatizados não destrutivos no backend e frontends.

### Arquivos Principais Inspecionados:
- **Configuração e Utilitários:**
  - `backend/src/config/supabase.ts`
  - `backend/src/utils/validacaoImagem.ts`
  - `backend/src/utils/AppError.ts`
- **Serviços de Armazenamento e Regra de Negócio:**
  - `backend/src/services/storageService.ts`
  - `backend/src/services/demandaService.ts`
  - `backend/src/services/adminDemandaService.ts`
- **Controladores e Roteadores:**
  - `backend/src/controllers/uploadController.ts`
  - `backend/src/routes/uploadRoutes.ts`
  - `backend/src/controllers/demandaController.ts`
  - `backend/src/routes/demandaRoutes.ts`
  - `backend/src/controllers/cidadaoDemandaController.ts`
  - `backend/src/routes/cidadaoDemandaRoutes.ts`
  - `backend/src/controllers/adminDemandaController.ts`
  - `backend/src/routes/adminRoutes.ts`
  - `backend/src/app.ts`
- **Repositórios:**
  - `backend/src/repositories/demandaRepository.ts`
  - `backend/src/repositories/adminDemandaRepository.ts`
- **Frontends:**
  - `frontend/cidadao/src/services/uploadService.ts`
  - `frontend/cidadao/src/pages/RegistrarDemanda.tsx`
  - `frontend/cidadao/src/pages/HomeDemandas.tsx`
  - `frontend/prefeitura/src/pages/Demandas_gestor.tsx`
- **Configuração de Ambiente:**
  - `backend/.env.example`
  - `.env.example` (raiz)
- **Suítes de Testes:**
  - `backend/test/utils/validacaoImagem.test.ts`
  - `backend/test/services/storageService.test.ts`
  - `backend/test/controllers/uploadController.test.ts`
  - `backend/test/controllers/demandaLocalizacao.test.ts`
  - `backend/test/controllers/cidadaoDemandaController.test.ts`
  - `backend/test/utils/AppError.test.ts`
  - `backend/test/utils/cpfSecurity.test.ts`
  - `backend/test/services/protocoloService.test.ts`
  - `backend/test/services/sugestaoSetorService.test.ts`

---

## 2. Arquitetura Encontrada no Código Real

A arquitetura implementada baseia-se em um modelo híbrido com controle total no backend:
1. **Supabase Admin Client Singleton (`backend/src/config/supabase.ts`):**
   - Instanciado sob demanda com a chave administrativa `SUPABASE_SERVICE_ROLE_KEY`.
   - As sessões e tokens automáticos de usuário são desabilitados (`persistSession: false, autoRefreshToken: false`).
   - Fornece hook para injeção de mock (`setCustomSupabaseClient`) para isolamento dos testes unitários sem chamadas externas.
2. **Camada de Validação Profunda de Arquivos (`backend/src/utils/validacaoImagem.ts`):**
   - Valida tamanho (máximo de 10 MB).
   - Inspeciona os Magic Numbers binários nos primeiros bytes do arquivo.
   - Gera nomes e extensões canônicos a partir do conteúdo binário detectado, ignorando o nome de arquivo fornecido pelo cliente.
3. **Serviço Centralizado de Armazenamento (`backend/src/services/storageService.ts`):**
   - Grava fotografias no bucket sob caminho particionado por data: `demandas/AAAA/MM/foto-<UUID>.<ext>`.
   - Gera Signed URLs com TTL padrão de 3600 segundos (1 hora).
   - Resolve URLs sob demanda para visualização autorizada.
   - Mantém `salvarArquivoLocal` como modo de contingência/desenvolvimento local.

---

## 3. Fluxo de Upload

### 3.1 Rastreamento Passo a Passo
```
[Navegador Cidadão]
       |  POST /api/upload (multipart/form-data, campo "foto")
       v
[uploadRoutes.ts -> uploadController.ts]
       |  1. Limitação de taxa por IP (limitadorIp)
       |  2. Parse do FormData Web API
       |  3. Checagem preliminar de MIME e tamanho (10 MB)
       v
[storageService.ts (salvarFoto)]
       |  4. validarArquivoImagem():
       |     • Header JPEG (FF D8 FF) -> .jpg
       |     • Header PNG (89 50 4E 47 0D 0A 1A 0A) -> .png
       |     • Header WEBP (RIFF....WEBP) -> .webp
       |     • Rejeição de executáveis, scripts e binários camuflados
       |  5. Decisão de Provedor:
       |     • Se configurado -> Supabase Storage (bucket "demandas-fotos")
       |     • Se não configurado -> Fallback disco local (uploads/foto-UUID.ext)
       |  6. Supabase Storage API:
       |     • upload(storagePath, buffer, { upsert: false, contentType, cacheControl: '3600' })
       |  7. Geração de Signed URL inicial para preview imediato no formulário
       v
[Resposta HTTP 201]
       {
         sucesso: true,
         mensagem: 'Upload realizado com sucesso!',
         url: "https://...supabase.co/storage/v1/object/sign/demandas-fotos/demandas/2026/11/foto-UUID.jpg?token=...",
         storagePath: "demandas/2026/11/foto-UUID.jpg",
         detalhes: { nomeOriginal, tipo, tamanho, provedor }
       }
```

### 3.2 Avaliação dos Critérios de Upload
- **Bucket Privado Efetivo:** **APROVADO.** O upload é feito sem flag pública e o endpoint de geração de link exige assinatura temporária via `createSignedUrl`.
- **Chave Administrativa Protegida:** **APROVADO.** `SUPABASE_SERVICE_ROLE_KEY` é consumida unicamente no backend (`supabase.ts`). Não há referências em nenhum arquivo dos frontends (`frontend/cidadao` ou `frontend/prefeitura`).
- **Prevenção de Path Traversal:** **APROVADO.** O nome do arquivo no storage é composto exclusivamente por `crypto.randomUUID()` concatenado com a extensão derivada dos Magic Numbers binários. Nomes ou caminhos fornecidos pelo cliente são completamente descartados na geração do caminho de persistência.
- **Tratamento de Erros da API Remota:** **APROVADO.** Falhas retornadas pela API do Supabase são capturadas, registradas no logger e lançadas como `AppError` com status 502 (`E_STORAGE`).
- **Comportamento do Fallback Local:** **RESSALVA.** Quando as variáveis de ambiente do Supabase estão ausentes, o sistema realiza fallback automático para `uploads/` local. Não há bloqueio condicional que impeça esse fallback silencioso em ambiente de produção (`NODE_ENV === 'production'` ou `FIREBASE_ENV === 'cloud'`).

---

## 4. Auditoria de Autorização

Todos os endpoints que retornam demandas foram auditados para verificar se a entrega da fotografia exige autorização prévia e onde a URL assinada é gerada.

### Tabela de Rastreamento de Endpoints

| Método e Rota | Middleware de Autenticação | Critério de Autorização | Local de Resolução da URL Assinada | Status de Segurança |
| :--- | :--- | :--- | :--- | :---: |
| `POST /api/upload` | `limitadorIp` | Público (Cidadão enviando anexo) | Retorna Signed URL temporária (1h) para uso exclusivo no preview imediato | **APROVADO** |
| `POST /api/demandas` | `limitadorIp`, `idempotencyGuard` | Cidadão criando demanda própria; valida CPF e campos obrigatórios | `formatarDemandaParaCidadao` -> `resolverUrlFotoParaLeitura` | **APROVADO** |
| `POST /api/cidadao/demandas/consulta` | `limitadorIp`, `limitadorCpf` | Cidadão informando CPF válido | **Não expõe fotoUrl** (Retorna apenas resumo cadastral da demanda) | **APROVADO** |
| `POST /api/cidadao/demandas/detalhe` | `limitadorIp`, `limitadorCpf`, `captchaGuard` | Validação estrita de posse: exige `protocolo` e `cpf` com hash correspondente | `cidadaoDemandaController.ts` -> `resolverUrlFotoParaLeitura(demanda.fotoUrl)` | **APROVADO** |
| `GET /api/demandas/:protocolo` *(legada)* | `deprecationMiddleware` | Exige `cpf` ou `uuid` via query string matching protocolo | `demandaController.ts` -> `formatarDemandaParaCidadao` -> `resolverUrlFotoParaLeitura` | **APROVADO COM RESSALVA** |
| `GET /api/demandas/cidadao` *(legada)* | `deprecationMiddleware` | Exige `cpf` ou `uuid` via query string | `demandaController.ts` -> `formatarDemandaParaCidadao` -> `resolverUrlFotoParaLeitura` | **APROVADO COM RESSALVA** |
| `GET /api/admin/demandas` | `authMiddleware` (Firebase Token) | Usuário prefeitura autenticado. Gestor vê tudo; Secretaria vê apenas seu setor | `adminDemandaService.ts` -> `resolverUrlFotoParaLeitura` aplicado a cada item | **APROVADO** |
| `GET /api/admin/demandas/:id` | `authMiddleware` (Firebase Token) | Usuário prefeitura autenticado; valida `podeAcessarSetor(user, setor)` | `adminDemandaService.ts` -> `resolverUrlFotoParaLeitura` na demanda retornada | **APROVADO** |
| `GET /api/admin/demandas/:id/historico` | `authMiddleware` (Firebase Token) | Usuário prefeitura autenticado e setor autorizado | Não expõe `fotoUrl` (Retorna apenas histórico) | **APROVADO** |
| `PATCH /api/admin/demandas/:id` | `authMiddleware` (Firebase Token) | Permissão de alteração conforme tipo do usuário | Não retorna `fotoUrl` (Retorna mensagem de sucesso) | **APROVADO** |

### Análise de Caminhos Alternativos e Limitações:
1. **Posse em vez de Sessão de Cidadão:** O Fala Cidadão adota o modelo de protocolo + CPF para cidadãos (sem exigência de login prévio com senha). O endpoint canônico `POST /api/cidadao/demandas/detalhe` protege essa consulta com `captchaGuard` e limitadores por CPF e IP, impedindo ataques de enumeração.
2. **Rotas Legadas Depreciadas:** As rotas `GET /api/demandas/:protocolo` e `GET /api/demandas/cidadao` exigem CPF ou UUID via query param, mas não contam com Captcha. Mantêm-se marcadas com header de depreciação.
3. **Controle por Setor Administrativo:** Secretarias de um setor não conseguem obter a URL assinada de demandas de outro setor via `GET /api/admin/demandas/:id` (retorna erro HTTP 403 Forbidden).

---

## 5. Auditoria de Persistência no Firestore

### 5.1 O que é persistido no Firestore
Foi auditado o método `registrarDemanda` em `backend/src/services/demandaService.ts`:
```typescript
fotoUrl: extrairReferenciaEstavel(fotoUrl)
```

A função `extrairReferenciaEstavel` executa as seguintes regras:
1. Se a string começa com `supabase://demandas/...`, remove o protocolo e retorna `demandas/AAAA/MM/...`.
2. Se a string já é o caminho canônico `demandas/AAAA/MM/...`, retorna-o inalterado.
3. Se a string é uma Signed URL do Supabase (`https://.../storage/v1/object/sign/.../demandas/AAAA/MM/foto.ext?token=...`), extrai exclusivamente o caminho canônico `demandas/AAAA/MM/foto.ext` e **descarta todos os tokens e parâmetros temporários**.
4. Se a string for uma URL legada (`/uploads/...` ou `http://localhost:3000/uploads/...`), preserva a URL original sem alterações.

### 5.2 Validação de Não-Persistência de URLs Assinadas
- **Comprovado em Teste e Código:** **APROVADO.** Uma URL assinada entregue ao frontend para preview jamais é gravada com seus parâmetros temporários no Firestore. O banco armazena exclusivamente a referência estável `demandas/AAAA/MM/foto-UUID.ext`.

### 5.3 Imagens Órfãs
- **Comportamento Identificado:** Se o cidadão concluir o upload da foto via `POST /api/upload`, mas desistir de registrar a demanda ou fechar a aba do navegador antes de enviar o formulário, o arquivo permanecerá no bucket sem documento associado no Firestore.
- **Classificação:** **RESSALVA.** Não há corrupção de dados ou inconsistência referencial no Firestore, porém o bucket pode acumular arquivos órfãos ao longo do tempo. Recomenda-se prever uma rotina periódica de conciliação e limpeza de anexos sem demanda.

---

## 6. Compatibilidade com Imagens Antigas

1. **Serviço de Arquivos Estáticos Express:**
   - A linha `app.use('/uploads', express.static(path.resolve(process.cwd(), 'uploads')))` em `backend/src/app.ts` continua ativa.
   - Os arquivos físicos existentes no diretório `backend/uploads/` não foram movidos nem deletados.
2. **Resolução de Leitura:**
   - Em `resolverUrlFotoParaLeitura`:
     ```typescript
     if (ref.includes('/uploads/') || (!ref.includes('demandas/') && /^https?:\/\//.test(ref))) {
         return ref;
     }
     ```
   - Identifica que a referência aponta para o diretório local e a devolve imediatamente, sem disparar requisições inúteis de assinatura ao Supabase.
3. **Exclusão Segura:**
   - Em `excluirFotoStorage`, referências contendo `/uploads/` são ignoradas com retorno seguro `true`, impedindo falhas na tentativa de manipular arquivos locais no Supabase.
- **Classificação Geral:** **APROVADO.**

---

## 7. Compatibilidade dos Frontends

### 7.1 Frontend Cidadão (`frontend/cidadao`)
- **Upload (`RegistrarDemanda.tsx` / `uploadService.ts`):** O frontend consome a resposta do `POST /api/upload` e armazena o campo `url` retornado para preview imediato. Ao submeter a demanda, envia essa URL no corpo da requisição, a qual é limpa para o caminho canônico pelo backend.
- **Visualização (`HomeDemandas.tsx`):**
  ```tsx
  {selectedDemanda.fotoUrl && (
    <img src={selectedDemanda.fotoUrl} alt="Anexo da demanda" className="w-full h-44 object-cover" />
  )}
  ```
  Como o backend entrega a Signed URL fresca com protocolo `https://`, a imagem é renderizada nativamente pela tag `<img>`.
- **Classificação:** **APROVADO.**

### 7.2 Frontend Prefeitura (`frontend/prefeitura`)
- **Visualização (`Demandas_gestor.tsx`):**
  Possui a guarda de sanitização:
  ```typescript
  const fotoSegura = (url: string | null) => (url && /^https?:\/\//.test(url) ? url : null);
  ```
  - Para novas demandas no Supabase: a URL assinada retornada pelo backend começa com `https://`, sendo aprovada por `fotoSegura` e renderizada na interface do gestor.
  - Para demandas legadas absolutas (`http://localhost:3000/uploads/...`): aprovada por `fotoSegura` e renderizada.
  - Para demandas legadas relativas (`/uploads/...`): `fotoSegura` descartaria caso existissem. Como o backend sempre gerava URLs com `baseUrl` absoluta, não há quebra.
- **Classificação:** **APROVADO.**

---

## 8. Resultados dos Testes e Comandos Executados

### 8.1 Investigação da Divergência (36 vs 60 Testes)
No turno anterior, o relatório sumário apresentou um total de 60 testes executados, enquanto a tabela detalhada discriminava apenas 36 testes.

**Esclarecimento Técnico e Aritmético Exato:**
O comando executado no test runner agrupou 8 arquivos de testes na mesma execução:
1. `backend/test/services/storageService.test.ts`: **16 testes** (Upload, Fallback, Canonical Path, Signed URLs, Leitura, Exclusão)
2. `backend/test/utils/validacaoImagem.test.ts`: **12 testes** (Magic Numbers JPEG, PNG, WEBP, Tamanho, Extensões mascaradas)
3. `backend/test/controllers/uploadController.test.ts`: **1 teste** (Rejeição de requisições não multipart)
4. `backend/test/controllers/demandaLocalizacao.test.ts`: **7 testes** (Validação de coordenadas, precisão e sanitização de contratos)
   *Subtotal dos testes diretamente relacionados a Upload, Storage e Demandas:* **36 testes.**

Além desses, a mesma linha de comando incluiu 4 suítes complementares de utilitários e serviços do backend:
5. `backend/test/services/sugestaoSetorService.test.ts`: **12 testes** (Heurística de triagem de setores)
6. `backend/test/utils/cpfSecurity.test.ts`: **6 testes** (Cifra AES, hash de CPF, normalização)
7. `backend/test/services/protocoloService.test.ts`: **3 testes** (Geração de protocolo sequencial anual)
8. `backend/test/utils/AppError.test.ts`: **3 testes** (Tratamento de erros operacionais)
   *Subtotal dos testes complementares:* **24 testes.**

**Total Geral:** **36 + 24 = 60 testes.**  
A divergência decorreu da omissão textual da listagem dos 24 testes complementares na tabela de resumo do relatório anterior, embora todos tenham sido efetivamente executados e aprovados pelo runner do Node.js.

### 8.2 Execução Real e Comprovada dos Testes (Read-Only)

#### Teste 1: Validação de Imagem por Magic Numbers
- **Comando:** `Set-Location backend; npx tsx --test test/utils/validacaoImagem.test.ts`
- **Resultado:**
  - `detectarTipoImagemReal`: 5 aprovados, 0 falhas.
  - `validarArquivoImagem`: 7 aprovados, 0 falhas.
  - **Total:** 12 aprovados, 0 falhas (Duração: 414 ms).

#### Teste 2: StorageService (Supabase e Fallback Local)
- **Comando:** `Set-Location backend; npx tsx --test test/services/storageService.test.ts`
- **Resultado:**
  - `extrairReferenciaEstavel`: 6 aprovados, 0 falhas.
  - `gerarUrlAssinada`: 2 aprovados, 0 falhas.
  - `resolverUrlFotoParaLeitura`: 4 aprovados, 0 falhas.
  - `salvarFoto`: 2 aprovados, 0 falhas.
  - `excluirFotoStorage`: 2 aprovados, 0 falhas.
  - **Total:** 16 aprovados, 0 falhas (Duração: 682 ms).

#### Teste 3: Upload Controller
- **Comando:** `Set-Location backend; npx tsx --test test/controllers/uploadController.test.ts`
- **Resultado:** 1 aprovado, 0 falhas (Duração: 503 ms).

#### Teste 4: Controladores e Sanitização de Demandas
- **Comando:** `Set-Location backend; npx tsx --test test/controllers/demandaLocalizacao.test.ts`
- **Resultado:** 7 aprovados, 0 falhas (Duração: 3.315 ms).

#### Teste 5: Consulta Resumida e Detalhada do Cidadão (Nível 1 e 2)
- **Comando:** `Set-Location backend; npx tsx --test test/controllers/cidadaoDemandaController.test.ts`
- **Resultado:** 5 aprovados, 0 falhas (Duração: 1.967 ms).

#### Teste 6: Checagem Estática de Tipos TypeScript
- **Comando:** `Set-Location backend; npx tsc --noEmit`
- **Resultado:** Código de saída 0 (Zero erros de compilação em todo o backend).

---

## 9. Riscos e Falhas Identificados

| Item | Classificação | Descrição do Risco | Impacto | Mitigação Recomendada |
| :--- | :---: | :--- | :--- | :--- |
| **Fallback Silencioso em Produção** | **RESSALVA** | Em `salvarFoto`, a ausência de `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` aciona automaticamente o fallback em disco sem verificar o ambiente. | Em ambiente serverless ou contêiner efêmero, os uploads serão gravados em disco volátil e perdidos no reinício. | Adicionar verificação estrita: se `NODE_ENV === 'production'` ou `FIREBASE_ENV === 'cloud'`, lançar `AppError` 500 caso as variáveis do Supabase não estejam preenchidas. |
| **Limite de Payload Vercel (4.5 MB)** | **RESSALVA** | O backend aceita até 10 MB, mas a Vercel bloqueia payloads acima de 4.5 MB no gateway serverless. | Arquivos entre 4.5 MB e 10 MB falharão com erro 413 se hospedados na Vercel Functions. | Em etapa futura, ajustar o limite para 4 MB ou adotar direct-to-storage upload via URLs assinadas de upload no frontend. |
| **Imagens Órfãs no Bucket** | **RESSALVA** | Uploads bem-sucedidos em que a criação da demanda não é concluída pelo usuário deixam o arquivo gravado no bucket. | Consumo de quota de armazenamento no plano gratuito do Supabase ao longo do tempo. | Criar script de conciliação periódica para expurgar objetos no bucket sem referência ativa no Firestore após 24 horas. |
| **Rotas Legadas sem Captcha** | **RESSALVA** | `GET /api/demandas/:protocolo` entrega Signed URL apenas com CPF e protocolo, sem barreira anti-bot. | Risco teórico de força bruta se os limitadores de taxa forem insuficientes. | Desativar rotas legadas após a migração definitiva dos frontends para os endpoints Nível 1/2. |

---

## 10. Pendências para Configuração no Painel Supabase

Nenhuma operação remota foi realizada. Para ativar a persistência na nuvem, o usuário deverá realizar as seguintes etapas no painel do Supabase (exclusivamente no plano gratuito):

1. **Criação do Projeto:** Criar um projeto gratuito em [supabase.com](https://supabase.com).
2. **Criação do Bucket Privado:**
   - Acessar o menu **Storage** > **New bucket**.
   - Nome: `demandas-fotos`.
   - **Public bucket:** **DESMARCADO** (Obrigatório manter privado).
3. **Coleta de Credenciais:**
   - Acessar **Project Settings** > **API**.
   - Copiar o **Project URL** para `SUPABASE_URL`.
   - Copiar a chave **`service_role` (secret)** para `SUPABASE_SERVICE_ROLE_KEY`.
4. **Alimentação do `.env`:** Preencher as variáveis no backend para desativar o fallback local e direcionar os uploads ao bucket privado.

---

## 11. Compatibilidade com Futura Hospedagem (Vercel Serverless)

A presente auditoria identificou os seguintes fatores de atenção para um futuro deploy serverless na Vercel:
1. **Desacoplamento de Imagens:** Novas imagens enviadas ao Supabase Storage eliminam a dependência do filesystem local para arquivos de mídia.
2. **Imagens Antigas:** As imagens locais em `backend/uploads/` não estarão presentes no filesystem da Vercel. Caso devam ser preservadas na nuvem, necessitarão de um script de upload pontual para o bucket do Supabase antes do deploy.
3. **Workers em Segundo Plano:** O `classificadorWorker.ts` depende de loop contínuo em memória. Em funções serverless da Vercel, processos em segundo plano são congelados após a resposta HTTP. O modelo de classificação inteligente necessitará de execução síncrona ou fila externa caso o backend venha a rodar em Vercel Functions.
4. **Tamanho do Bundle de Modelos:** Os arquivos ONNX do classificador semântico local ocupam dezenas de megabytes e podem aproximar a função do limite de tamanho de pacote serverless da Vercel (limite compactado de 50 MB / descompactado de 250 MB).

---

## 12. Conclusão Técnica e Parecer

### Quadro Resumo de Auditoria

| Dimensão Auditada | Classificação | Justificativa |
| :--- | :---: | :--- |
| **Privacidade do Bucket e Acesso** | **APROVADO** | Bucket estritamente privado; URLs assinadas temporárias; segredos isolados no backend. |
| **Validação de Conteúdo Binário** | **APROVADO** | Magic Numbers para JPEG, PNG e WEBP; descarte do nome original; barreira de 10 MB. |
| **Persistência Estável no Firestore** | **APROVADO** | Firestore armazena unicamente o caminho canônico `demandas/AAAA/MM/foto-UUID.ext`. |
| **Controle de Autorização na Leitura** | **APROVADO** | Apenas usuários autorizados (por CPF/Protocolo ou Perfil/Setor Administrativo) recebem a URL assinada. |
| **Compatibilidade com Frontends** | **APROVADO** | Ambos os frontends consomem as URLs assinadas de forma transparente sem alteração de código. |
| **Compatibilidade com Dados Legados** | **APROVADO** | Arquivos locais e URLs antigas `/uploads` permanecem íntegros e funcionais. |
| **Testes e Tipagem TypeScript** | **APROVADO** | 100% de aprovação nas baterias executadas; compilação limpa sem erros. |
| **Resiliência e Fallback Operacional** | **RESSALVA** | Fallback para disco local ocorre mesmo se variáveis de nuvem forem esquecidas em produção. |
| **Aderência Serverless (Vercel)** | **RESSALVA** | Discrepância entre o teto de 10 MB aceito pelo backend e o teto de 4.5 MB de requisição da Vercel. |

---

### PARECER FINAL: **APTA COM RESSALVAS**

A implementação da migração para o **Supabase Storage** está tecnicamente sólida, segura e perfeitamente **APTA PARA HOMOLOGAÇÃO LOCAL**, preservando todos os contratos existentes, protegendo dados pessoais sensíveis contidos em fotografias e mantendo retrocompatibilidade total com as demandas legadas.

As ressalvas apontadas não impedem a homologação local nem a apresentação acadêmica e referem-se estritamente à governança de produção (bloqueio de fallback silencioso) e ao futuro planejamento de deploy serverless na Vercel (teto de payload e persistência de workers).
