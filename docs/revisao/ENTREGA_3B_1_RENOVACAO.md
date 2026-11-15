# GB-007 — Renovação de sessão no backend

Data: 10/11/2026. Parte autorizada: 3B.1, conforme a [proposta aprovada com código antes/depois](PROPOSTA_3B_1_RENOVACAO.md). Requisitos relacionados: G01, L03 e G04, ainda parciais no projeto completo.

## Resultado e limites

O login agora retorna token de acesso, credencial de renovação e validade em segundos. A nova rota POST /api/auth/renovar renova as credenciais pelo Firebase. O fluxo real foi verificado duas vezes, e os tokens retornados foram aceitos pelo endpoint administrativo de perfil.

O frontend não foi alterado nesta entrega: ainda não armazena nem utiliza refreshToken/expiresIn. Lembrar de mim continua sem efeito sobre a persistência e as páginas ainda não têm proteção por sessão. Esses pontos são o próximo recorte, dependente de apresentação do código e revisão. Esta entrega não corrige autorização por setor.

## Problema, causa e dados

Precisávamos completar o contrato de sessão porque o login descartava refreshToken/expiresIn fornecidos pelo Firebase. Guardar o token de acesso existente não permite renová-lo após expirar. A lacuna foi confirmada por inspeção de authController.ts e das rotas: não existia endpoint equivalente de renovação.

Antes: formulário → POST /api/auth/login → Firebase Auth → resposta somente {sucesso,token} → frontend consulta /api/admin/perfil → guarda apenas token.

Agora: login fornece {sucesso,token,refreshToken,expiresIn}. O cliente pode enviar {refreshToken} para POST /api/auth/renovar → renovarSessao valida entrada → renovarSessaoFirebase envia formulário para o Secure Token do Firebase → validarCredenciaisSessao confere os dados retornados → resposta JSON. Não há envio de senha na renovação nem criação/alteração de documentos no Firestore. A consulta de perfil continua lendo a coleção usuarios pelo middleware existente.

O token renovado não concede um perfil que não exista. A rota de renovação usa refreshToken como credencial, pois o token de acesso pode estar expirado. Rotas /api/admin continuam exigindo Bearer e perfil administrativo. A presença desse middleware não comprova isolamento correto por setor.

## Arquivos da aplicação

| Arquivo | Alteração e explicação |
| --- | --- |
| [sessaoModel.ts](../../backend/src/models/sessaoModel.ts) | Novo modelo CredenciaisSessao: token e refreshToken são strings; expiresIn é duração numérica em segundos. Não é uma nova coleção |
| [sessaoService.ts](../../backend/src/services/sessaoService.ts) | Novo serviço com isObject, validarCredenciaisSessao e renovarSessaoFirebase |
| [authController.ts](../../backend/src/controllers/authController.ts) | Importa o serviço; completa a resposta do login; acrescenta renovarSessao |
| [authRoutes.ts](../../backend/src/routes/authRoutes.ts) | Registra POST /renovar, mantém login/recuperação e documenta o contrato no Swagger |

O código completo do modelo, serviço e novo controller, com todos os trechos anteriores/substituídos, está preservado na proposta aprovada. Nenhuma dependência, lockfile, regra de setor ou arquivo do frontend foi modificado nesta entrega.

### Como cada função funciona

- `isObject`: impede ler campos de null, arrays e valores primitivos como se fossem uma resposta JSON válida.
- `validarCredenciaisSessao`: verifica tokens não vazios, converte a duração recebida para número e recusa duração não finita ou não positiva. Retorna os três campos padronizados ou AppError 502; não inventa token nem validade.
- `renovarSessaoFirebase`: exige a configuração FIREBASE_API_KEY; envia grant_type=refresh_token e refresh_token no formato application/x-www-form-urlencoded; limita a espera externa a dez segundos. Valida JSON, diferencia recusas de credencial de indisponibilidade/limites e retorna o refreshToken recebido, que pode ser o anterior ou um novo. Não registra credenciais nem propaga mensagens brutas do provedor.
- `login`, trecho modificado: depois da autenticação existente, chama o normalizador e retorna os campos adicionais com Cache-Control: no-store. O campo token continua disponível para o frontend atual.
- `renovarSessao`: configura no-store, lê req.body?.refreshToken, valida string não vazia, chama o serviço e devolve 200. Erros seguem next(error) para o errorHandler já existente.
- Registro da rota: authRoutes já está montado em /api/auth; por isso não foi necessário modificar app.ts.

Antes, resposta de login:

```ts
res.status(200).json({ sucesso: true, token: data.idToken });
```

Depois:

```ts
const sessao = validarCredenciaisSessao(
    data.idToken,
    data.refreshToken,
    data.expiresIn
);
res.setHeader('Cache-Control', 'no-store');
res.status(200).json({ sucesso: true, ...sessao });
```

## Contrato verificado

| Ação | Contrato | Evidência/limite |
| --- | --- | --- |
| POST /api/auth/login | Entrada {email,senha}; 200 {sucesso,token,refreshToken,expiresIn}; no-store | Conta real: aprovado; frontend existente continuou entrando |
| POST /api/auth/renovar | Entrada {refreshToken}; 200 no mesmo formato; no-store; não exige Bearer expirado | Duas renovações reais aprovadas, usando a credencial retornada a cada vez |
| Renovar sem credencial ou com número | 400 {sucesso:false,erro}; no-store | HTTP real aprovado; outros tipos também cobertos nos testes |
| Renovar com credencial inválida | 401, sem sucesso simulado | Recusa real do Firebase confirmada |
| GET /api/admin/perfil com token renovado | Bearer; 200 com perfil administrativo | Aprovado após cada renovação |
| GET /api/admin/perfil, /dashboard, /demandas e /postagens sem token | 401 | Quatro consultas reais recusadas; middleware existente preservado |
| GET /api/admin/perfil com Bearer inválido | 401 | Recusa real confirmada |
| Limite, indisponibilidade e resposta inválida do provedor | 429, 503 e 502; configuração ausente 500 | Testes automatizados; não provocados no Firebase real |

## Testes e evidências

| Verificação | Resultado |
| --- | --- |
| Build do backend: npm run build | Passou |
| Novos testes focados | 19 testes passaram |
| Suíte completa do backend | 69 testes, 16 suítes, zero falhas |
| Testes existentes do login frontend | 11 testes passaram |
| HTTP real via Vite → Express → Firebase | 13 verificações passaram: duas entradas inválidas, quatro rotas sem token, um Bearer inválido, um refreshToken inválido, login, duas renovações e duas consultas de perfil |
| Navegador: campos vazios | Bloqueados pela validação nativa |
| Navegador: senha incorreta | Mensagem de credenciais inválidas; permaneceu no login |
| Navegador: login válido | Abriu Home após autenticação; novos campos da API não quebraram o frontend atual |
| Navegador: Perfil → Sair do Sistema | Retornou para login |
| Navegador: Voltar depois de sair | Falha conhecida permanece: Home abre com mocks; próxima parte deve proteger as páginas |
| Navegador: Sair pelo menu após voltar | Retornou para login; aba mantida aberta nessa tela |
| Logs de erro/aviso capturados no navegador | Consulta retornou lista vazia; não substitui testes de comportamento |
| git diff --check | Passou |

Testes adicionados: [sessaoService.test.ts](../../backend/test/services/sessaoService.test.ts) cobre normalização, formulário externo, reaproveitamento/substituição de refreshToken, recusas, limite, falhas e resposta inválida; [sessaoController.test.ts](../../backend/test/controllers/sessaoController.test.ts) cobre validação antes da chamada externa, no-store, resposta e encaminhamento de erros. [controllers.test.ts](../../backend/test/controllers/controllers.test.ts) foi adaptado para a resposta completa de login e verificação do header. Mocks existem apenas nos testes.

O primeiro teste HTTP usou 127.0.0.1:5174 e não conseguiu conectar. A inspeção confirmou o Vite escutando em ::1:5174; usando localhost:5174, todas as verificações passaram. Isso foi um ajuste do endereço do teste, sem mudança de configuração da aplicação. Backend e frontend já estavam em execução; nenhum processo do usuário foi encerrado ou reiniciado.

Não se esperou a expiração de uma hora nem se simulou expiração no navegador: o frontend ainda não possui renovação automática. Conta desabilitada/removida, revogação e falha externa foram cobertas por simulação nos testes quando aplicável, sem alterar a conta real. Não foram testados logout em múltiplas abas, persistência entre aberturas, acesso por secretaria nem isolamento de escrita por setor. O build completo da prefeitura não foi repetido porque nenhum arquivo do frontend foi alterado; permanecem os bloqueios anteriores documentados no Perfil.

Evidências:

- [Painel após login real](C:/Users/wvini/.codex/visualizations/2026/11/10/01a1c78d-cadb-7381-af01-f78f97698f81/gb007-login-real-painel.jpg).
- [Home reaberta por Voltar após sair — pendência](C:/Users/wvini/.codex/visualizations/2026/11/10/01a1c78d-cadb-7381-af01-f78f97698f81/gb007-voltar-sem-protecao.jpg).
- [Login após saída](C:/Users/wvini/.codex/visualizations/2026/11/10/01a1c78d-cadb-7381-af01-f78f97698f81/gb007-saida-login.jpg).

## Como repetir

Na raiz do projeto:

```powershell
npm --prefix backend run build
npm --prefix backend test
node backend/node_modules/tsx/dist/cli.mjs --test frontend/prefeitura/test/authService.test.ts
```

Com os servidores executando, abrir http://localhost:5174/login. Tentar campos vazios, senha incorreta e login válido; entrar no Perfil e sair. Usar Voltar para observar a pendência ainda existente. Nenhum indicador/nome do painel deve ser interpretado como integrado por esse teste: permanecem mocks.

Para testar a API em um cliente HTTP: enviar o login à porta 3000 com as credenciais da conta; usar o refreshToken recebido exclusivamente no corpo JSON de POST /api/auth/renovar; verificar 200/no-store e os três campos; usar token retornado em Authorization: Bearer na consulta /api/admin/perfil. A renovação não envia a senha. Remover o header da consulta de perfil deve resultar em 401. Não salvar respostas com tokens em relatórios, capturas ou arquivos versionados.

## Situação e próxima parte

G01: contrato de autenticação ampliado e renovação real verificada; integração global segue parcial. L03: decisão de renovação automática tomada e capacidade backend concluída; checkbox/persistência/renovação no frontend pendentes. G04: autenticação existente dos endpoints verificada nos cenários descritos; páginas React e isolamento por setor pendentes. P02: correção anterior dos botões de saída preservada.

Próximo recorte sugerido: 3B.2, apresentar o código de persistência conforme Lembrar de mim, renovação controlada, tratamento de erros, atualização do logout e proteção das páginas com validação de perfil. Aguardar revisão desta entrega antes de implementar o recorte seguinte.

Não houve alteração de senha, criação de conta, escrita no Firestore, atualização de dependências, commit, push ou publicação. Credenciais não foram gravadas neste relatório.
