import { db } from '../config/firebase.js';
import logger from '../utils/logger.js';

export interface RegistroAuditoria {
    timestamp: string;
    cpf_hash: string;
    protocolo: string;
    ip: string;
    user_agent: string;
    resultado: 'sucesso' | 'nao_encontrado' | 'bloqueado';
    detalhes?: string;
}

export const registrarAuditoriaConsulta = async (registro: RegistroAuditoria): Promise<void> => {
    try {
        await db.collection('auditoria_consultas').add({
            ...registro,
            criado_em: new Date().toISOString()
        });
    } catch (error) {
        // Auditoria nunca deve quebrar a requisição principal do usuário
        logger.error('Erro ao gravar log de auditoria de consulta:', error);
    }
};
