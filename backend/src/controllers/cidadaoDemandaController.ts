import type { Request, Response, NextFunction } from 'express';
import { db } from '../config/firebase.js';
import { STATUS_LABEL, type DemandaStatus, ERROS } from '@falacidadao/shared';
import { validarCPF } from '../services/cidadaoService.js';
import { gerarCpfHash, normalizarCpf } from '../utils/cpfHash.js';
import {
    listarPorCpfHash,
    listarPorCpf,
    buscarPorProtocoloECpfHash,
    buscarPorProtocoloECpf
} from '../repositories/demandaRepository.js';
import { registrarAuditoriaConsulta } from '../services/auditoriaService.js';
import { resolverUrlFotoParaLeitura } from '../services/storageService.js';
import { AppError } from '../utils/AppError.js';
import logger from '../utils/logger.js';

export interface HistoricoItemCanonico {
    id: string;
    data: string;
    titulo: string;
    descricao: string;
    autor_tipo: 'cidadao' | 'atendente' | 'sistema';
    autor_nome?: string;
}

/**
 * NÍVEL 1: Consulta resumida de demandas por CPF.
 * Não expõe histórico detalhado, dados de geolocalização ou fotos.
 */
export const consultarDemandasResumo = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const { cpf } = req.body;

        if (!cpf || typeof cpf !== 'string' || cpf.trim() === '') {
            throw new AppError(ERROS.E_CPF_OBRIGATORIO.mensagem, 400, ERROS.E_CPF_OBRIGATORIO.codigo);
        }

        if (!validarCPF(cpf)) {
            throw new AppError(ERROS.E_CPF_INVALIDO.mensagem, 400, ERROS.E_CPF_INVALIDO.codigo);
        }

        const cpfLimpo = normalizarCpf(cpf);
        const cpfHash = gerarCpfHash(cpfLimpo);

        let demandas = await listarPorCpfHash(cpfHash);

        // Fallback resiliente: se não encontrou por hash, tenta buscar por cpf plaintext para dados legados
        if (demandas.length === 0) {
            demandas = await listarPorCpf(cpfLimpo);
        }

        const resumo = demandas.map((d) => {
            const desc = d.descricao || '';
            const resumida = desc.length > 100 ? `${desc.slice(0, 97)}...` : desc;
            const statusCanonico = d.status as DemandaStatus;
            const label = STATUS_LABEL[statusCanonico] || d.status;

            return {
                id: d.id,
                protocolo: d.protocolo,
                descricao_resumida: resumida,
                status: d.status,
                status_label: label,
                data_criacao: d.data_criacao,
                data_atualizacao: d.data_atualizacao || d.data_criacao
            };
        });

        res.status(200).json({
            sucesso: true,
            quantidade: resumo.length,
            dados: resumo
        });
    } catch (error) {
        logger.error('Erro na consulta resumida do cidadão:', error);
        next(error);
    }
};

/**
 * NÍVEL 2: Detalhamento completo da demanda com validação de CPF e histórico completo.
 * Exige validação de Captcha em produção e gera log de auditoria.
 */
export const obterDetalheDemanda = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const ip = req.ip || req.socket.remoteAddress || 'unknown';
        const userAgent = req.headers['user-agent'] || 'unknown';
        const { protocolo, cpf } = req.body;

        if (!protocolo || typeof protocolo !== 'string' || protocolo.trim() === '') {
            throw new AppError('Protocolo é obrigatório e deve ser uma string.', 400, 'E_REQUISICAO_INVALIDA');
        }

        if (!cpf || typeof cpf !== 'string' || cpf.trim() === '') {
            throw new AppError(ERROS.E_CPF_OBRIGATORIO.mensagem, 400, ERROS.E_CPF_OBRIGATORIO.codigo);
        }

        if (!validarCPF(cpf)) {
            throw new AppError(ERROS.E_CPF_INVALIDO.mensagem, 400, ERROS.E_CPF_INVALIDO.codigo);
        }

        const cpfLimpo = normalizarCpf(cpf);
        const cpfHash = gerarCpfHash(cpfLimpo);
        const protLimpo = protocolo.trim();
        let demanda = await buscarPorProtocoloECpfHash(protLimpo, cpfHash);

        // Fallback para demandas legadas não migradas
        if (!demanda) {
            demanda = await buscarPorProtocoloECpf(protLimpo, cpfLimpo);
        }

        if (!demanda || !demanda.id) {
            await registrarAuditoriaConsulta({
                timestamp: new Date().toISOString(),
                cpf_hash: cpfHash,
                protocolo: protLimpo,
                ip,
                user_agent: userAgent,
                resultado: 'nao_encontrado'
            });

            throw new AppError(
                'Demanda não encontrada ou dados de identificação não conferem.',
                404,
                ERROS.E_DEMANDA_NAO_ENCONTRADA.codigo
            );
        }

        // Busca o histórico da demanda
        const historicoSnapshot = await db
            .collection('demandas')
            .doc(demanda.id)
            .collection('historico')
            .orderBy('data', 'asc')
            .get();

        const historico: HistoricoItemCanonico[] = historicoSnapshot.docs.map((doc) => {
            const data = doc.data();

            // Mapeia tanto o formato novo quanto legado ({ acao, autor })
            const titulo = data.titulo || data.acao || 'Atualização';
            const descricao = data.descricao || data.acao || 'Atualização na demanda';
            let autorTipo: 'cidadao' | 'atendente' | 'sistema' = data.autor_tipo || 'sistema';

            if (!data.autor_tipo && data.autor) {
                const autorLower = String(data.autor).toLowerCase();
                if (autorLower.includes('cidadão') || autorLower.includes('cidadao')) {
                    autorTipo = 'cidadao';
                } else {
                    autorTipo = 'atendente';
                }
            }

            return {
                id: doc.id,
                data: data.data || new Date().toISOString(),
                titulo,
                descricao,
                autor_tipo: autorTipo,
                autor_nome: data.autor_nome || data.autor || 'Sistema'
            };
        });

        await registrarAuditoriaConsulta({
            timestamp: new Date().toISOString(),
            cpf_hash: cpfHash,
            protocolo: protLimpo,
            ip,
            user_agent: userAgent,
            resultado: 'sucesso'
        });

        const statusCanonico = demanda.status as DemandaStatus;
        const statusLabel = STATUS_LABEL[statusCanonico] || demanda.status;
        const fotoUrlResolvida = await resolverUrlFotoParaLeitura(demanda.fotoUrl);

        res.status(200).json({
            sucesso: true,
            dados: {
                id: demanda.id,
                protocolo: demanda.protocolo,
                descricao: demanda.descricao,
                endereco: demanda.endereco ?? null,
                origem_endereco: demanda.origem_endereco ?? null,
                fotoUrl: fotoUrlResolvida,
                latitude: demanda.latitude ?? null,
                longitude: demanda.longitude ?? null,
                accuracy: demanda.accuracy ?? null,
                setor: demanda.setor ?? null,
                status: demanda.status,
                status_label: statusLabel,
                data_criacao: demanda.data_criacao,
                data_atualizacao: demanda.data_atualizacao || demanda.data_criacao,
                historico
            }
        });
    } catch (error) {
        if (!(error instanceof AppError)) {
            logger.error('Erro ao obter detalhe da demanda:', error);
        }
        next(error);
    }
};
