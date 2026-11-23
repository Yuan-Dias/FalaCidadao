# AUDITORIA E PLANO DE MIGRAÇÃO: UPLOADS LOCAIS PARA SUPABASE STORAGE

**Projeto:** Fala Cidadão  
**Data:** 23 de novembro de 2026  
**Responsável:** Engenheiro de Software Sênior & Especialista em Arquitetura Node.js / Supabase  
**Objetivo:** Diagnosticar o fluxo atual de armazenamento de fotografias em disco local (`backend/uploads`) e planejar a migração arquitetural para **Supabase Storage**, viabilizando a futura execução em ambiente *serverless* (Vercel) sem perda de compatibilidade.  
**Status da Execução:** Auditoria pura e planejamento (nenhum arquivo de código ou configuração foi modificado).

---

## 1. DIAGNÓSTICO DA IMPLEMENTAÇÃO ATUAL

Atualmente, o sistema Fala Cidadão implementa o armazenamento de imagens de ocorrências diretamente no sistema de arquivos da máquina servidora:

1. **Ponto de Entrada e Roteamento:**
   - O endpoint `POST /api/upload` é exposto pelo arquivo `backend/src/routes/uploadRoutes.ts` e protegido pelo middleware `limitadorIp` (rate limit de 30 req/min por IP).
2. **Processamento da Requisição:**
   - O controlador `backend/src/controllers/uploadController.ts` recebe a requisição com cabeçalho `multipart/form-data`.
   - Utiliza a API padrão de Web Streams do Node.js (`Readable.toWeb(req)`) e `webReq.formData()` para extrair o arquivo contido no campo `foto` (ou `arquivo`).
3. **Validações Aplicadas:**
   - **Tamanho Máximo:** 10 MB (`TAMANHO_MAXIMO_BYTES = 10 * 1024 * 1024`).
   - **Tipos MIME Permitidos:** `image/jpeg`, `image/png`, `image/webp`.
   - **Validação de Conteúdo Real (Magic Number):** **Não implementada.** A verificação baseia-se unicamente no cabeçalho `file.type` informado pelo cliente HTTP e na extensão do nome original.
4. **Persistência em Disco:**
   - O serviço `backend/src/services/storageService.ts` calcula o caminho relativo `backend/uploads/` via `path.resolve(process.cwd(), 'uploads')`.
   - Garante a criação da pasta com `fs.mkdir(UPLOADS_DIR, { recursive: true })`.
   - Gera um nome ofuscado aleatório com UUIDv4: `foto-${crypto.randomUUID()}${extensao}`.
   - Grava o arquivo físico com `fs.writeFile(caminhoDestino, buffer)`.
5. **Geração da URL:**
   - Constrói uma URL absoluta com base na variável `API_BASE_URL` ou fallback para `localhost`:
     ```typescript
     const baseUrl = process.env.API_BASE_URL || `http://localhost:${process.env.PORT || 3000}`;
     const url = `${baseUrl}/uploads/${nomeUnico}`;
     ```
6. **Disponibilização Estática:**
   - Em `backend/src/app.ts`, a rota `/uploads` é montada via middleware estático do Express:
     ```typescript
     app.use('/uploads', express.static(path.resolve(process.cwd(), 'uploads')));
     ```
7. **Exclusão de Arquivos:**
   - **Não existe rotina de exclusão.** Arquivos enviados permanecem permanentemente em disco, mesmo que o cidadão desista do cadastro da demanda.

---

## 2. ARQUIVOS ENVOLVIDOS NO FLUXO DE IMAGENS

### No Backend:
- `backend/src/routes/uploadRoutes.ts`: Definição da rota `POST /api/upload` e documentação OpenAPI/Swagger.
- `backend/src/controllers/uploadController.ts`: Recepção do `multipart/form-data`, validações preliminares e montagem do DTO de resposta.
- `backend/src/services/storageService.ts`: Lógica de persistência em disco local e construção da URL.
- `backend/src/app.ts`: Registro da rota `/api/upload` e do middleware estático `/uploads`.
- `backend/src/controllers/demandaController.ts`: Recepção do campo `fotoUrl` no payload de criação da ocorrência (`POST /api/demandas`).
- `backend/src/services/demandaService.ts`: Persistência do campo `fotoUrl` no documento da demanda.
- `backend/src/models/demandaModel.ts` e `backend/src/models/adminDemandaModel.ts`: Definição de tipos (`fotoUrl: string | null`).
- `backend/src/repositories/adminDemandaRepository.ts`: Mapeamento do campo `fotoUrl` retornado nas consultas administrativas.
- `backend/test/controllers/uploadController.test.ts`: Testes automatizados do endpoint de upload.

### Nos Frontends:
- `frontend/cidadao/src/services/uploadService.ts`: Cliente HTTP Axios para envio do anexo.
- `frontend/cidadao/src/pages/RegistrarDemanda.tsx`: Interface de seleção, pré-validação no browser e upload do anexo antes do envio da demanda.
- `frontend/cidadao/src/services/demandaService.ts`: DTOs que trafegam o campo `fotoUrl`.
- `frontend/cidadao/src/pages/HomeDemandas.tsx`: Exibição da imagem para o cidadão via `<img src={selectedDemanda.fotoUrl} />`.
- `frontend/prefeitura/src/pages/Demandas_gestor.tsx`: Exibição da imagem para o gestor via `<img src={fotoSegura(demanda.fotoUrl)} />`.
- `frontend/cidadao/test/uploadService.test.ts`: Testes unitários do serviço de upload do cidadão.

---

## 3. FLUXO COMPLETO ATUAL DE UPLOAD E VISUALIZAÇÃO

```
┌─────────────────────────────────────────────────────────────────────────────┐
│ ETAPA 1: SELEÇÃO E UPLOAD DO ANEXO (ISOLADO)                                │
│                                                                             │
│ [Cidadão seleciona foto]                                                    │
│         │                                                                   │
│         ▼                                                                   │
│ [RegistrarDemanda.tsx] ──> uploadService.validarArquivo(file)               │
│         │                                                                   │
│         ▼                                                                   │
│ [POST /api/upload] ──────> uploadController ──> storageService.salvarFoto   │
│ (multipart/form-data)                                 │                     │
│                                                       ▼                     │
│                                            Grava em backend/uploads/        │
│                                            Gera: http://.../uploads/foto-X  │
│                                                       │                     │
│ [Retorna URL] <───────────────────────────────────────┘                     │
└──────────────────────────────────────┬──────────────────────────────────────┘
                                       │
┌──────────────────────────────────────▼──────────────────────────────────────┐
│ ETAPA 2: CRIAÇÃO DA DEMANDA COM A URL DA FOTO                               │
│                                                                             │
│ [Cidadão preenche formulário]                                               │
│         │                                                                   │
│         ▼                                                                   │
│ [POST /api/demandas] ────> demandaController ──> demandaService             │
│ Payload: { ..., fotoUrl: "http://.../uploads/foto-X.jpg" }                  │
│                                                       │                     │
│                                                       ▼                     │
│                                            Grava no Firestore               │
│                                            Coleção: 'demandas'              │
└──────────────────────────────────────┬──────────────────────────────────────┘
                                       │
┌──────────────────────────────────────▼──────────────────────────────────────┐
│ ETAPA 3: VISUALIZAÇÃO DA DEMANDA                                            │
│                                                                             │
│ [Cidadão: HomeDemandas.tsx]    ──> Lê fotoUrl ──> <img src={fotoUrl} />     │
│ [Prefeitura: Demandas_gestor] ──> Lê fotoUrl ──> <img src={fotoUrl} />     │
│                                                                             │
│ Ambas as telas fazem GET direto para a URL da imagem.                       │
│ O Express serve o arquivo físico através de express.static('/uploads').     │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## 4. CONTRATOS QUE PRECISAM SER PRESERVADOS

Para que a migração não exija reescrita das telas ou quebra de contratos de API, as seguintes interfaces devem ser mantidas:

### 4.1 Contrato de Resposta do Endpoint `POST /api/upload`
```typescript
export interface UploadResponse {
  sucesso: boolean;
  mensagem: string;
  url: string; // DEVE continuar retornando a URL acessível da imagem
  detalhes?: {
    nomeOriginal: string;
    tipo: string;
    tamanho: number;
  };
}
```

### 4.2 Contrato do DTO da Demanda no Firestore e APIs
O campo no Firestore e nos contratos compartilhados deve permanecer:
```typescript
fotoUrl: string | null;
```

### 4.3 Validação de Exibição no Frontend da Prefeitura
No arquivo `frontend/prefeitura/src/pages/Demandas_gestor.tsx`:
```typescript
const fotoSegura = (url: string | null) => (url && /^https?:\/\//.test(url) ? url : null);
```
A URL gerada pelo Supabase Storage é compatível com esse contrato (`https://<project-ref>.supabase.co/storage/v1/object/...`).

---

## 5. ARQUITETURA PROPOSTA PARA SUPABASE STORAGE

Propõe-se que **o backend Express continue centralizando a intermediação do upload**, operando como um *proxy de armazenamento seguro*:

```
┌──────────────┐     multipart/form-data     ┌────────────────┐
│   Frontend   │ ──────────────────────────> │ Backend Express│
│   Cidadão    │                             │  (Node.js API) │
└──────────────┘                             └────────┬───────┘
                                                      │
                       1. Valida Tamanho              │
                       2. Valida Magic Number         │ Supabase SDK
                       3. Gera Path e UUID seguro     │ (service_role privada)
                       4. Upload via Buffer em RAM    │
                                                      ▼
                                             ┌────────────────┐
                                             │    Supabase    │
                                             │    Storage     │
                                             │    (Bucket)    │
                                             └────────┬───────┘
                                                      │
                                                      │ Retorna URL Pública
                                                      │ ou Path Canônico
                                                      ▼
┌──────────────┐      Exibição Direta HTTPS  ┌────────────────┐
│ Ambos os     │ <────────────────────────── │ CDN Supabase / │
│ Frontends    │                             │ Cloudflare     │
└──────────────┘                             └────────────────┘
```

### 5.1 Princípios Arquiteturais Obrigatórios:
1. **Segurança de Credenciais:** O frontend **jamais** terá acesso à `SUPABASE_SERVICE_ROLE_KEY`. Toda operação de escrita no storage será assinada no backend.
2. **Armazenamento 100% em Memória no Backend:** O backend recebe o stream `multipart/form-data`, monta um `Buffer` em memória RAM e transmite via SDK do Supabase. **Nenhum arquivo temporário é gravado em disco**, garantindo total compatibilidade com contêineres e funções serverless da Vercel.
3. **Nomenclatura e Privacidade:**
   - O nome do arquivo não conterá CPF, nome ou qualquer dado do cidadão.
   - Padrão do objeto: `demandas/{ano}/{mes}/foto-{uuid}.{extensao}`.
4. **Validação de Conteúdo Real (Magic Number):**
   - O backend inspecionará os primeiros bytes do buffer antes de enviar ao Supabase:
     - **JPEG:** `0xFF 0xD8 0xFF`
     - **PNG:** `0x89 0x50 0x4E 0x47`
     - **WEBP:** `0x52 0x49 0x46 0x46` (RIFF) ... `0x57 0x45 0x42 0x50` (WEBP)

---

## 6. BUCKET PÚBLICO OU PRIVADO: ANÁLISE E RECOMENDAÇÃO

### 6.1 Análise Comparativa

| Aspecto | Opção A: Bucket Público com Nomes Ofuscados (UUIDv4) | Opção B: Bucket Privado com URLs Assinadas (Signed URLs) |
| :--- | :--- | :--- |
| **Privacidade** | Acesso restrito a quem possui a URL direta com token UUID de 128 bits. *Listing* de diretórios é desabilitado no Supabase. | Acesso bloqueado para qualquer requisição que não possua assinatura criptográfica com prazo de validade (TTL). |
| **Performance e Cache** | **Máxima.** A imagem é entregue via CDN global (Cloudflare), com cache de borda e zero consumo de CPU do backend. | **Moderada.** Exige chamada ao backend ou geração de nova assinatura pelo SDK antes de cada renderização. |
| **Impacto no Código** | **Zero nos frontends.** A URL pública é salva em `fotoUrl` e consumida diretamente pelas tags `<img>` existentes. | **Alto.** Exigiria que os endpoints `GET /demandas/:id` gerassem URLs assinadas dinamicamente com TTL ou que o frontend solicitasse a URL em rota separada. |
| **Risco de Expiração** | Inexistente. A URL permanece válida enquanto a demanda existir. | Se o cidadão ou gestor mantiver a tela aberta por tempo superior ao TTL (ex: 60 min), as imagens quebram na tela. |
| **Natureza do Dado** | Demandas urbanas de zeladoria (asfalto, poste, lixo) são de interesse e domínio público na maioria dos municípios. | Justifica-se prioritariamente se houver fotos com documentos ou dados pessoais sensíveis. |

### 6.2 Recomendação Justificada
**Recomenda-se a Opção A: Bucket Público com Nomes de Arquivo Ofuscados via UUIDv4.**

*Justificativa:*  
1. No modelo do Fala Cidadão, as fotos documentam ocorrências em vias públicas (iluminação, buracos, saneamento).
2. A probabilidade de colisão ou adivinhação de um UUIDv4 de 128 bits é matematicamente desprezível ($1 \text{ em } 2^{128}$).
3. A listagem pública de arquivos no bucket é desabilitada por padrão no Supabase Storage.
4. Preserva integralmente o contrato com os dois frontends, permitindo que a imagem seja renderizada imediatamente sem retrabalho de rotas de assinatura dinâmica.

---

## 7. ESTRATÉGIA DE COMPATIBILIDADE COM REGISTROS ANTIGOS

Atualmente, existem fotos registradas localmente em `backend/uploads/` e referenciadas em demandas com o padrão `http://localhost:3000/uploads/foto-...`.

Para evitar que essas imagens quebrem após a migração, a estratégia em duas camadas é:

1. **Camada de Compatibilidade em Runtime:**
   - Manter temporariamente o middleware `app.use('/uploads', express.static(...))` no backend enquanto este rodar em servidor dedicado.
   - Caso o backend seja migrado para a Vercel, criar um script de migração prévia de dados.
2. **Script Administrativo de Migração de Dados (`scripts/migrar-fotos-para-supabase.ts`):**
   - O script varre a pasta local `backend/uploads/`.
   - Faz o upload de cada arquivo para o Supabase Storage.
   - Localiza no Firestore os documentos da coleção `demandas` cujo campo `fotoUrl` aponte para aquele nome de arquivo.
   - Atualiza o campo `fotoUrl` no Firestore com a nova URL do Supabase Storage.
   - Operação idempotente e segura (não remove arquivos locais durante a execução).

---

## 8. TRATAMENTO DE FALHAS E ARQUIVOS ÓRFÃOS

### 8.1 Cenários de Falha e Comportamento
1. **Upload no Supabase falha:**
   - O controlador captura o erro, não grava nada no Firestore e retorna HTTP 500 com mensagem amigável: *"Não foi possível processar o upload da imagem. Tente novamente."*
   - O formulário do cidadão permanece intacto; a demanda não é criada com URL quebrada.
2. **Upload no Supabase conclui com sucesso, mas o cidadão desiste ou fecha o navegador:**
   - O arquivo fica armazenado no Supabase sem nenhuma demanda vinculada no Firestore (arquivo órfão).
   - Como o limite gratuito do Supabase é de 1 GB, o acúmulo contínuo de órfãos pode esgotar a cota.

### 8.2 Mecanismo Preventivo contra Arquivos Órfãos:
- **Metadados no Objeto:** No momento do upload, incluir nos metadados do Supabase:
  ```json
  { "metadata": { "origem": "fala-cidadao", "status": "pendente_vinculo", "criadoEm": "2026-11-23T08:00:00Z" } }
  ```
- **Rotina de Limpeza Noturna (Opcional para Produção):** Um job simples (ou script manual) que busca arquivos criados há mais de 24 horas no bucket que não possuem protocolo correspondente no Firestore e os remove via `supabase.storage.from('demandas').remove([...])`.

---

## 9. VARIÁVEIS DE AMBIENTE NECESSÁRIAS

Para habilitar o Supabase Storage exclusivamente no backend, sem expor chaves públicas ou privadas, as seguintes variáveis devem ser adicionadas aos arquivos `.env` e provedores de hospedagem:

```bash
# ------------------------------------------------------------------------------
# SUPABASE STORAGE — CONFIGURAÇÃO DO BACKEND
# ------------------------------------------------------------------------------
# URL base da instância Supabase (obtida nas configurações do projeto no Supabase Console)
SUPABASE_URL="https://seu-projeto-id.supabase.co"

# Chave de Serviço com privilégios administrativos (Service Role)
# ATENÇÃO: NUNCA expor no frontend nem versionar em repositórios públicos!
SUPABASE_SERVICE_ROLE_KEY="sua-service-role-key-secreta"

# Nome do bucket de armazenamento de fotografias
SUPABASE_STORAGE_BUCKET="demandas-fotos"
```

*Nota de Segurança:* Nenhuma variável do Supabase precisa ser injetada nos frontends (`frontend/cidadao` ou `frontend/prefeitura`).

---

## 10. LISTA EXATA DOS ARQUIVOS QUE PRECISARIAM SER ALTERADOS

Caso a implementação seja autorizada, os seguintes arquivos serão criados ou ajustados:

| Arquivo | Ação | Descrição da Modificação |
| :--- | :---: | :--- |
| `backend/package.json` | **Modificar** | Adicionar dependência oficial `@supabase/supabase-js`. |
| `backend/src/config/supabase.ts` | **Criar** | Inicialização singleton do cliente administrativo do Supabase (`createClient`). |
| `backend/src/services/storageService.ts` | **Refatorar** | Substituir `fs.writeFile` pelo upload de buffer via `supabase.storage.from(...).upload()`, adicionando validação de magic numbers. |
| `backend/src/app.ts` | **Modificar** | Desativar opcionalmente o `express.static('/uploads')` ou mantê-lo apenas como fallback local. |
| `.env.example` e `backend/.env.example` | **Modificar** | Documentar as novas variáveis do Supabase sem valores sensíveis. |
| `scripts/lib/env-manager.js` | **Modificar** | Incluir validação da presença de `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` quando o modo de storage remoto estiver ativo. |
| `backend/test/controllers/uploadController.test.ts` | **Ajustar** | Adaptar os mocks de teste para simular o cliente do Supabase em vez do sistema de arquivos local. |

---

## 11. COMPATIBILIDADE COM HOSPEDAGEM SERVERLESS (VERCEL FUNCTIONS)

A migração para o Supabase Storage resolve o maior gargalo para hospedar o backend em serverless (eliminação do sistema de arquivos local). Contudo, a compatibilidade com a Vercel exige observar uma restrição crítica:

1. **Limite Rígido de Payload da Vercel (4,5 MB):**
   - Na Vercel Serverless Functions, o tamanho máximo do corpo de uma requisição HTTP é de **4,5 MB**.
   - Se o backend for implantado na Vercel, o limite atual do Fala Cidadão (10 MB) provocará erro `413 Payload Too Large` na infraestrutura da Vercel antes mesmo de atingir o código do Express.
   - **Ajuste Obrigatório para Vercel:** Reduzir o limite máximo de upload em `uploadController.ts` e `uploadService.ts` para **4 MB** (4.194.304 bytes), ou implementar compressão no frontend antes do envio.
2. **Tempo de Resposta em Serverless:**
   - O upload do buffer de 2 MB a 4 MB para a API do Supabase leva entre 200 ms e 600 ms, perfeitamente compatível com o timeout padrão de 10 a 15 segundos da Vercel.

---

## 12. PLANO DE TESTES E VALIDAÇÃO DA MIGRAÇÃO

1. **Testes Unitários:**
   - Validar rejeição de arquivos acima do novo teto configurado.
   - Validar rejeição de arquivos com extensões válidas (.jpg), mas cabeçalho corrompido ou executável (verificação de magic numbers).
   - Validar se a URL gerada pelo Supabase possui estrutura correta (`https://.../storage/v1/object/public/...`).
2. **Testes de Integração:**
   - Realizar upload real de uma imagem de teste via `POST /api/upload` no backend.
   - Confirmar a gravação física do objeto no painel do Supabase Storage.
   - Realizar requisição HTTP `GET` na URL pública retornada e conferir código `200 OK` e cabeçalhos `Content-Type: image/jpeg`.
3. **Testes Ponta a Ponta com os Frontends:**
   - Cadastrar demanda no Portal do Cidadão anexando foto e verificar se o protocolo é gerado.
   - Abrir a consulta pelo cidadão e verificar se a imagem renderiza perfeitamente.
   - Fazer login no Painel da Prefeitura, abrir a demanda e constatar que a imagem carrega sem acionar a flag `fotoQuebrada`.

---

## 13. RISCOS E PENDÊNCIAS

1. **Pausa Automática do Supabase no Plano Gratuito:**
   - No plano gratuito (*Free Tier*), projetos inativos por mais de 7 dias entram em estado de pausa (*paused*).
   - *Mitigação:* Fazer um teste de verificação pelo menos 24 horas antes da banca ou apresentação para assegurar que a instância esteja ativa.
2. **Cota de Egress (Banda de Download) do Plano Gratuito:**
   - O plano gratuito disponibiliza 2 GB de transferência por mês. Para uma apresentação acadêmica e testes de validação, isso é mais do que suficiente para centenas de visualizações de fotos.
3. **Independência do Classificador de IA:**
   - O classificador inteligente analisa exclusivamente o texto da manifestação (`descricao`). A migração de storage afeta apenas o anexo visual e **não possui qualquer impacto no classificador semântico ONNX**.

---

## CLASSIFICAÇÃO FINAL DA PROPOSTA

### **APTO PARA IMPLEMENTAÇÃO**

**Parecer Técnico:**  
A migração de armazenamento de fotos do sistema de arquivos local para o **Supabase Storage** é plenamente viável, arquiteturalmente elegante e altamente recomendada. Ela remove a dependência do disco local `uploads/`, mantém os contratos de API com ambos os frontends 100% intactos, preserva o banco de dados Firebase Firestore e o classificador inteligente ONNX sem alterações, e prepara o sistema para uma futura hospedagem integralmente serverless na Vercel.

---

## 14. ADENDO DE IMPLEMENTAÇÃO, CORREÇÕES CONTROLADAS E SEGURANÇA

Em conformidade com a auditoria independente pós-implementação, a arquitetura do Supabase Storage e do mecanismo de reserva foi refinada com as seguintes correções controladas:

### 14.1 Separação Rígida entre Token de Reserva e URL de Visualização
1. **Credencial em Campo Dedicado:** O endpoint `POST /api/upload` retorna a URL de pré-visualização limpa (`url` e `previewUrl`), sem nenhum parâmetro de token acoplado à query string (`?upl_tok=` foi completamente eliminado).
2. **Transporte no Frontend:** O `uploadService.ts` e a página `RegistrarDemanda.tsx` no Portal do Cidadão mantêm o `uploadToken` em estado próprio isolado e o transmitem exclusivamente no campo `uploadToken` do corpo JSON de `POST /api/demandas`.
3. **Rejeição de Spoofing:** O backend exige obrigatoriamente um `uploadToken` válido com formato canônico (`upl_tok_` seguido de 64 caracteres hexadecimais). Nenhuma URL externa ou caminho arbitrário enviado em `fotoUrl` é associado à demanda.

### 14.2 Consistência e Reorganização Transacional (Firestore x Supabase)
1. **I/O de Rede Fora do Callback Transacional:** A verificação de existência física do objeto no Supabase (`verificarExistenciaObjetoStorage`) é executada **antes** de abrir a transação do Firestore. Em caso de retentativas otimistas no Firestore causadas por concorrência de escritas, chamadas de rede externas não são repetidas.
2. **Transação Atômica Pura no Firestore:** O callback de `db.runTransaction` realiza apenas operações nativas do Firestore (leituras de reserva antes de escritas, validação de expiração e status, criação da demanda, criação do histórico e atualização para `'consumido'`).
3. **Ciclo de Vida Enxuto da Reserva:** O estado artificial `'consumindo'` foi eliminado da tipagem e das regras de negócio. O ciclo de vida efetivo é:
   - `'pendente'`: Reserva ativa aguardando submissão da demanda (TTL de 15 minutos).
   - `'consumido'`: Demanda criada com sucesso, com vínculo gravado em `demanda_id` e `consumido_em`.
   - `'expirado'`: TTL ultrapassado antes da submissão da demanda.
   - `'orfao'`: Objeto não encontrado no storage durante a validação prévia.

### 14.3 Inicialização Segura em Produção (Boot Fail-Fast)
- A função `validarConfiguracaoProducao()` em `config/supabase.ts` valida a presença e formato de `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` e `SUPABASE_STORAGE_BUCKET`.
- Em `server.ts`, a validação é executada antes de `app.listen(PORT)`. Se `NODE_ENV === 'production'` e qualquer credencial estiver ausente ou inválida, a inicialização é abortada com log de erro fatal sem expor credenciais.
- O fallback local permanece ativo exclusivamente quando `NODE_ENV !== 'production'`. A variável `FIREBASE_ENV=cloud` não é tratada como sinônimo de produção.

### 14.4 Rastreabilidade de Uploads Órfãos e Reconciliação Manual
Para investigar objetos enviados ao bucket sem consolidação de demanda:
1. **Logs Estruturados:** O backend emite logs com `uploadId`, `storagePath`, `tokenHash` (SHA-256) e status operacional, sem expor o token original.
2. **Detecção de Órfãos:**
   - **Tipo 1 (Reserva sem Objeto):** Reserva em `uploads_pendentes` cujo objeto foi deletado no Supabase -> marcada com `status: 'orfao'`.
   - **Tipo 2 (Reserva Expirada):** Reservas com `status: 'pendente'` e `expira_em < agora` sem `demanda_id` -> denotam uploads abandonados pelo cidadão no formulário.
   - **Tipo 3 (Objeto sem Reserva):** Falha entre a gravação no Supabase e a persistência em `uploads_pendentes` -> identificado pelo log `[RESERVA FALHOU - OBJETO ORFAO POTENCIAL]`.
3. **Procedimento de Reconciliação Manual:**
   - Não executar exclusão automática.
   - Varrer a lista de objetos no Supabase (`demandas/...`).
   - Para cada objeto, verificar se existe demanda no Firestore com `fotoUrl == storagePath` ou reserva ativa em `uploads_pendentes`.
   - Objetos sem vínculo após 7 dias de retenção de auditoria podem ser arquivados mediante aprovação expressa.

### 14.5 Diretrizes Corrigidas para Futuro Script de Migração (Blueprint)
Qualquer script futuro para migrar fotos de `backend/uploads/` para o Supabase Storage deve obrigatoriamente cumprir:
1. **Mapeamento Amplo de URLs Legadas:** Normalizar múltiplos formatos no Firestore:
   - Caminhos relativos: `/uploads/foto-UUID.ext` ou `uploads/foto-UUID.ext`
   - URLs absolutas locais: `http://localhost:3000/uploads/...` ou `http://127.0.0.1:3000/uploads/...`
   - URLs em produção: `https://<dominio>/uploads/...`
   - Protocolo de homologação: `local://uploads/...`
2. **Prevenção de Colisão e Idempotência:**
   - Não utilizar `upsert: true` sem verificação prévia de colisão de hash/tamanho.
   - Verificar se o objeto de destino já existe no Supabase antes de retransmitir.
3. **Preservação do Content-Type:**
   - Detectar o tipo binário real (magic numbers) antes do upload e preencher explicitamente `contentType: 'image/jpeg' | 'image/png' | 'image/webp'`.
4. **Checkpoints e Retomada Segura:**
   - Manter arquivo de checkpoint local (ex.: `migracao_progresso.json`) registrando cada arquivo migrado e transação de atualização do Firestore para permitir retomada segura após interrupção.
5. **Preservação Irrestrita dos Arquivos Originais:**
   - Os arquivos originais em `backend/uploads/` **NUNCA devem ser excluídos** durante a migração.
   - Qualquer expurgo posterior exige backup frio verificado (SHA-256), período de quarentena e autorização administrativa formal.

