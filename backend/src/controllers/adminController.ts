import type { Request, Response, NextFunction } from 'express';
import { db, getIdentityToolkitBaseUrl, isEmulatorMode } from '../config/firebase.js';
import logger from '../utils/logger.js';
import { AppError } from '../utils/AppError.js';
import { validarCredenciaisSessao } from '../services/sessaoService.js';
import { VARIACOES_STATUS, normalizarStatus } from '../utils/statusDemanda.js';

/** Conta valores por rótulo; vazio entra com o rótulo dado ("Sem setor", "Não informado"). */
export const contarPor = (valores: Array<string | null | undefined>, rotuloVazio: string): Record<string, number> => {
    const contagem = new Map<string, number>(); // Map: nenhum nome de bairro colide com propriedades internas do objeto
    for (const v of valores) {
        const chave = v || rotuloVazio;
        contagem.set(chave, (contagem.get(chave) ?? 0) + 1);
    }
    return Object.fromEntries(contagem);
};

/** Conta demandas por setor; demanda sem setor entra como "Sem setor". */
export const contarPorSetor = (setores: Array<string | null | undefined>) => contarPor(setores, 'Sem setor');

export const dashboard = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
        const user = (req as any).user;
        const setorQuery = req.query.setor;
        const dataInicio = req.query.dataInicio;
        const dataFim = req.query.dataFim;
        const bairroFiltro = typeof req.query.bairro === 'string' ? req.query.bairro.trim() : '';

        let query: FirebaseFirestore.Query = db.collection('demandas');
        if (user.tipo !== 'gestor') {
            query = query.where('setor', '==', user.setor);
        } else if (typeof setorQuery === 'string' && setorQuery !== 'Todos' && setorQuery.trim() !== '') {
            query = query.where('setor', '==', setorQuery.trim());
        }

        if (typeof dataInicio === 'string' && dataInicio.trim() !== '') {
            query = query.where('data_criacao', '>=', dataInicio.trim());
        }
        if (typeof dataFim === 'string' && dataFim.trim() !== '') {
            query = query.where('data_criacao', '<=', dataFim.trim());
        }

        // shortcut: lê setor/bairro/status de cada demanda do filtro (1 leitura por documento) para os gráficos
        // por setor e bairro; trocar por count() por grupo quando o volume crescer.
        const [resumoSnap, contagens] = await Promise.all([
            query.select('setor', 'bairro', 'status').get(),
            // Sem filtro de bairro: as agregações nativas de sempre (aceitam status canônicos e legados).
            bairroFiltro
                ? null
                : Promise.all([
                      query.count().get(),
                      query.where('status', 'in', VARIACOES_STATUS.PENDENTE).count().get(),
                      query.where('status', 'in', VARIACOES_STATUS.EM_ANALISE).count().get(),
                      query.where('status', 'in', VARIACOES_STATUS.EM_ANDAMENTO).count().get(),
                      query.where('status', 'in', VARIACOES_STATUS.CONCLUIDA).count().get(),
                      query.where('status', 'in', VARIACOES_STATUS.CANCELADA).count().get(),
                  ]),
        ]);

        // Com filtro de bairro, separa na memória: evita um índice composto para cada combinação de filtros.
        const docs = bairroFiltro ? resumoSnap.docs.filter((d) => d.get('bairro') === bairroFiltro) : resumoSnap.docs;
        let total: number, pendentes: number, emAnalise: number, emExecucao: number, resolvidas: number, canceladas: number;
        if (contagens) {
            [total, pendentes, emAnalise, emExecucao, resolvidas, canceladas] = contagens.map((c) => c.data().count);
        } else {
            const porStatus = contarPor(docs.map((d) => normalizarStatus(String(d.get('status') ?? ''))), 'OUTRO');
            total = docs.length;
            pendentes = porStatus.PENDENTE ?? 0;
            emAnalise = porStatus.EM_ANALISE ?? 0;
            emExecucao = porStatus.EM_ANDAMENTO ?? 0;
            resolvidas = porStatus.CONCLUIDA ?? 0;
            canceladas = porStatus.CANCELADA ?? 0;
        }
        const porSetor = contarPorSetor(docs.map((d) => d.get('setor')));
        const porBairro = contarPor(docs.map((d) => d.get('bairro')), 'Não informado');

        res.json({
            sucesso: true,
            totalDemandas: total,
            pendentes,
            emAndamento: emExecucao,
            resolvidas,
            dados: {
                total,
                totalDemandas: total,
                pendentes,
                emAnalise,
                emExecucao,
                emAndamento: emExecucao,
                resolvidas,
                canceladas,
                porSetor,
                porBairro,
            }
        });
    } catch (error) {
        logger.error('Erro no dashboard:', error);
        next(error);
    }
};

export const obterPerfil = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
        const user = (req as any).user;
        res.json({
            sucesso: true,
            dados: {
                uid: user.uid,
                email: user.email,
                nome: user.nome,
                setor: user.setor,
                tipo: user.tipo
            }
        });
    } catch (error) {
        logger.error('Erro ao recuperar perfil:', error);
        next(error);
    }
};

export const alterarSenha = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    res.setHeader('Cache-Control', 'no-store');
    try {
        const { senhaAtual, novaSenha } = req.body ?? {};
        if (typeof senhaAtual !== 'string' || !senhaAtual || typeof novaSenha !== 'string' || !novaSenha) {
            throw new AppError('Senha atual e nova senha são obrigatórias.', 400);
        }

        const email = (req as any).user.email;
        const apiKey = process.env.FIREBASE_API_KEY || (isEmulatorMode ? 'fake-emulator-api-key' : undefined);
        if (!apiKey) {
            throw new AppError('Configuração da API Key não encontrada.', 500);
        }

        const authBaseUrl = getIdentityToolkitBaseUrl();
        const signInResponse = await fetch(
            `${authBaseUrl}/v1/accounts:signInWithPassword?key=${apiKey}`,
            {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password: senhaAtual, returnSecureToken: false })
            }
        );
        const signInData = await signInResponse.json();
        if (signInData.error) {
            const codigo = String(signInData.error.message ?? '');
            if (codigo.startsWith('TOO_MANY_ATTEMPTS')) {
                throw new AppError('Muitas tentativas. Aguarde alguns minutos e tente novamente.', 429);
            }
            // 400, não 401: o token do gestor é válido; 401 faria o frontend encerrar a sessão.
            throw new AppError('Senha atual incorreta.', 400);
        }

        const updateResponse = await fetch(
            `${authBaseUrl}/v1/accounts:update?key=${apiKey}`,
            {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    idToken: signInData.idToken,
                    password: novaSenha,
                    returnSecureToken: true
                })
            }
        );
        const updateData = await updateResponse.json();
        if (updateData.error) {
            if (String(updateData.error.message ?? '').startsWith('WEAK_PASSWORD')) {
                throw new AppError('A nova senha é fraca. Use pelo menos 6 caracteres.', 400);
            }
            throw new AppError('Não foi possível alterar a senha. Tente novamente.', 502);
        }

        // Trocar a senha invalida o refreshToken antigo no Firebase; devolvemos uma sessão nova.
        // Neste ponto a senha JÁ foi trocada; uma sessão incompleta não pode virar erro.
        let sessao = {};
        try {
            sessao = validarCredenciaisSessao(updateData.idToken, updateData.refreshToken, updateData.expiresIn);
        } catch {
            logger.warn('Senha alterada, mas o provedor não devolveu uma sessão completa.');
        }
        res.json({ sucesso: true, mensagem: 'Senha alterada com sucesso.', ...sessao });
    } catch (error) {
        logger.error('Erro ao alterar senha:', error);
        next(error);
    }
};
