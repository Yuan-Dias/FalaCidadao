import type { Request, Response, NextFunction } from 'express';
import {auth, db} from '../config/firebase.js';

export const authMiddleware = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
        res.status(401).json({ erro: 'Token de autenticação não fornecido.' });
        return;
    }

    const token = header.split('Bearer ')[1];
    if (!token) {
        res.status(401).json({ erro: 'Token malformado.' });
        return;
    }

    try {
        const decodedToken = await auth.verifyIdToken(token);
        const email = decodedToken.email;

        if (!email) {
            res.status(401).json({ erro: 'Token não contém e-mail.' });
            return;
        }

        const userSnapshot = await db.collection('usuarios').where('email', '==', email).limit(1).get();
        if (userSnapshot.empty) {
            res.status(403).json({ erro: 'Usuário não autorizado.' });
            return;
        }

        const userDoc = userSnapshot.docs[0];
        if (!userDoc) {
            res.status(500).json({ erro: 'Erro ao recuperar dados do usuário.' });
            return;
        }

        const userData = userDoc.data();
        if (!userData) {
            res.status(500).json({ erro: 'Dados do usuário inválidos.' });
            return;
        }

        (req as any).user = {
            uid: decodedToken.uid,
            email,
            setor: userData.setor ?? null,
            tipo: userData.tipo ?? 'secretaria'
        };
        next();
    } catch (error) {
        res.status(401).json({ erro: 'Token inválido ou expirado.' });
    }
};