import type { Request, Response } from 'express';
import { auth } from '../config/firebase.js';

export const login = async (req: Request, res: Response): Promise<void> => {
    try {
        const { email, senha } = req.body;
        if (!email || !senha) {
            res.status(400).json({ erro: 'E-mail e senha são obrigatórios.' });
            return;
        }

        // Autentica usando Firebase Auth REST API (ou poderia usar signInWithEmailAndPassword do SDK client,
        // mas aqui usamos o Admin SDK para criar um custom token).
        // Como estamos no backend, o ideal é usar a Firebase Auth REST API para validar credenciais.
        // Vou mostrar uma alternativa: criar um custom token com Admin SDK.
        // Porém, o Admin SDK não tem signInWithEmailAndPassword.
        // Recomendo usar a REST API: https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=[API_KEY]

        const apiKey = process.env.FIREBASE_API_KEY; // adicione ao .env
        const response = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${apiKey}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password: senha, returnSecureToken: true })
        });

        const data = await response.json();
        if (data.error) {
            res.status(401).json({ erro: 'Credenciais inválidas.' });
            return;
        }

        res.status(200).json({ sucesso: true, token: data.idToken });
    } catch (error) {
        console.error('Erro no login:', error);
        res.status(500).json({ erro: 'Erro interno no servidor.' });
    }
};