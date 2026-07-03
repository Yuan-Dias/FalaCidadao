import type { Request, Response } from 'express';
import { db, auth } from '../config/firebase.js';

/**
 * Retorna dados consolidados para o dashboard.
 * Se o usuário for de uma secretaria, filtra apenas demandas do seu setor.
 */
export const dashboard = async (req: Request, res: Response): Promise<void> => {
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
        console.error('Erro no dashboard:', error);
        res.status(500).json({ erro: 'Erro ao carregar dashboard.' });
    }
};

/**
 * Retorna o perfil do administrador logado.
 */
export const obterPerfil = async (req: Request, res: Response): Promise<void> => {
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
        res.status(500).json({ erro: 'Erro ao recuperar perfil.' });
    }
};

/**
 * Altera a senha do administrador.
 * Requer a senha atual e a nova senha.
 * Utiliza a API REST do Firebase Auth para reautenticar e trocar a senha.
 */
export const alterarSenha = async (req: Request, res: Response): Promise<void> => {
    try {
        const { senhaAtual, novaSenha } = req.body;
        if (!senhaAtual || !novaSenha) {
            res.status(400).json({ erro: 'Senha atual e nova senha são obrigatórias.' });
            return;
        }

        const email = (req as any).user.email;
        const apiKey = process.env.FIREBASE_API_KEY;
        if (!apiKey) {
            res.status(500).json({ erro: 'Configuração da API Key não encontrada.' });
            return;
        }

        // 1. Reautenticar para verificar a senha atual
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
            res.status(401).json({ erro: 'Senha atual incorreta.' });
            return;
        }

        // 2. Atualizar a senha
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
            res.status(400).json({ erro: 'Erro ao alterar senha. Tente uma senha mais forte.' });
            return;
        }

        res.json({ sucesso: true, mensagem: 'Senha alterada com sucesso.' });
    } catch (error) {
        console.error('Erro ao alterar senha:', error);
        res.status(500).json({ erro: 'Erro interno.' });
    }
};