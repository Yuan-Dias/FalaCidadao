# Proposta 3B.1 — contrato de renovação da sessão

Estado: proposta aprovada pelo usuário e aplicada em 10/11/2026. O texto e os trechos abaixo preservam a explicação apresentada antes de editar. Resultados e limites da entrega estão em [ENTREGA_3B_1_RENOVACAO.md](ENTREGA_3B_1_RENOVACAO.md). Esta etapa prepara o backend; não conclui Lembrar de mim nem protege as páginas React sozinha.

## Problema e fluxo

O login recebe `idToken`, `refreshToken` e `expiresIn` do Firebase, mas devolve somente o primeiro. `authRoutes.ts` registra apenas login e recuperação de senha. Não foi encontrada rota equivalente de renovação. Preservar somente um ID token no navegador não permite renová-lo depois de expirar.

Fluxo atual: Login → POST /api/auth/login → Firebase Auth → somente token → consulta de perfil → armazenamento sempre localStorage.

Fluxo proposto neste recorte: login devolve token, refreshToken e expiresIn; POST /api/auth/renovar recebe refreshToken → controller valida entrada → service consulta Secure Token do Firebase → valida a resposta → devolve os novos dados. Nenhuma senha é armazenada nem reenviada na renovação. Nenhuma coleção do Firestore é criada ou alterada.

A próxima parte conectará esses dados ao frontend: marcado persiste a sessão; desmarcado limita o armazenamento à sessão da aba. A renovação será usada nos dois modos durante a sessão válida. Páginas só serão liberadas após consultar o perfil administrativo. 401/403 e falha de rede terão tratamentos diferentes; não haverá repetição infinita de requisições.

Para manter o fluxo REST e a persistência por aba já discutidos, a proposta posterior de frontend guardará os tokens em sessionStorage ou localStorage, conforme o checkbox. Isso não guarda a senha, mas o refreshToken é uma credencial sensível acessível ao JavaScript da aplicação. Uma vulnerabilidade de execução de scripts poderia expô-lo; persistência local não é uma garantia de segurança. Este recorte de backend ainda não grava essas credenciais no navegador.

## Contratos propostos

| Ação | Entrada | Sucesso | Erros |
| --- | --- | --- | --- |
| POST /api/auth/login | JSON {email, senha}, sem mudança | 200 {sucesso:true, token, refreshToken, expiresIn}; expiresIn numérico em segundos | Mantém erros existentes; 502 se Firebase retornar credenciais incompletas/inválidas |
| POST /api/auth/renovar | JSON {refreshToken} | 200 {sucesso:true, token, refreshToken, expiresIn} | 400 entrada ausente/inválida; 401 renovação recusada; 429 limite; 500 configuração ausente; 502 resposta inesperada; 503 conexão/tempo esgotado |

Os erros seguem o errorHandler existente: {sucesso:false, erro}. Respostas de autenticação recebem Cache-Control: no-store. O backend não registra corpo, tokens ou senha nos novos caminhos.

A renovação não exige ID token válido: ele pode estar expirado. A credencial exigida é o refreshToken, validado pelo Firebase. Obter um ID token não concede perfil administrativo: /api/admin continua passando pelo authMiddleware e pela consulta da coleção usuarios. Isolamento por setor continua sendo uma correção separada; não declarar a API inteira validada por esta mudança.

## Código anterior e proposto

### 1. Modelo novo — backend/src/models/sessaoModel.ts

Antes: não existe modelo de resposta de sessão com renovação.

Depois, arquivo completo proposto:

```ts
export interface CredenciaisSessao {
    token: string;
    refreshToken: string;
    expiresIn: number;
}
```

Esse modelo descreve a resposta HTTP, não um documento para persistir no Firestore. expiresIn é uma duração fornecida pelo Firebase, não um prazo de sessão inventado pelo projeto.

### 2. Serviço novo — backend/src/services/sessaoService.ts

Antes: não há chamada ao serviço de renovação do Firebase.

Depois, arquivo completo proposto:

```ts
import type { CredenciaisSessao } from '../models/sessaoModel.js';
import { AppError } from '../utils/AppError.js';

const isObject = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

export const validarCredenciaisSessao = (
    token: unknown,
    refreshToken: unknown,
    expiresIn: unknown
): CredenciaisSessao => {
    const segundos = typeof expiresIn === 'string' || typeof expiresIn === 'number'
        ? Number(expiresIn)
        : NaN;

    if (
        typeof token !== 'string' || !token.trim() ||
        typeof refreshToken !== 'string' || !refreshToken.trim() ||
        !Number.isFinite(segundos) || segundos <= 0
    ) {
        throw new AppError('O serviço de autenticação retornou uma sessão inválida.', 502);
    }

    return { token, refreshToken, expiresIn: segundos };
};

export const renovarSessaoFirebase = async (
    refreshToken: string
): Promise<CredenciaisSessao> => {
    const apiKey = process.env.FIREBASE_API_KEY;
    if (!apiKey) {
        throw new AppError('Configuração da API Key não encontrada.', 500);
    }

    let response: Response;
    try {
        response = await fetch(
            `https://securetoken.googleapis.com/v1/token?key=${encodeURIComponent(apiKey)}`,
            {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: new URLSearchParams({
                    grant_type: 'refresh_token',
                    refresh_token: refreshToken
                }).toString(),
                signal: AbortSignal.timeout(10000)
            }
        );
    } catch {
        throw new AppError('Não foi possível conectar ao serviço de autenticação. Tente novamente.', 503);
    }

    const data: unknown = await response.json().catch(() => null);
    if (!isObject(data)) {
        throw new AppError('O serviço de autenticação retornou uma resposta inválida.', 502);
    }

    if (!response.ok) {
        const codigo = isObject(data.error) && typeof data.error.message === 'string'
            ? data.error.message
            : '';

        if (response.status === 429 || codigo === 'TOO_MANY_ATTEMPTS_TRY_LATER') {
            throw new AppError('Muitas tentativas de renovação. Tente novamente mais tarde.', 429);
        }

        if ([
            'TOKEN_EXPIRED',
            'USER_DISABLED',
            'USER_NOT_FOUND',
            'INVALID_REFRESH_TOKEN',
            'PROJECT_NUMBER_MISMATCH'
        ].includes(codigo)) {
            throw new AppError('Sua sessão não pode ser renovada. Faça login novamente.', 401);
        }

        throw new AppError('O serviço de autenticação não conseguiu renovar a sessão.', 502);
    }

    return validarCredenciaisSessao(
        data.id_token,
        data.refresh_token,
        data.expires_in
    );
};
```

Explicação: isObject limita a leitura a objetos JSON; validarCredenciaisSessao evita sucesso sem credenciais completas. renovarSessaoFirebase envia o formulário no contrato oficial, estabelece limite técnico de dez segundos para a chamada externa e converte erros conhecidos para o contrato HTTP do projeto. Falha de rede não vira sessão inválida: terá mensagem de indisponibilidade. A resposta pode trazer o mesmo refreshToken ou outro; o frontend deverá conservar o recebido. Nenhum erro bruto do provedor é enviado ao usuário nem contém a URL com a chave.

### 3. Controller — backend/src/controllers/authController.ts

Adicionar import:

```ts
import { renovarSessaoFirebase, validarCredenciaisSessao } from '../services/sessaoService.js';
```

Antes, resposta bem-sucedida de login:

```ts
res.status(200).json({ sucesso: true, token: data.idToken });
```

Depois, substituição proposta desse trecho:

```ts
const sessao = validarCredenciaisSessao(
    data.idToken,
    data.refreshToken,
    data.expiresIn
);
res.setHeader('Cache-Control', 'no-store');
res.status(200).json({ sucesso: true, ...sessao });
```

O campo token é preservado para o frontend atual; os dois novos campos acrescentam a capacidade de renovação. A consulta de perfil já feita pelo login continua existindo. O caso de teste anterior que simula apenas idToken deverá passar a simular a resposta real completa do Firebase.

Função nova completa proposta:

```ts
export const renovarSessao = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    res.setHeader('Cache-Control', 'no-store');

    try {
        const refreshToken: unknown = req.body?.refreshToken;
        if (typeof refreshToken !== 'string' || !refreshToken.trim()) {
            throw new AppError('Credencial de renovação é obrigatória.', 400);
        }

        const sessao = await renovarSessaoFirebase(refreshToken);
        res.status(200).json({ sucesso: true, ...sessao });
    } catch (error) {
        next(error);
    }
};
```

O controller valida a entrada, chama o serviço e formata a resposta. O errorHandler existente recebe os erros via next. A senha não faz parte dessa requisição.

### 4. Rota — backend/src/routes/authRoutes.ts

Antes:

```ts
import { login, recuperarSenha } from '../controllers/authController.js';
```

Depois:

```ts
import { login, recuperarSenha, renovarSessao } from '../controllers/authController.js';
```

Adicionar a rota com documentação Swagger:

```ts
/**
 * @swagger
 * /api/auth/renovar:
 *   post:
 *     summary: Renova o token usando a credencial de renovação do Firebase
 *     tags: [Autenticação]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [refreshToken]
 *             properties:
 *               refreshToken:
 *                 type: string
 *                 description: Credencial sensível; não registrar em logs
 *     responses:
 *       200:
 *         description: Sessão renovada
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               required: [sucesso, token, refreshToken, expiresIn]
 *               properties:
 *                 sucesso:
 *                   type: boolean
 *                 token:
 *                   type: string
 *                 refreshToken:
 *                   type: string
 *                 expiresIn:
 *                   type: number
 *                   description: Validade do token em segundos
 *       400:
 *         description: Credencial ausente ou com tipo inválido
 *       401:
 *         description: Credencial recusada; novo login necessário
 *       429:
 *         description: Limite de tentativas do provedor
 *       500:
 *         description: Configuração ausente
 *       502:
 *         description: Resposta inesperada do provedor
 *       503:
 *         description: Provedor indisponível ou tempo esgotado
 */
router.post('/renovar', renovarSessao);
```

Atualizar também a descrição Swagger da resposta 200 do login para conter os mesmos quatro campos. Não alterar app.ts: o prefixo /api/auth já está registrado.

## Verificação prevista após aprovação

- Testes do normalizador: campos presentes/ausentes, valores de duração inválidos e conversão de segundos.
- Testes do serviço com respostas externas simuladas somente nos testes: sucesso, credencial recusada, conta desabilitada, projeto diferente, limite, indisponibilidade, JSON inválido e resposta incompleta.
- Testes do controller: entrada inválida não chama Firebase; resposta tem contrato e no-store.
- Atualizar o teste de sucesso de login existente e executar build/testes do backend.
- Teste HTTP real de login/renovação/perfil com a conta já autorizada, sem registrar tokens nos arquivos ou saídas. A renovação pode ser solicitada sem esperar uma hora; isso testa o serviço real, mas não comprova expiração automática no navegador.
- Abrir o navegador e repetir login e saída existentes para verificar regressão. Nesta parte, o navegador ainda não renova automaticamente: a integração e o teste de expiração controlada pertencem ao recorte seguinte.
- Repetir verificações de recusa dos endpoints administrativos sem token. Não alterar permissões por setor sem apresentar a regra e o código específico.

Na apresentação original, nenhum teste havia sido executado nem arquivo da aplicação alterado. Após autorização, a proposta foi implementada e verificada conforme o relatório da entrega. L03/G04 continuam parciais.

Fonte oficial consultada: https://firebase.google.com/docs/reference/rest/auth#section-refresh-token
