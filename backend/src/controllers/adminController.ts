import type { Request, Response, NextFunction } from 'express';
import { db } from '../config/firebase.js';
import logger from '../utils/logger.js';
import { AppError } from '../utils/AppError.js';

export const dashboard = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
        const user = (req as any).user;
        let query: FirebaseFirestore.Query = db.collection('demandas');
        if (user.tipo === 'secretaria' && user.setor) {
            query = query.where('setor', '==', user.setor);
        }

        const snapshot = await query.get();
        let total = 0, pendentes = 0, emAnalise = 0, emExecucao = 0, resolvidas = 0;

        snapshot.forEach(doc => {
            total++;
            const status = doc.data().status;
            if (status === 'Pendente') pendentes++;
            else if (status === 'Em análise') emAnalise++;
            else if (status === 'Em execução') emExecucao++;
            else if (status === 'Resolvido') resolvidas++;
        });

        res.json({
            sucesso: true,
            dados: { total, pendentes, emAnalise, emExecucao, resolvidas }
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
    try {
        const { senhaAtual, novaSenha } = req.body;
        if (!senhaAtual || !novaSenha) {
            throw new AppError('Senha atual e nova senha são obrigatórias.', 400);
        }

        const email = (req as any).user.email;
        const apiKey = process.env.FIREBASE_API_KEY;
        if (!apiKey) {
            throw new AppError('Configuração da API Key não encontrada.', 500);
        }

        const signInResponse = await fetch(
            `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${apiKey}`,
            {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password: senhaAtual, returnSecureToken: false })
            }
        );
        const signInData = await signInResponse.json();
        if (signInData.error) {
            throw new AppError('Senha atual incorreta.', 401);
        }

        const updateResponse = await fetch(
            `https://identitytoolkit.googleapis.com/v1/accounts:update?key=${apiKey}`,
            {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    idToken: signInData.idToken,
                    password: novaSenha,
                    returnSecureToken: false
                })
            }
        );
        const updateData = await updateResponse.json();
        if (updateData.error) {
            throw new AppError('Erro ao alterar senha. Tente uma senha mais forte.', 400);
        }

        res.json({ sucesso: true, mensagem: 'Senha alterada com sucesso.' });
    } catch (error) {
        logger.error('Erro ao alterar senha:', error);
        next(error);
    }
};