# Guia de bordo da revisão — Fala Cidadão

Atualizado em 10/11/2026. A lista original do usuário é a referência de escopo.

A análise anexada pelo usuário foi preservada em [DIAGNOSTICO_INICIAL.md](DIAGNOSTICO_INICIAL.md). Ela é a referência do diagnóstico; este guia registra a evolução sem tratar problemas já corrigidos ou capacidades já presentes na base do Yuan como ausentes.

## Resumo da entrega atual

**Correções funcionais realizadas até agora: login real da prefeitura, remoção do token local nos dois botões de saída e contrato de renovação no backend.** A base de trabalho também foi sincronizada e preparada. Lembrar de mim, renovação automática no frontend, proteção das páginas e permissões por setor continuam pendentes.

| Frente | O que já fizemos | Situação |
| --- | --- | --- |
| Diagnóstico | Inspecionamos os dois frontends, o backend, as rotas e os contratos; identificamos mocks, ações visuais e decisões pendentes | Diagnóstico entregue; cada conclusão deve ser confirmada novamente no fluxo que for autorizado |
| Base Git | Buscamos o remoto, sincronizamos a main e selecionamos a versão mais recente do Yuan em uma branch de trabalho separada | Concluído, com arquivos locais preservados |
| Ambiente da prefeitura | Instalamos as versões do package-lock.json, sem atualizar dependências | Dependência de roteamento restaurada; build completo ainda possui dois bloqueios anteriores no Perfil |
| Login real | Corrigimos destino da API, retiramos fallback fictício, exigimos token confirmado e consultamos o perfil administrativo antes de entrar | Implementado e testado no navegador com conta real |
| Renovação no backend | Login devolve refreshToken/expiresIn; POST /api/auth/renovar usa o Firebase existente | Implementado; duas renovações reais aprovadas e tokens aceitos no perfil. Integração automática no frontend pendente |
| Validação de e-mail | Confirmamos a validação nativa já existente e passamos a remover espaços externos antes do envio | Parcial no requisito global: validação de entrada no backend ainda deve ser revisada |
| Sessão/permissões | Token é enviado à consulta de perfil do login; os dois botões Sair removem o token local | Parcial: navegador confirmou que Voltar e URL direta ainda abrem telas com mocks após sair; proteção de páginas e isolamento por setor pendentes |
| Documentação | Os 35 requisitos originais estão relacionados às 12 partes; decisões e verificações estão registradas aqui | Este documento será atualizado a cada alteração |

Nenhum commit, push ou publicação foi realizado. As mudanças do backend presentes no commit do Yuan são a base escolhida, não correções implementadas por esta revisão.

## Formato obrigatório de cada próxima entrega

A cada alteração autorizada, atualizar este guia e entregar um resumo na conversa contendo:

1. Identificador/data, parte autorizada e IDs dos requisitos abrangidos.
2. Problema: "Precisamos corrigir X porque acontece Y, causando Z". Informar se foi reproduzido em execução ou confirmado apenas no código.
3. Causa, arquivos/funções e caminho dos dados antes da correção.
4. O que mudou, por quê e quais arquivos foram alterados; explicar as funções pequenas ou todos os trechos modificados.
5. Caminho dos dados depois da correção, incluindo API e persistência quando existirem.
6. Verificações: o que passou, falhou e não pôde ser testado; diferenciar testes automatizados, HTTP real e navegador.
7. Roteiro de teste manual e evidências disponíveis.
8. Requisitos atendidos, parcialmente atendidos e pendentes, sem declarar uma parte inteira concluída por uma correção isolada.
9. Decisões necessárias e próxima parte sugerida; aguardar revisão/autorização antes de avançar.

Antes de implementar cada parte, mostrar na conversa o código atual e o código proposto, explicar o funcionamento e aguardar autorização. Após cada alteração funcional, abrir o navegador e testar como usuário, incluindo tentativas de erro relacionadas ao fluxo autorizado. Registrar os caminhos percorridos, resultados e evidências; se houver impedimento, descrevê-lo sem afirmar validação em funcionamento. Não ampliar a implementação para corrigir os problemas descobertos sem autorização.

Não repetir senhas, tokens ou credenciais neste relatório. Documentar os resultados dos testes sem armazenar esses valores.

## Base e forma de trabalho

- Base escolhida pelo usuário: versão mais recente desenvolvida pelo Yuan.
- Referência confirmada no remoto: `origin/backend`, commit `89642fc1bd88b9693104caba971b080750fc8fa6`, de 23/10/2026 às 22h50 (UTC−03).
- Branch de trabalho: `codex/revisao-login-prefeitura`. A `main` foi preservada.
- Antes de cada correção: explicar problema, efeito para o usuário, evidência, fluxo atual, causa, mudanças e verificação.
- Distinguir evidência em execução, inspeção do código e hipótese. Não afirmar que todo defeito derruba a aplicação.
- Aguardar autorização de cada parte e revisão do resultado antes da seguinte.
- Não fazer commit, push, merge ou publicação sem solicitação.
- Não criar regras de negócio, integrações externas ou funcionalidades que ainda dependam de decisão.
- Marcar requisito como atendido apenas com a evidência adequada; compilação isolada não comprova fluxo completo.

## As 12 partes e sua correspondência com a lista original

| Parte | Cobertura | Situação |
| --- | --- | --- |
| 1 | Base Git, dependências nas versões existentes e bloqueios necessários à verificação | Base selecionada e dependências da prefeitura instaladas pelo lockfile. Build oficial ainda bloqueado por dois nomes não utilizados no Perfil. |
| 2 | Login real da prefeitura, destino da API, retirada do fallback fictício, erros e alcance da validação do e-mail | Correção implementada; teste no navegador com conta real aprovado. Aguarda revisão do usuário. |
| 3 | Sessão administrativa, Lembrar de mim, saída, expiração, acesso de gestor/secretaria e autorização no backend | Parcial: 3A saída local e 3B.1 contrato de renovação backend aplicados. Frontend ainda não renova; proteção das páginas, persistência e permissões continuam pendentes. |
| 4 | CPF, identificação e saída do cidadão; Instituição, Acompanhar demandas e navegação inicial | Pendente; destinos e persistência exigem decisões. |
| 5 | Foto obrigatória no frontend/backend, seleção/câmera e armazenamento | Pendente; armazenamento e alternativa à câmera exigem decisões. |
| 6 | Captura de localização/endereço, permissão negada, remoção condicionada do endereço manual e proposta de mapa | Pendente; exige decisões antes de integrar serviços externos. |
| 7 | Registro real, envio de foto/coordenadas, confirmação e cópia do protocolo | Pendente; depende das partes 4, 5 e 6. |
| 8 | HomeDemandas real, nome, listagem/filtros/detalhes/histórico, formato de consulta e remoção da barra inferior | Pendente; nome e notificações exigem decisões. |
| 9 | Avisos públicos, retirada da barra inferior, conexão com postagens e publicação administrativa existente | Pendente; leitura e publicação devem receber autorizações separadas. |
| 10 | Home do gestor/secretaria: indicadores, filtros, elemento de bairro, dropdown, abertura da ocorrência e visualização da localização | Pendente; esclarecer elemento de bairro/dropdown e notificações. |
| 11 | Relatórios existentes, emissão, filtros, retirada do filtro de bairro e fontes reais dos indicadores | Pendente; não inventar indicadores, formatos ou cálculos. |
| 12 | Perfil administrativo e ajustes pontuais: dimensão/contraste do login; nome/ícone do navegador do cidadão | Pendente; necessidade da tela, foto e ações adicionais do perfil exigem decisões. |

## Requisitos originais, sem exclusões implícitas

"Pendente" abaixo significa que a correção ou decisão continua pendente; não apaga o diagnóstico já entregue. Os requisitos globais abrangem mais de um fluxo e permanecem parciais quando somente o login foi corrigido.

| ID | Requisito | Parte(s) | Situação nesta revisão |
| --- | --- | --- | --- |
| G01 | Integrar os frontends aos endpoints reais, conferindo os contratos completos | 2–11, conforme o fluxo | Parcial: login/perfil integrados; contrato de renovação backend testado, ainda sem chamada no frontend |
| G02 | Remover mocks dos fluxos reais, preservando os dados legítimos de testes | 2, 4, 7–12 | Parcial: fallback fictício removido somente do login |
| G03 | Investigar e implementar captura automática de endereço/localização | 6 | Pendente; decisões necessárias |
| G04 | Validar acesso conforme os perfis existentes, incluindo backend | 3, 4 | Parcial: conferência de perfil na entrada e remoção do token na saída; rotas e isolamento ainda pendentes |
| G05 | Investigar confirmação em página e consulta de protocolo em modal | 7, 8 | Investigado; decisão/correção pendente |
| G06 | Corrigir caminhos quebrados ou incoerentes | 2, 4, 7–10, 12 | Parcial: entrada do login leva diretamente à Home; demais fluxos pendentes |
| G07 | Adicionar Sair para cidadão e encerrar sua identificação/sessão | 4 | Pendente |
| G08 | Ajustar nome e ícone do navegador na área do cidadão | 12 | Pendente |
| G09 | Validar CPF do cidadão e explicar o alcance da validação | 4, 7 | Investigado; integração/correção pendente |
| G10 | Verificar funcionalidades, integrações e permissões de gestor geral e secretaria | 3, 9, 10, 11, 12 | Parcial: login de gestor testado; demais fluxos e secretaria pendentes |
| G11 | Investigar localização das ocorrências e propor mapa antes de integrar | 6, 10 | Investigado; proposta detalhada/decisão pendente |
| I01 | Investigar/corrigir Instituição na inicial do cidadão | 4 | Investigado; finalidade pendente de decisão |
| I02 | Investigar/corrigir Acompanhar demandas na inicial | 4 | Investigado; destino pendente de confirmação |
| A01 | Remover barra inferior de Avisos | 9 | Pendente |
| R01 | Tornar foto obrigatória no frontend e backend | 5, 7 | Pendente; armazenamento a definir |
| R02 | Permitir câmera, considerando falhas e permissões | 5 | Pendente; alternativa à câmera a definir |
| R03 | Remover endereço manual somente com localização substituta definida | 6, 7 | Pendente; depende da captura de localização |
| H01 | Investigar origem/coleta do nome no HomeDemandas | 8 | Nome fixo confirmado; decisão pendente |
| H02 | Investigar notificações do cidadão sem criar sistema por suposição | 8, 9 | Mocks identificados; finalidade pendente de decisão |
| H03 | Remover barra inferior do HomeDemandas | 8 | Pendente |
| L01 | Verificar/corrigir dimensão e responsividade do login | 12 | Correção e testes específicos de responsividade pendentes |
| L02 | Verificar/corrigir contraste do login | 12 | Pendente |
| L03 | Investigar Lembrar de mim e decidir persistência | 3 | Renovação automática escolhida; capacidade backend aplicada/testada. Checkbox, persistência e integração automática no frontend pendentes |
| L04 | Validar e-mail e explicar limites de formato/autenticação | 2, 3 | Parcial: formato nativo e login real verificados; entrada no backend a revisar |
| M01 | Identificar/remover filtro de bairro da Home do gestor | 10 | Elemento a esclarecer; não há seletor de bairro na versão inspecionada |
| M02 | Investigar notificações do gestor sem inventar sistema | 10 | Contador fixo identificado; decisão pendente |
| M03 | Identificar componente/defeito do dropdown e corrigir | 10 | Controles candidatos identificados; esclarecer qual foi mencionado |
| M04 | Abrir o protocolo/ocorrência correta e integrar consulta | 10 | Pendente |
| T01 | Verificar emissão dos relatórios existentes | 11 | Dados fixos e impressão identificados; integração/decisões pendentes |
| T02 | Corrigir filtros dos relatórios existentes | 11 | Pendente |
| T03 | Remover filtro de bairro dos relatórios | 11 | Pendente |
| P01 | Investigar suporte/necessidade da foto do gestor | 12 | Prévia local identificada; necessidade/persistência pendentes |
| P02 | Investigar quais ações da conta existem e funcionam | 3, 12 | Parcial: dois botões Sair corrigidos para remover token local; senha, edição e demais ações continuam pendentes |
| P03 | Investigar privacidade e segurança do perfil | 3, 12 | Botão apenas visual identificado; decisão pendente |
| P04 | Decidir necessidade da tela de perfil | 12 | Pendente de decisão |

## Histórico das entregas

| Registro | Data | Trabalho realizado | Evidência/limite |
| --- | --- | --- | --- |
| GB-001 | 10/11/2026 | Diagnóstico e sincronização segura; avaliação da branch do Yuan | Tabelas entregues na conversa; nenhuma correção da aplicação nessa etapa |
| GB-002 | 10/11/2026 | Seleção da base do Yuan e preparação da prefeitura | Branch `codex/revisao-login-prefeitura`; instalação pelo lockfile; versões e lockfiles preservados |
| GB-003 | 10/11/2026 | Implementação do login real | Arquivos e verificações detalhados abaixo; backend existente reutilizado |
| GB-004 | 10/11/2026 | Teste no navegador com conta real | Campos vazios, e-mail inválido, senha incorreta e login válido verificados; nenhuma conta criada |
| GB-005 | 10/11/2026 | Consolidação deste guia a pedido do usuário | Somente documentação alterada nesta entrega; nenhuma nova correção funcional |
| GB-006 | 10/11/2026 | Recorte 3A autorizado: remoção do token nos dois botões Sair; testes no navegador e atualização do guia | Retorno ao login confirmado; Voltar e URL direta ainda abrem telas com mocks. Seis cenários isolados aprovados; falhas anteriores de lint/build preservadas |
| GB-007 | 10/11/2026 | Recorte 3B.1 autorizado: contrato de renovação backend, testes automatizados, HTTP real e navegador | Build backend, 69 testes backend e 11 frontend passaram; duas renovações reais confirmadas. [Relatório completo](ENTREGA_3B_1_RENOVACAO.md) |
| GB-008 | 15/11/2026 | Recorte 3B.2 autorizado: sessão no frontend (Lembrar de mim, renovação automática, Bearer em todas as chamadas administrativas) e proteção das rotas | 20 testes frontend passaram; navegador: URL direta sem sessão, sessão adulterada e senha incorreta voltam ao login. Login real pendente de teste pelo usuário |
| GB-009 | 15/11/2026 | Lembrar de mim redefinido pelo usuário: preencher e-mail e senha do último login | E-mail no localStorage; senha somente no gerenciador de senhas do navegador (PasswordCredential). 24 testes; navegador: login real, e-mail lembrado/esquecido conforme a caixa, senha ausente de todo armazenamento do app. Preenchimento da senha não testável no navegador embutido (sem gerenciador) |
| GB-010 | 15/11/2026 | Passo 2: builds da prefeitura e do cidadão desbloqueados | `npm run build` aprovado nos dois frontends; 69 + 24 testes; navegador: 4 páginas do cidadão e Perfil abertos sem erro de console |
| GB-011 | 16/11/2026 | Passo 3: troca de senha do gestor (sucesso falso, 401 que deslogava, sessão invalidada após troca) | 78 testes backend e 25 frontend; API real via subagente (11/11); navegador: senha errada, confirmação divergente e rede simulada. Troca real bloqueada pela política de permissões — pendente com o usuário |
| GB-012 | 16/11/2026 | Correções do passo 3 aprovadas: erro de rede legível no apiFetch, sucesso mesmo sem sessão nova, versão da sessão contra renovação desatualizada | 78 backend / 28 frontend; teste de mutação confirmou que os testes de corrida falham sem a correção; navegador: rede simulada e senha errada |
| GB-013 | 16/11/2026 | Merge da main (trabalho do Yuan) na branch de revisão; conflito único em ConfirmacaoProtocolo.tsx resolvido com a versão da main | 95 backend / 28 prefeitura / 8 cidadão e 3 builds; navegador após merge: login, Home, Perfil (senha errada, rede fora), Sair, Voltar e URL direta; CPF inválido no cidadão. Troca real de senha executada pelo usuário com sucesso (login posterior com a nova senha) |
| GB-014 | 17/11/2026 | P4: acesso administrativo fail-closed (tipo vazio/desconhecido e secretaria sem setor recusados), regra única podeAcessarSetor, filtros por setor para todo não-gestor, nome no perfil | 104 backend / 28 prefeitura; mutação confirmou os testes; navegador como gestor: 5 telas, perfil com nome, detalhe e histórico 200. Encontrado: lista filtrada por setor dá 500 por índice Firestore ausente (P8) e expõe a mensagem interna (P5) |
| GB-015 | 17/11/2026 | P8: índices compostos do Firestore declarados e publicados (firebase.json/.firebaserc criados) | Deploy pelo usuário logado; 7 índices READY; 8 consultas admin (lista e dashboard com setor/status/período) passaram de 500 para 200. Tela de Demandas sem 500, porém ainda mockada (P11) |
| GB-016 | 17/11/2026 | Merge da main (21 commits do Yuan) e liberação da origem do painel (5174) no CORS estrito; variáveis novas documentadas no .env.example | 107 backend / 28 prefeitura / 18 cidadão e 3 builds; índice cpf_hash publicado; CORS: 5174 e 5173 aceitas, origem desconhecida barrada; navegador: login e 5 telas com todas as chamadas 200 |
| GB-017 | 18/11/2026 | P5: errorHandler sem vazamento de mensagens internas, validação do corpo no login/recuperar-senha, 429 para bloqueio do Firebase, limitadorIp em /login e /recuperar-senha, e-mail fora do log | 116 backend / 29 prefeitura / 18 cidadão; mutação confirmou os testes; Haiku (revisão) e Sonnet (API real) sem regressão no P5; navegador: senha errada 401 e login normal 200 |
| GB-018 | 18/11/2026 | P6: Recuperar senha mostra a mensagem genérica do backend e erros corretos (400, 429, rede, 5xx) | 35 prefeitura; mutação confirmou os testes; navegador: e-mail inexistente, rede fora, 429, e-mail sem @ e Voltar para o login |
| GB-019 | 19/11/2026 | P7: status no formato do contrato (tabela única), dashboard conta antigo+novo, lista com endereco/data_atualizacao, PATCH validado, secretaria restrita ao setor, só gestor encaminha, histórico com nome (sem e-mail); conta de teste da secretaria no seed | 121 backend / 35 prefeitura / 18 cidadão; Sonnet (API real, gestor x secretaria): 35/35, nada gravado; pendentes no dashboard 61 → 94 |
| GB-020 | 19/11/2026 | Cabeçalho real nas 5 telas (perfil via RotaProtegida/usePerfil) e tela de Demandas com dados reais do banco, filtrada pelo setor do usuário; correções da revisão (fuso, corrida, erro, histórico, teclado) | 35 prefeitura / 121 backend; build e lint limpos; Sonnet: tela = API para gestor e secretaria; Haiku: 2 revisões; navegador: secretaria 11 de Infraestrutura sem setor= na chamada, gestor 20+carregar mais, filtros, fuso 17/11, corrida, erro, teclado |
| GB-021 | 19/11/2026 | Home com dados reais (cards, gráficos por status e por setor, filtros, recentes, abrir demanda), ações da demanda gravando (status, concluir, encaminhar), foto indisponível tratada, dashboard com canceladas e porSetor | 123 backend / 35 prefeitura / 18 cidadão; Sonnet: dashboard = contagem real (7/7); Haiku: sem achado alto; navegador: gestor e secretaria, gravação na 2026000097 restaurada para PENDENTE |

## Registro da parte 2 — login

Problemas confirmados: URL fixa na porta 8080, fallback com token fictício, aceite de HTTP 200 sem token e entrada no painel sem consultar o perfil administrativo. O encaminhamento `/api` ausente foi reproduzido no diagnóstico inicial: o Vite devolvia HTML em vez da resposta da API.

### Antes, depois e efeito para o usuário

| Problema | Antes | Depois | Requisitos |
| --- | --- | --- | --- |
| Destino incorreto | O login chamava `http://localhost:8080/api/auth/login`, enquanto a API local estava configurada na porta 3000 | Usa `/api/auth/login`, encaminhado pelo Vite à API correta | G01 |
| Login fictício | Uma falha de conexão podia gerar um token de demonstração e abrir o painel | Falha mantém o usuário na tela com mensagem; não há geração de token fictício | G02 |
| Sucesso sem autenticação confirmada | HTTP 200 podia provocar navegação mesmo sem token na resposta | Exige `sucesso: true` e token não vazio | G01, G04 |
| Autenticação sem conferir acesso administrativo | O frontend não consultava o perfil antes de entrar | Consulta `/api/admin/perfil` com Bearer e só prossegue com um dos tipos já existentes no modelo | G04, G10 |
| Erros indistintos | Falhas podiam cair no fallback simulado | Mensagens para credenciais recusadas, perfil não autorizado, token recusado, resposta inválida e indisponibilidade | G01, G02 |

### Arquivos alterados ou criados nesta correção

| Arquivo | Alteração e propósito |
| --- | --- |
| `frontend/prefeitura/src/pages/Login_gestao.tsx` | `handleLogin` chama o serviço, controla carregamento/erro, remove token anterior e armazena o confirmado antes de navegar; campos recebem nomes/autocomplete e erro recebe `role="alert"` |
| `frontend/prefeitura/src/services/authService.ts` | Novo serviço: valida JSON/estrutura, envia login e consulta perfil com Bearer, trata recusas e retorna o token somente após confirmação |
| `frontend/prefeitura/vite.config.ts` | Proxy de desenvolvimento de `/api` para a API existente |
| `frontend/prefeitura/.env.example` | Documenta `API_PROXY_TARGET`, opcional para outro endereço local do backend |
| `frontend/prefeitura/test/authService.test.ts` | 11 testes de sucesso e recusa, com respostas simuladas somente nos testes |
| `docs/revisao/ACOMPANHAMENTO.md` | Registro de escopo, requisitos, evidências e pendências |

Nenhum arquivo do backend foi modificado por essa correção. Não houve mudança visual de layout/cores, criação de conta, troca de senha ou alteração de regras de setor.

Fluxo implementado: `Login_gestao.handleLogin` → `autenticarPrefeitura` → `POST /api/auth/login` → controller existente → Firebase Auth → token → `GET /api/admin/perfil` com Bearer → middleware existente verifica Firebase e coleção `usuarios` → resposta de perfil → armazenamento local do token → `/home-gestor`.

Apenas o e-mail é aparado nas bordas; a senha é preservada exatamente. O formulário mantém a validação nativa de formato de e-mail. A existência das credenciais é verificada pelo Firebase; acesso administrativo é conferido pela rota de perfil existente. Isso não acrescenta exigência de domínio institucional nem conclui a revisão de permissões por setor.

O proxy Vite é uma configuração de desenvolvimento. Implantação/encaminhamento em produção deve ser definido quando houver pedido de publicação. `API_PROXY_TARGET` pode ser configurado em `.env.local`; o padrão é `http://127.0.0.1:3000`.

Verificações já concluídas: 11 testes automatizados do serviço de login, lint dos arquivos alterados e empacotamento Vite aprovados. Por HTTP local, passando pelo Vite e Express reais: login sem campos retornou JSON com 400; perfil sem token retornou JSON com 401; o componente Login foi transformado com 200. O próprio serviço frontend recusou o login vazio pela integração real. Essas verificações não gravaram dados no Firebase.

O build oficial permanece bloqueado pelos `setMatricula` e `setSetor` não utilizados em `Perfil_gestor.tsx`, existentes antes da correção.

Em 10/11/2026, o teste no navegador com a conta administrativa fornecida pelo usuário foi concluído: campos vazios foram bloqueados pelo formulário; e-mail sem arroba foi recusado pela validação nativa; senha incorreta exibiu a mensagem de credenciais inválidas e manteve `/login`; a senha correta permitiu a entrada em `/home-gestor`, após a consulta de perfil realizada pelo serviço. A aba do painel foi mantida aberta para revisão. Nenhuma nova conta foi criada e nenhuma senha foi alterada.

O nome "Marcos Souza" e os indicadores do painel continuam sendo mocks existentes. A validação do login não valida esses dados nem conclui as partes 3 e 10. Não foram testados neste turno logout, expiração, isolamento por setor ou uma conta nova sem perfil.

Para repetir os testes automatizados, na raiz: `node backend/node_modules/tsx/dist/cli.mjs --test frontend/prefeitura/test/authService.test.ts`. O executor já é dependência do backend; não foram adicionadas dependências ou alterados lockfiles.

Teste manual: executar `npm --prefix backend run dev` e, em outro terminal na raiz, `npm --prefix frontend/prefeitura run dev`; abrir `http://localhost:5174/login`. Uma conta válida no Firebase Auth e autorizada na coleção `usuarios` deve obter 200 no login e no perfil antes do redirecionamento. Senha incorreta deve manter a tela de login com erro. Backend desligado deve mostrar erro de conexão/serviço, sem gerar token fictício. Conta autenticada sem perfil autorizado deve ser recusada. Os servidores temporários usados no teste HTTP foram encerrados.

Pendências preservadas: Lembrar de mim, logout, expiração, proteção de rotas, envio de token nas demais ações, permissões por setor, demais mocks, recuperação de senha, dimensão e contraste. A conclusão do login não significa que o painel inteiro esteja integrado.

## Registro GB-006 — parte 3A: saída local da prefeitura

Autorização: o usuário aprovou o código apresentado para os dois botões de saída e solicitou testes no navegador após toda alteração. Requisitos relacionados: G04 e P02, ambos ainda parciais. Backend, regras de setor e persistência de Lembrar de mim não foram alterados.

Problema: precisamos corrigir Sair porque o handler anterior apenas navegava ao login, deixando a credencial local salva. Confirmado inicialmente pela inspeção do código. Isso não derruba a aplicação; apresenta uma saída sem remover o token que o login armazenou.

Arquivos desta entrega:

- `frontend/prefeitura/src/Layout.tsx`: adiciona `handleSair` e conecta o botão do menu.
- `frontend/prefeitura/src/pages/Perfil_gestor.tsx`: adiciona o mesmo handler ao botão Sair do Sistema.
- `docs/revisao/ACOMPANHAMENTO.md`: registra antes/depois, testes e pendências.
- `docs/revisao/DIAGNOSTICO_INICIAL.md`: preserva a análise anexada como referência histórica.

Antes, nos dois botões:

```tsx
onClick={() => navigate('/login')}
```

Depois, função completa adicionada dentro de cada componente:

```tsx
const handleSair = () => {
  try {
    localStorage.removeItem('token');
  } catch {
    window.alert(
      'Não foi possível encerrar sua sessão. Verifique as configurações de armazenamento do navegador.'
    );
    return;
  }

  navigate('/login', { replace: true });
};
```

Ligação do botão depois:

```tsx
onClick={handleSair}
```

Explicação: `removeItem` remove somente a chave token e também funciona se ela já estiver ausente. O `catch` informa uma falha de armazenamento e o `return` impede apresentar a saída como concluída. `navigate` leva ao login somente após a remoção; `replace` substitui a entrada atual do histórico, mas não elimina entradas anteriores nem protege rotas. Os componentes já possuem `navigate`; não houve nova dependência.

Fluxo: clique no botão → handler → remoção da credencial no localStorage → login. Não há chamada HTTP nem escrita no Firestore nessa saída. Ela não revoga tokens em outros dispositivos. O middleware da API continua responsável por verificar cada token recebido.

### Testes executados nesta entrega

| Camada/cenário | Resultado observado |
| --- | --- |
| Navegador: página recarregada após alteração; Sair do menu lateral | Retornou de Home para `/login`, sem erro visível |
| Navegador: autenticação real com a conta fornecida | Entrou em `/home-gestor`; nenhuma senha foi alterada |
| Navegador: abrir Perfil e clicar Sair do Sistema | Retornou para `/login` com campos vazios |
| Navegador: Voltar após a saída pelo Perfil | Falha pendente confirmada: reabriu `/home-gestor`, exibindo mocks |
| Navegador: Sair novamente sem novo login | Retornou para `/login`, sem erro visível |
| Navegador: abrir diretamente `/perfil-gestor` após sair | Falha pendente confirmada: exibiu Perfil com dados fictícios |
| Navegador: recolher menu e acionar Sair | Retornou para `/login`, sem erro visível; aba mantida aberta nessa tela |
| Console capturado do navegador | Consulta a erros/avisos retornou lista vazia; não substitui os resultados visuais acima |
| Verificação isolada dos handlers reais, extraídos dos dois arquivos | Seis cenários passaram: token presente, token ausente e armazenamento bloqueado em cada função; confirmou remoção, redirecionamento e erro sem navegar |
| ESLint do Layout | Aprovado, zero erros |
| ESLint do Perfil | Nove erros; o arquivo da base HEAD também apresenta nove, nas mesmas categorias: três variáveis não utilizadas e seis ocorrências de componentes de ícone definidos dentro do render. Nenhum desses trechos foi alterado |
| Build oficial `npm run build` da prefeitura | Falhou nos dois TS6133 anteriores: `setMatricula` e `setSetor`, agora nas linhas 25 e 26 |
| `git diff --check` | Aprovado |

A verificação isolada usou armazenamento, alerta e navegação simulados somente em um comando de teste, executando o corpo real das funções. Não foi adicionada simulação ao produto nem um arquivo permanente de teste. A remoção do token não foi inspecionada diretamente no armazenamento do navegador; sua verificação foi isolada. A recusa de armazenamento foi simulada nessa verificação, não reproduzida no navegador. Expiração, múltiplas abas, revogação e isolamento por setor não foram validados nesta entrega.

Evidências visuais:

- [Login após saída pelo Perfil](C:/Users/wvini/.codex/visualizations/2026/11/10/01a1c78d-cadb-7381-af01-f78f97698f81/logout-perfil-login.jpg).
- [Home reaberta ao voltar após sair — pendência](C:/Users/wvini/.codex/visualizations/2026/11/10/01a1c78d-cadb-7381-af01-f78f97698f81/logout-voltar-painel-sem-protecao.jpg).
- [Login após saída pelo menu recolhido](C:/Users/wvini/.codex/visualizations/2026/11/10/01a1c78d-cadb-7381-af01-f78f97698f81/logout-menu-login.jpg).

Teste manual: com backend e prefeitura executando, entrar em `http://localhost:5174/login`, clicar Sair no menu; entrar novamente, abrir Perfil e clicar Sair do Sistema. Ambos devem retornar ao login. Repetir com menu recolhido. Para conferir a remoção local manualmente, observar apenas a presença/ausência da chave token no armazenamento local do DevTools, sem copiar ou compartilhar seu valor. Depois de sair, usar Voltar e abrir uma URL administrativa diretamente: nesta versão as telas ainda aparecem, uma falha pendente de proteção. Os nomes e indicadores exibidos são mocks; este teste não demonstra acesso não autorizado a dados reais da API.

Situação: recorte autorizado aplicado e testado; aguarda revisão do usuário. G04 e P02 permanecem parciais. Sem commits, push, publicação, criação de conta ou alteração de senha.

## Registro GB-008 — parte 3B.2: sessão e proteção do painel

Autorização: usuário aprovou iniciar o passo 1 em 15/11/2026. Requisitos: G01, G04, L03 (parciais no projeto completo).

Problema reproduzido no navegador: abrir `/demandas-gestor` sem login exibia a tela; a API respondia 401 porque `Home_gestor`, `Demandas_gestor` e `Perfil_gestor` chamavam `fetch` sem `Authorization`, e a tela caía em mocks sem aviso.

| Arquivo | Alteração |
| --- | --- |
| `frontend/prefeitura/src/services/sessao.ts` | Novo: `criarSessao`, `obterSessao`, `salvarSessao` (localStorage se Lembrar de mim, senão sessionStorage), `limparSessao` (apaga também a chave `token` antiga), `apiFetch` (Bearer, renova 60 s antes de vencer, repete uma vez após 401, renovação única compartilhada, encerra sessão e emite `sessao-encerrada` quando o refreshToken é recusado; 429/5xx não apagam a sessão) |
| `frontend/prefeitura/src/RotaProtegida.tsx` | Novo: rota-layout que confirma `GET /api/admin/perfil` uma vez ao entrar no painel; 401/403/sem sessão → `/login`; falha de rede → mensagem e Tentar novamente |
| `frontend/prefeitura/src/App.tsx` | Cinco rotas administrativas agrupadas sob `RotaProtegida` |
| `frontend/prefeitura/src/services/authService.ts` | Retorna a sessão completa (token, refreshToken, expiraEm) em vez de apenas o token |
| `frontend/prefeitura/src/pages/Login_gestao.tsx` | Salva a sessão conforme a caixa Lembrar de mim |
| `Layout.tsx`, `Perfil_gestor.tsx` | Sair usa `limparSessao()` |
| `Home_gestor.tsx`, `Demandas_gestor.tsx`, `Perfil_gestor.tsx` | `fetch` → `apiFetch` |
| `frontend/prefeitura/test/sessao.test.ts` | Novo: 9 testes; `authService.test.ts` ajustado ao novo retorno |

Efeito em produção: páginas administrativas deixam de abrir sem sessão válida; requisições passam a chegar autenticadas; sem Lembrar de mim a sessão termina ao fechar a aba. Sair continua sendo local: o refreshToken não é revogado no Firebase (pendência de backend). Tokens ficam no armazenamento do navegador, portanto um XSS poderia lê-los; cookie HttpOnly exigiria mudança no backend.

Testes: 20/20 automatizados do frontend; navegador — sem sessão em URL direta → `/login` sem chamadas à API; sessão adulterada → perfil 401 → renovar 401 → sessão apagada → `/login`; senha incorreta → mensagem e nenhuma sessão salva. Login real, Lembrar de mim entre aberturas e expiração real não foram testados nesta entrega. Os erros TS6133 do Perfil continuam bloqueando `npm run build` (passo 2). As telas continuam exibindo mocks porque o formato `{sucesso, dados}` ainda não é lido (passos 4–5).

## Registro GB-009 — Lembrar de mim (preenchimento do login)

Pedido do usuário (15/11/2026): com Lembrar de mim marcado, o login seguinte deve vir com e-mail e senha preenchidos. A versão anterior só decidia onde a sessão ficava, o que não era o comportamento esperado.

Decisão de segurança: a senha não é gravada pelo app (localStorage é texto puro, legível por qualquer script da página). `src/services/lembrarLogin.ts` guarda o e-mail em `lembrarEmail` e entrega a senha ao gerenciador do navegador via `navigator.credentials.store(new PasswordCredential(...))`; ao abrir o login, `navigator.credentials.get({ password: true, mediation: 'silent' })` devolve a senha sem abrir janela. Chrome/Edge/Opera preenchem a senha; Firefox/Safari não têm essa API e preenchem só o e-mail (o preenchimento automático nativo do navegador continua disponível pelos atributos `autocomplete`). Exige HTTPS em produção. Desmarcar e entrar apaga o e-mail lembrado. Sair não apaga o e-mail lembrado.

Testes: 4 automatizados (`test/lembrarLogin.test.ts`), incluindo garantia de que a senha não vai ao localStorage. Navegador embutido com conta do seed: marcado → `lembrarEmail` gravado, sessão no localStorage, nenhuma senha no armazenamento; após Sair → e-mail e caixa preenchidos; desmarcado → e-mail esquecido e sessão só na aba. O navegador embutido não tem gerenciador de senhas, então o preenchimento da senha deve ser confirmado no Chrome/Edge do usuário.

Observação: `backend/seed.ts` contém a senha do administrador inicial versionada no git; recomenda-se trocar a senha dessa conta e ler o valor do seed por variável de ambiente.

## Registro GB-010 — passo 2: builds

Problema: `tsc -b` recusa variáveis não usadas (`noUnusedLocals`), interrompendo `npm run build` antes do Vite. Prefeitura: `setMatricula` e `setSetor` em `Perfil_gestor.tsx`. Cidadão: `import React` sem uso em `AvisosPrefeitura`, `ConfirmacaoProtocolo`, `HomeDemandas` e `PrimeiroAcesso` (com `"jsx": "react-jsx"` o import não é necessário).

Correção: `const [matricula] = useState(...)` e `const [setor] = useState(...)`; remoção do import de React (em HomeDemandas mantido `useState`). Sem mudança de comportamento: os valores continuam exibidos; continuam fixos até a integração do Perfil.

Efeito em produção: os dois frontends voltam a gerar `dist/` para publicação.

Testes: build prefeitura (38 módulos) e cidadão (30 módulos) aprovados; 69 testes backend e 24 frontend aprovados; navegador — cidadão: Início → Ver todos os avisos → Minhas demandas → Registrar demanda (dados fictícios) → Confirmação, sem erros de console; prefeitura: Perfil com sessão real exibindo matrícula e setor. Lint: permanecem erros anteriores não bloqueantes (Perfil: `error` sem uso no bloco da troca de senha e ícones criados no render; HomeDemandas: dois `any`).

Achado confirmado: a tela de confirmação do cidadão informa "Demanda registrada com sucesso!" sem nenhuma chamada à API (passo 10).

## Registro GB-011 — passo 3: troca de senha

Problemas: (1) a tela exibia "Senha alterada com sucesso!" para 401, 5xx e queda de rede (reproduzido); (2) o backend respondia 401 para senha atual incorreta, e o `apiFetch` interpretava como sessão expirada e deslogava (análise de código); (3) a troca de senha invalida o refreshToken no Firebase e o backend não devolvia sessão nova (análise de código e documentação do Firebase).

Alterações: `adminController.alterarSenha` — `no-store`, validação de tipo, senha incorreta 400, `TOO_MANY_ATTEMPTS` 429, `WEAK_PASSWORD` 400, outras falhas 502, `returnSecureToken: true` e resposta com nova sessão via `validarCredenciaisSessao`; Swagger atualizado. `sessao.ts` — `atualizarSessao` (reutilizada por `renovar`). `Perfil_gestor.handleAlterarSenha` — sucesso só com `response.ok`, mensagem do backend em erro, nova sessão salva, erro de rede como erro. Testes: `backend/test/controllers/alterarSenha.test.ts` (9) e caso novo em `sessao.test.ts`.

Verificação: 78 backend / 25 frontend / build prefeitura aprovados. Subagente Haiku (API real, sem trocar senha): 11/11 casos aprovados, incluindo senha errada → 400 e sessão ainda válida. Navegador: senha atual errada → mensagem e permanência no Perfil; confirmação divergente → mensagem sem chamada à API; rede simulada fora → não exibe sucesso, porém mostra "Failed to fetch" cru (falha encontrada). Troca real de senha não executada: bloqueada pela política de permissões da sessão; deve ser feita pelo usuário.

Pendências encontradas: corrigidas em GB-012.

Revisão de segurança (subagente Haiku, conferida manualmente): senha do seed versionada; `authMiddleware` assume `secretaria` por padrão e sem `setor` não filtra (acesso a todos os setores); perfil buscado por e-mail sem `email_verified`/uid; `verifyIdToken` sem checagem de revogação (ID token roubado vale até 1 h após troca de senha); sem limite de tentativas no backend; refreshToken persistido no localStorage e senha devolvida em `mediation: 'silent'`; `errorHandler` devolve mensagens internas (reproduzido: login sem JSON retorna "Cannot destructure property 'email'..."); e-mail em log; CORS aberto.

## Registro GB-012 — correções do passo 3

Aprovado pelo usuário após explicação linha por linha.

- `sessao.ts`: constante `ERRO_CONEXAO`; `enviar` do `apiFetch` captura falha de rede e lança a mensagem legível (vale para todas as telas). Contador `versaoSessao` incrementado em `limparSessao` (login, troca de sessão, saída); `renovar` guarda a versão inicial e, se ela mudou ao receber a resposta, usa a sessão atual (`obterSessao() ?? encerrar()`) sem aplicar a resposta — impede que a resposta 400 de um refreshToken revogado apague a sessão nova e que Sair seja desfeito por uma renovação em andamento.
- `adminController.alterarSenha`: se o Firebase trocar a senha sem devolver sessão completa, responde 200 sem token e registra aviso (antes 502).
- `Perfil_gestor`: nesse caso exibe "Senha alterada com sucesso! Se for solicitado, entre novamente com a nova senha."

Testes: backend 78/78 (teste de sessão incompleta passou a exigir 200); frontend 28/28 com 3 novos (rede fora na chamada principal; troca de sessão durante renovação; Sair durante renovação). Mutação: removida a checagem de versão, os 2 testes de corrida falharam; código restaurado. Navegador: rede simulada fora na rota de senha → mensagem em português, sessão mantida; senha atual errada → 400, mensagem e permanência no Perfil. Corrida não reproduzível manualmente (milissegundos): coberta pelos testes. Troca real de senha continua pendente com o usuário.

## Registro GB-013 — merge da main

A `main` recebeu 8 commits do Yuan (PRs #1, #2 e #5: cidadão integrado, rate limit, hash/cifra de CPF, captcha, idempotência, `shared/`). Merge em `d7b350d`; conflito apenas em `frontend/cidadao/src/pages/ConfirmacaoProtocolo.tsx` (nós removemos `import React`; a main reescreveu o arquivo e também o removeu) — mantida a versão da main. `authMiddleware.ts` e `errorHandler.ts` mudaram na main e foram integrados automaticamente; o `errorHandler` passou a responder `{ sucesso, codigo, mensagem, erro }`, compatível com as telas (que leem `erro`).

Observações: `backend/package-lock.json` da main não registra `@falacidadao/shared` (o `npm install` acrescenta 9 linhas; não incluído no merge). Variáveis novas `CPF_PEPPER`, `CPF_CIPHER_KEY`, `CAPTCHA_SECRET_KEY`: opcionais em desenvolvimento, obrigatórias em produção. `seed.ts` não reflete mais a senha atual da conta de desenvolvimento (alterada pelo usuário no teste real do passo 3).

Testes: automatizados 95/28/8 e builds. Navegador: login com a senha nova → Home (perfil/dashboard 200); Perfil com senha atual errada → 400 e mensagem, permanece logado; rede simulada fora → mensagem em português; Sair do Sistema → `/login` sem sessão; Voltar → redirecionado a `/login`; URL direta `/relatorios-gestor` → `/login`; cidadão com CPF inválido → mensagem e nenhuma chamada à API. Registro com CPF válido não executado para não gravar demanda real.

## Registro GB-014 — P4: acesso administrativo fail-closed

Plano de integração P4–P17 mantido localmente (não versionado). Decisões do usuário: D7 (a) e D13 manter o sino.

Problema: `authMiddleware` assumia `tipo ?? 'secretaria'` e `setor ?? null`; os filtros usavam `user.tipo === 'secretaria' && user.setor`, então secretaria sem setor (ou cadastro sem tipo) via todos os setores; as checagens de detalhe/histórico liberavam quando faltava qualquer valor.

Alterações: `authMiddleware.montarUsuarioAdmin` (função pura) — tipo só `gestor`/`secretaria`, secretaria exige setor não vazio, nome/setor aparados; caso contrário 403 `E_ACESSO_NEGADO` "Cadastro administrativo incompleto". `adminDemandaService.podeAcessarSetor` — gestor tudo; secretaria só o próprio setor; demanda sem setor só gestor; usada em detalhe e histórico. Filtros da lista e do dashboard: `user.tipo !== 'gestor'`. `obterPerfil` devolve `nome`. Swagger do perfil com 401/403. Testes: `backend/test/middleware/acessoAdmin.test.ts` (9).

Verificação: backend 104/104, prefeitura 28/28. Mutação: reintroduzir `tipo || 'secretaria'` ou liberar demanda sem setor faz os testes falharem; código restaurado. Os testes do backend devem rodar a partir de `backend/` (carregam `.env`). Navegador (gestor real): perfil com `nome`; sem token 401; lista, dashboard, detalhe e histórico 200; as 5 telas abrem. Secretaria não testada por falta de conta: coberta pelos testes.

Efeito em produção: cadastros em `usuarios` sem `tipo` válido ou secretarias sem `setor` perdem acesso — conferir a coleção antes de publicar.

Encontrado no teste: `GET /api/admin/demandas?setor=Saúde` (setor fixo na tela de Demandas) responde 500 `FAILED_PRECONDITION: The query requires an index` — índice composto ausente (P8). Afeta toda listagem de secretaria (sempre filtrada por setor). A resposta 500 expõe a mensagem do Firestore e o link do console (P5).

## Registro GB-015 — P8: índices do Firestore

Problema: consultas admin que combinam igualdade (`setor`, `status`) com ordenação/intervalo em `data_criacao` respondiam 500 `FAILED_PRECONDITION` (índice composto ausente). Afetava toda listagem de secretaria e a tela de Demandas (`setor=Saúde` fixo).

Alterações: `backend/firestore.indexes.json` com 6 índices novos em `demandas` — `setor↑ data↓`, `status↑ data↓`, `setor↑ status↑ data↓` (lista mais recentes primeiro) e `setor↑ data↑`, `status↑ data↑`, `setor↑ status↑ data↑` (dashboard com período); mantido `cpf↑ data↓`. Criados `backend/firebase.json` (aponta o arquivo de índices) e `backend/.firebaserc` (projeto, conferido igual ao `.env`), necessários para `npm run deploy:indexes`.

Publicação: usuário fez `firebase login`; `npm --prefix backend run deploy:indexes` concluído. `firebase firestore:indexes` mostrou os 7 índices `CREATING` e, cerca de 10 minutos depois, `READY`. Achado: o índice do cidadão `cpf↑ data↓` também só foi criado neste deploy (a ADR 003 indicava execução) — avisar o Yuan.

Testes: antes de ficarem prontos, 500 (link do erro decodificado confirmou os mesmos campos declarados). Depois: lista por setor, status, setor+status, setor+período, status+período e dashboard com período e setor+período → 200; `setor=Saúde` → 200 com 0 itens. Navegador: tela de Demandas sem 500 na aba Rede, mas continua exibindo demandas fictícias (envelope não lido, setor fixo e falha silenciosa) — P11.

## Registro GB-016 — merge da main e CORS do painel

A `main` recebeu 21 commits do Yuan (upload de fotos, GPS, avisos, robustez, LGPD, cabeçalhos de segurança e CORS estrito). Merge sem conflitos; `firestore.indexes.json` passou a ter 8 índices (inclui `cpf_hash↑ data↓` do Yuan, publicado com `deploy:indexes`).

Problema: o CORS estrito (`backend/src/app.ts`) usa `ALLOWED_ORIGINS` ou, sem ela, a lista `localhost:5173`, `localhost:3000`, `127.0.0.1:5173`. O painel roda em `localhost:5174` e o navegador envia essa origem mesmo pelo proxy do Vite — o login da prefeitura seria recusado. Confirmado por leitura do código; a recusa de origem fora da lista foi reproduzida (origem desconhecida → 500).

Correção (autorizada pelo usuário após conversa com o Yuan): lista padrão inclui `localhost:5174` e `127.0.0.1:5174`. `backend/.env.example` documenta `ALLOWED_ORIGINS` (produção deve listar o endereço do cidadão e o do painel) e `CPF_PEPPER`, `CPF_CIPHER_KEY`, `CAPTCHA_SECRET_KEY` (obrigatórias em produção).

Testes: backend 107/107, prefeitura 28/28, cidadão 18/18, três builds. HTTP: origem 5174 e 5173 chegam ao controller (400 por corpo vazio); `http://site-malicioso.test` barrada. Navegador: login e as 5 telas, todas as chamadas 200; os 500 no histórico do console são anteriores aos índices ficarem prontos. Observação para o Yuan: origem recusada responde 500 (erro do callback de CORS), o esperado seria 403.

Lembrete: as telas de Demandas, Postagens, Relatórios, Perfil e partes da Home continuam com dados mockados (P9–P15).

## Registro GB-017 — P5: mensagens de erro e proteção do login

Reproduzido antes: login/recuperar sem JSON → 500 "Cannot destructure property 'email' of 'req.body'…"; JSON malformado → "Unexpected end of JSON input"; e-mail numérico chegava ao Firebase; 35 logins seguidos sem freio; erro do Firestore com link do console chegava ao navegador (GB-014).

Alterações: `errorHandler` — só `AppError` expõe a mensagem; demais erros respondem "Erro interno do servidor." (≥500) ou "Requisição inválida." (4xx); `detalhes` só de `AppError`; log mantém `err.message`. `authController.login` — `req.body ?? {}`, e-mail/senha precisam ser texto não vazio (400 sem chamar o Firebase); `TOO_MANY_ATTEMPTS` → 429. `recuperarSenha` — `req.body ?? {}`; e-mail removido do log. `authRoutes` — `limitadorIp` (30/min por IP, do Yuan) em `/login` e `/recuperar-senha`, não em `/renovar`; Swagger com 429. `authService` (prefeitura) — mensagem para 429.

Testes: backend 116/116 (`authSeguranca.test.ts` e errorHandler atualizado — o teste antigo exigia o vazamento), prefeitura 29/29, cidadão 18/18, build. Mutação: reverter a mensagem do errorHandler ou tirar o limitador do `/login` faz testes falharem.

Subagentes: Sonnet (API real, só e-mails inexistentes): corpos inválidos → 400 sem texto interno; JSON de 2 MB → 413 genérico; sem token/token inválido → 401; `X-Forwarded-For` forjado não contorna o limite; 429 com Retry-After após 30/min; `/renovar` não limitado; contador zerado ao final. Observado: o Firebase devolveu `TOO_MANY_ATTEMPTS` também para e-mail inexistente após tentativas acumuladas — o 429 não indica que a conta existe. Navegador (Opus): senha errada → "Credenciais inválidas"; login correto → Home.

Achados fora do P5 (Haiku, conferidos no código), para decisão/Yuan:
- Alta — `captchaGuard` aceita o token fixo `valid-test-captcha-token` em qualquer ambiente e desliga sem `CAPTCHA_SECRET_KEY`.
- Alta — upload lê o multipart inteiro na memória (`webReq.formData()`) antes de checar 10 MB.
- Alta (deploy) — sem `trust proxy`, atrás de proxy todos dividem o mesmo contador de 30/min; definir com o número real de proxies (não `true`).
- Média — limite por IP contornável com IPv6 /64 e não compartilhado entre instâncias.
- Média — `/recuperar-senha` responde 429 em `TOO_MANY_ATTEMPTS_TRY_LATER` (comportamento anterior).
- Baixa — `AppError` 500 "Configuração da API Key não encontrada." chega ao cliente; CORS recusado responde 500 (deveria ser 403); `authMiddleware` transforma falha do Firestore em 401 (desloga); fetch do login sem timeout.

## Registro GB-018 — P6: recuperar senha

Reproduzido antes, no navegador: e-mail inexistente → "E-mail de redefinição enviado com sucesso!" (nenhum e-mail enviado; contradiz a resposta genérica anti-enumeração do backend); rede fora → "Solicitação enviada! Verifique sua caixa de entrada."; 429 → "E-mail não encontrado ou erro no servidor.".

Rota (sem alteração): `backend/src/app.ts` monta `/api/auth`; `backend/src/routes/authRoutes.ts` registra `/recuperar-senha` com `limitadorIp`; `backend/src/controllers/authController.ts` → `recuperarSenha`.

Alterações (somente frontend): `authService.ts` — `enviar` movido para o módulo (recebe `request`) e reutilizado pelo login; nova `solicitarRecuperacaoSenha(email, request)` devolve a mensagem do backend só com `ok` + `sucesso: true` + `mensagem` texto; 400 "Informe um e-mail válido.", 429 espera, demais "Não foi possível enviar a solicitação."; rede → erro de conexão. `Recup_senha.tsx` — usa o serviço, ignora reenvio durante o carregamento, `role="alert"`/`role="status"`, sem textos fixos nem `console.error`.

Testes: prefeitura 35/35 (6 novos; 12 do login inalterados), tsc/lint/build limpos. Mutação: sucesso só por `response.ok` faz 2 testes falharem. Navegador: e-mail inexistente → frase genérica do backend; rede fora → erro de conexão; 429 → aguardar; e-mail sem @ → bloqueado pelo navegador sem chamada; Voltar → `/login`. Não testado com e-mail real (dispararia e-mail).

## Registro GB-019 — P7: contrato admin de demandas

Problemas: dashboard contava só grafias antigas (61 de 94 pendentes; as 33 `PENDENTE` do cidadão ficavam de fora); PATCH gravava status antigo ('Em execução') e aceitava qualquer texto; PATCH sem checagem de setor; histórico gravava o e-mail do gestor, exibido ao cidadão.

Alterações: novo `backend/src/utils/statusDemanda.ts` (`VARIACOES_STATUS` por status do contrato + `normalizarStatus` → canônico ou null), substitui `normalizarStatus` do controller e `obterVariacoesStatus` do repositório. Dashboard usa a tabela. Repositório: `paraAdminDemanda` único (status normalizado, `endereco`, `data_atualizacao`, sem CPF); filtro `in` pela tabela; atualização grava `data_atualizacao` e histórico com `acao/autor` + `titulo/descricao/autor_tipo: 'atendente'/autor_nome`. `editarDemanda`: `req.body ?? {}`, sem `descricao`, status inválido 400, setor vazio 400 (shortcut até a lista da triagem do Yuan), passa o usuário. `atualizarDemandaAdmin`: reaproveita `obterDemandaPorIdAdmin` (404/403), só gestor encaminha, histórico com `STATUS_LABEL` e `user.nome ?? 'Prefeitura'`, e-mail só no log. Lista com `?status` inválido → 400. `seed.ts`: lista de contas; existente é pulada; nova conta secretaria de Infraestrutura (credenciais no próprio seed). Triagem (`sugestaoSetorService`) não alterada: correção combinada com o Yuan.

Testes: backend 121/121 (2 testes antigos de status reescritos para o contrato; 5 de validação do PATCH). Sonnet com as duas contas: dashboard gestor 94/94 pendentes; lista sem grafia antiga e com endereço/data_atualizacao, sem CPF; `?status=Pendente` = `?status=PENDENTE`; `?status=abc` 400; secretaria vê só 11 de Infraestrutura mesmo com `?setor=Geral`; detalhe/histórico de Geral e sem setor 403; 8 PATCH inválidos recusados (400/403/404) e GET confirmou nada gravado; sem token 401. Não testado: PATCH válido (gravação, histórico e encaminhamento) — requer demanda de teste autorizada.

Frontend (verificado como secretaria): card "Total de demandas" da Home já mostra 11 (real, filtrado pelo backend); cabeçalho "Bem-vindo, Gestor! / Marcos Souza / Secretaria de Governo" e tela Demandas ("Demandas do setor: Saúde", lista #2024-…) continuam fictícios — a tela chama `?setor=Saúde`, recebe as demandas de Infraestrutura e descarta (P9/P11).

## Registro GB-020 — cabeçalho real e Demandas com dados reais (P9 parcial + P11 leitura)

Problema: cabeçalhos com nomes fixos ("Marcos Souza", "João da Silva", "Setor da Saúde"); tela de Demandas com 5 demandas inventadas, `setor=Saúde` fixo na chamada e resposta da API descartada (`Array.isArray` sobre o envelope).

Alterações: `RotaProtegida.tsx` guarda o perfil já buscado e repassa via `<Outlet context>`; exporta `usePerfil`, `descreverPerfil` e `PerfilAdmin`. Cabeçalho de Home, Demandas, Postagens, Relatórios e Perfil com `perfil.nome ?? perfil.email` e "Gestor geral"/"Setor de X"; Home "Bem-vindo, {nome}!". `Demandas_gestor.tsx` reescrita: tipo = resposta da API; lê `corpo.dados`; secretaria não envia setor (backend força); filtro de setor só para gestor (shortcut: setores das páginas carregadas até a lista oficial da triagem); status do contrato com `STATUS_LABEL` (import de `shared/`); "Carregar mais" por `proximoUltimoId`; busca e ordenação locais; detalhe com endereço, "Abrir no mapa", foto só http(s), histórico real (titulo/acao, autor_nome/autor); estados de carregando, erro com "Tentar novamente", vazio; botões Alterar status/Concluir/Encaminhar desabilitados até o P12; "Editar", "Aprovar", prioridade, prazo, responsável, categoria e comentários removidos (D2, D3, D4).

Correções após revisão (Haiku): datas do filtro no horário local convertidas para UTC (antes `T23:59:59Z` cortava às 20:59 de Brasília); numeração de buscas descarta respostas antigas (sucesso, erro e fim de carregamento); troca de filtro limpa lista, seleção e cursor; "Tentar novamente" repete a página que falhou; histórico com falha mostra mensagem própria; cartões acessíveis por teclado, rótulos com `htmlFor`, `aria-expanded` no botão Filtros.

Testes: build/tsc/lint limpos; prefeitura 35/35; backend 121/121. Sonnet (API): protocolos e quantidades esperados por conta conferidos na tela. Navegador — secretaria: cabeçalho e título de Infraestrutura, 11 demandas, chamada sem `setor=`, sem filtro de setor. Gestor: "Bem-vindo, Administrador Geral!", 20 + "Carregar mais" (40 sem repetição), setor Infraestrutura → 11, "Em análise" → vazio, busca por protocolo, fuso (17/11 → 20 itens incluindo 2026000097 de 21:01), corrida (resposta atrasada de "Em análise" descartada), rede fora (lista limpa, sem "Carregar mais", retry recupera), Enter seleciona cartão e carrega histórico.

Limites: busca, "mais antigos", contador e opções de setor consideram só o carregado; fotos gravadas apontam para `/api/upload/foto/...` (rota inexistente; dados de teste do Yuan) e aparecem quebradas; sino "3", Home (cards com fallback 128/34/72/22, tabela e gráficos), Postagens, Relatórios e campos do Perfil seguem fictícios (P10, P13, P14, P15). Cursor de demanda apagada repete a 1ª página (backend; sem exclusão de demandas hoje).

## Registro GB-021 — Home real, ações da demanda e foto

Pedido do usuário: Home ainda mockada (gráficos, por setor, por status, recentes); foto não aparece; ações (status, concluir, encaminhar) não funcionam. O usuário havia trocado `?? 128/?? 34` por `?? 0` na Home; o estado inicial seguia 128/34/72/22.

Foto (diagnóstico): só o endereço fica no Firestore; o arquivo fica no disco do servidor que recebeu o upload. 32 de 35 apontam para `GET /api/upload/foto/...`, rota existente só na branch `feat/fluxo-registro-seguro-mobile` (Yuan), com arquivos na pasta `uploads` da máquina dele; 1 para `/uploads/...` ausente aqui; 2 inválidos. Painel: `onError` exibe "Foto indisponível no servidor no momento." Pendência do Yuan: integrar a branch e usar armazenamento compartilhado (ex.: Firebase Storage).

Backend: `dashboard` devolve `canceladas` e `porSetor` (função `contarPorSetor`, testada; shortcut: `select('setor')` lê 1 documento por demanda — trocar por count() por setor com a lista oficial). Swagger atualizado.

Home (`Home_gestor.tsx` reescrita): estado `null` → cards "—" enquanto carrega e em erro (com "Tentar novamente"); rosca e legenda por status (5 do contrato) e por setor (só gestor) calculadas dos dados; card de bairros removido (M01/T03); filtro de setor só gestor com setores reais; datas local→UTC; recentes via API (5/10/20), colunas reais, botão abrir → `/demandas-gestor?id=`; descarte de respostas antigas.

Demandas: abre por `?id=` (403 → "Você não tem acesso a esta demanda."; URL limpa); setores do filtro e de "Encaminhar" vindos do dashboard; ações com confirmação, PATCH, recarga da demanda e do histórico, erros do backend exibidos, botões travados durante o salvamento; "Encaminhar" só para gestor; "Concluir" desabilitado se já concluída.

Testes: backend 123/123, prefeitura 35/35, cidadão 18/18, tsc/lint/build limpos. Sonnet (API): total/status/canceladas/porSetor = contagem real para gestor (94; Geral 77, Infraestrutura 11, Iluminação Pública 3, Sem setor 3), filtro de setor, período 17/11 (20) e secretaria (11, filtro de outro setor ignorado); 403 em demanda de Geral; dashboard ~0,3 s. Navegador: Home gestor e secretaria com números corretos, "—" durante a carga e com rede fora, filtro Infraestrutura, abrir 2026000137 pela Home, foto indisponível. Gravação autorizada na 2026000097: gestor → Em análise; secretaria → Em andamento; secretaria em demanda de Geral → 403 e aviso; gestor → Concluída → Pendente. Estado final PENDENTE/Infraestrutura; histórico com 4 entradas novas, todas com nome, nenhuma com e-mail. "Encaminhar" não executado (mudaria o setor).

Revisão Haiku (pendente de aprovação): troca de seleção durante o salvamento volta para a demanda salva; falha no recarregamento após PATCH aparece como falha do salvamento; trocar "5/10/20 recentes" refaz o dashboard; contador "Total de N" conta só carregados; legenda pode não somar 100% com status desconhecido; subtítulo "Todos os setores" com filtro aplicado; setor sem limite de tamanho; acessibilidade de busca/ordenar/th.

## Próxima parte sugerida — ainda sem implementação

Parte 3B: proteger as páginas administrativas e verificar a sessão antes de exibi-las. Motivo reproduzido: Voltar e URL direta reabrem telas após Sair. Apresentar código atual/proposto e explicar a consulta ao backend antes de implementar; não confundir apenas a existência de uma chave token com autorização válida.

Decisão recebida: o usuário escolheu sessão com renovação automática. A [proposta 3B.1](PROPOSTA_3B_1_RENOVACAO.md) foi aprovada e aplicada; o [relatório GB-007](ENTREGA_3B_1_RENOVACAO.md) registra código, fluxo e testes. O login agora fornece refreshToken/expiresIn, e POST /api/auth/renovar foi validado com Firebase real. Nenhuma dependência foi atualizada. Próximo recorte 3B.2: apresentar antes/depois da integração no frontend, persistência conforme checkbox, renovação, saída e proteção por URL; aguardar revisão antes de aplicar. Isolamento por setor permanece uma pendência específica de autorização.

Há também dois bloqueios anteriores do build da prefeitura em `Perfil_gestor.tsx` (`setMatricula` e `setSetor` não utilizados). Sua correção mínima deve ser apresentada e autorizada como preparação, sem refatorar o Perfil.
