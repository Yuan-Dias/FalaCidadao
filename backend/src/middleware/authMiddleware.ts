import type { Request, Response, NextFunction } from 'express';
import { auth, db } from '../config/firebase.js';
import { ERROS } from '@falacidadao/shared';

export interface UsuarioAutenticado {
    uid: string;
    email: string;
    nome: string | null;
    setor: string | null;
    tipo: 'gestor' | 'secretaria';
}

/** Monta o usuário da requisição. null = cadastro que não pode receber acesso (na dúvida, nega). */
export const montarUsuarioAdmin = (
    uid: string,
    email: string,
    dados: Record<string, unknown>
): UsuarioAutenticado | null => {
    const tipo = dados.tipo;
    if (tipo !== 'gestor' && tipo !== 'secretaria') return null;

    const setor = typeof dados.setor === 'string' && dados.setor.trim() ? dados.setor.trim() : null;
    if (tipo === 'secretaria' && !setor) return null;

    const nome = typeof dados.nome === 'string' && dados.nome.trim() ? dados.nome.trim() : null;
    return { uid, email, nome, setor, tipo };
};

export const authMiddleware = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
        res.status(401).json({
            sucesso: false,
            codigo: ERROS.E_NAO_AUTORIZADO.codigo,
            mensagem: 'Token de autenticação não fornecido.',
            erro: 'Token de autenticação não fornecido.'
        });
        return;
    }

    const token = header.split('Bearer ')[1];
    if (!token) {
        res.status(401).json({
            sucesso: false,
            codigo: ERROS.E_NAO_AUTORIZADO.codigo,
            mensagem: 'Token malformado.',
            erro: 'Token malformado.'
        });
        return;
    }

    try {
        const decodedToken = await auth.verifyIdToken(token);
        const email = decodedToken.email;

        if (!email) {
            res.status(401).json({
                sucesso: false,
                codigo: ERROS.E_NAO_AUTORIZADO.codigo,
                mensagem: 'Token não contém e-mail.',
                erro: 'Token não contém e-mail.'
            });
            return;
        }

        const userSnapshot = await db.collection('usuarios').where('email', '==', email).limit(1).get();
        if (userSnapshot.empty) {
            res.status(403).json({
                sucesso: false,
                codigo: 'E_ACESSO_NEGADO',
                mensagem: 'Usuário não autorizado.',
                erro: 'Usuário não autorizado.'
            });
            return;
        }

        const userDoc = userSnapshot.docs[0];
        if (!userDoc) {
            res.status(500).json({
                sucesso: false,
                codigo: ERROS.E_INTERNO.codigo,
                mensagem: 'Erro ao recuperar dados do usuário.',
                erro: 'Erro ao recuperar dados do usuário.'
            });
            return;
        }

        const userData = userDoc.data();
        if (!userData) {
            res.status(500).json({
                sucesso: false,
                codigo: ERROS.E_INTERNO.codigo,
                mensagem: 'Dados do usuário inválidos.',
                erro: 'Dados do usuário inválidos.'
            });
            return;
        }

        const usuario = montarUsuarioAdmin(decodedToken.uid, email, userData);
        if (!usuario) {
            res.status(403).json({
                sucesso: false,
                codigo: 'E_ACESSO_NEGADO',
                mensagem: 'Cadastro administrativo incompleto. Procure o administrador do sistema.',
                erro: 'Cadastro administrativo incompleto. Procure o administrador do sistema.'
            });
            return;
        }
        (req as any).user = usuario;
        next();
    } catch (error) {
        res.status(401).json({
            sucesso: false,
            codigo: ERROS.E_NAO_AUTORIZADO.codigo,
            mensagem: 'Token inválido ou expirado.',
            erro: 'Token inválido ou expirado.'
        });
    }
};
