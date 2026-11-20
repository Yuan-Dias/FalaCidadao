import { db } from '../config/firebase.js';
import type { Demanda } from "../models/demandaModel.js";
import logger from '../utils/logger.js';
import { AppError } from '../utils/AppError.js';
import { CLASSIFICADOR_CONFIG } from '../config/classificadorConfig.js';
import { StatusProcessamentoClassificacao, type SugestaoClassificacao } from '@falacidadao/shared';
import crypto from 'node:crypto';

export const salvarDemanda = async (demanda: Demanda): Promise<string> => {
    const docRef = db.collection('demandas').doc();
    const histRef = docRef.collection('historico').doc();
    const batch = db.batch();

    // Mantém exatamente a lógica transacional/batch atômica verificada na Fase 0
    // Na Fase 5 (LGPD), não persistimos o campo cpf em texto plano no Firestore
    const { cpf, ...demandaParaSalvar } = demanda;

    batch.set(docRef, {
        ...demandaParaSalvar,
        data_atualizacao: demanda.data_atualizacao || demanda.data_criacao
    });

    batch.set(histRef, {
        data: demanda.data_criacao,
        acao: 'Demanda registrada',
        autor: 'Cidadão',
        titulo: 'Demanda registrada',
        descricao: 'Abertura de manifestação pelo cidadão',
        autor_tipo: 'cidadao',
        autor_nome: 'Cidadão'
    });

    await batch.commit();
    return docRef.id;
};

export const buscarPorProtocoloECpfHash = async (
    protocolo: string,
    cpfHash: string
): Promise<Demanda | null> => {
    const snapshot = await db.collection('demandas')
        .where('protocolo', '==', protocolo)
        .where('cpf_hash', '==', cpfHash)
        .limit(1)
        .get();

    if (snapshot.empty) return null;

    const doc = snapshot.docs[0];
    if (!doc) return null;

    return { id: doc.id, ...doc.data() } as Demanda;
};

export const buscarPorProtocoloECpf = async (
    protocolo: string,
    cpf: string
): Promise<Demanda | null> => {
    // 1. Tenta buscar pelo protocolo
    const snapshot = await db.collection('demandas')
        .where('protocolo', '==', protocolo)
        .limit(1)
        .get();

    if (snapshot.empty) return null;

    const doc = snapshot.docs[0];
    if (!doc) return null;

    const data = doc.data() as Demanda;
    // Valida se o CPF confere (seja por cpf plaintext ou se cpf conferir)
    if (data.cpf === cpf || data.cpf === cpf.replace(/\D/g, '')) {
        return { id: doc.id, ...data };
    }

    return null;
};

export const listarPorCpfHash = async (cpfHash: string): Promise<Demanda[]> => {
    try {
        const snapshot = await db.collection('demandas')
            .where('cpf_hash', '==', cpfHash)
            .orderBy('data_criacao', 'desc')
            .limit(100)
            .get();

        return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Demanda));
    } catch (err: any) {
        logger.warn('Aviso: consulta composta no Firestore falhou (possível ausência de índice). Usando ordenação resiliente em memória:', err?.message);
        const fallback = await db.collection('demandas')
            .where('cpf_hash', '==', cpfHash)
            .limit(100)
            .get();

        const lista = fallback.docs.map(doc => ({ id: doc.id, ...doc.data() } as Demanda));
        return lista.sort((a, b) => new Date(b.data_criacao).getTime() - new Date(a.data_criacao).getTime());
    }
};

export const listarPorCpf = async (cpf: string): Promise<Demanda[]> => {
    try {
        const snapshot = await db.collection('demandas')
            .where('cpf', '==', cpf)
            .orderBy('data_criacao', 'desc')
            .limit(100)
            .get();

        return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Demanda));
    } catch (err: any) {
        logger.warn('Aviso: consulta composta no Firestore falhou (possível ausência de índice). Usando ordenação resiliente em memória:', err?.message);
        const fallback = await db.collection('demandas')
            .where('cpf', '==', cpf)
            .limit(100)
            .get();

        const lista = fallback.docs.map(doc => ({ id: doc.id, ...doc.data() } as Demanda));
        return lista.sort((a, b) => new Date(b.data_criacao).getTime() - new Date(a.data_criacao).getTime());
    }
};

export const listarPorCpfHashPaginado = async (
    cpfHash: string,
    ultimoId?: string,
    limite: number = 20
): Promise<{ demandas: Demanda[]; proximoUltimoId: string | null }> => {
    let query = db.collection('demandas')
        .where('cpf_hash', '==', cpfHash)
        .orderBy('data_criacao', 'desc')
        .limit(limite + 1);

    if (ultimoId) {
        const ultimoDoc = await db.collection('demandas').doc(ultimoId).get();
        if (ultimoDoc.exists) {
            query = query.startAfter(ultimoDoc);
        }
    }

    const snapshot = await query.get();
    const docs = snapshot.docs.slice(0, limite);
    const temMais = snapshot.docs.length > limite;
    const proximoUltimoId = temMais && docs.length > 0 ? docs[docs.length - 1]!.id : null;

    const demandas: Demanda[] = docs.map(doc => ({ id: doc.id, ...doc.data() } as Demanda));
    return { demandas, proximoUltimoId };
};

export const listarPorCpfPaginado = async (
    cpf: string,
    ultimoId?: string,
    limite: number = 20
): Promise<{ demandas: Demanda[]; proximoUltimoId: string | null }> => {
    let query = db.collection('demandas')
        .where('cpf', '==', cpf)
        .orderBy('data_criacao', 'desc')
        .limit(limite + 1);

    if (ultimoId) {
        const ultimoDoc = await db.collection('demandas').doc(ultimoId).get();
        if (ultimoDoc.exists) {
            query = query.startAfter(ultimoDoc);
        }
    }

    const snapshot = await query.get();
    const docs = snapshot.docs.slice(0, limite);
    const temMais = snapshot.docs.length > limite;
    const proximoUltimoId = temMais && docs.length > 0 ? docs[docs.length - 1]!.id : null;

    const demandas: Demanda[] = docs.map(doc => ({ id: doc.id, ...doc.data() } as Demanda));
    return { demandas, proximoUltimoId };
};

export const atualizarClassificacaoDemanda = async (
    id: string,
    atualizacoes: Partial<Demanda>
): Promise<void> => {
    const docRef = db.collection('demandas').doc(id);
    const snap = await docRef.get();
    if (!snap.exists) {
        throw new AppError(`Demanda com ID "${id}" não encontrada para atualização de classificação.`, 404);
    }
    const dadosLimpos: Record<string, any> = {};
    for (const [chave, valor] of Object.entries(atualizacoes)) {
        if (valor !== undefined) {
            dadosLimpos[chave] = valor;
        }
    }
    await docRef.update({
        ...dadosLimpos,
        data_atualizacao: new Date().toISOString()
    });
};

export interface ReivindicacaoDemandaResultado {
    reivindicado: boolean;
    demanda?: Demanda;
    executionId?: string;
    motivo?: string;
}

/**
 * RISCO-01: Reivindicação atômica de demanda via transação Firestore com fencing token (executionId).
 * Garante que apenas um worker consiga assumir a tarefa, mesmo sob concorrência multi-instância.
 */
export const reivindicarDemandaParaClassificacao = async (
    id: string,
    timeoutLeaseMs: number = CLASSIFICADOR_CONFIG.TIMEOUT_LEASE_PROCESSAMENTO_MS
): Promise<ReivindicacaoDemandaResultado> => {
    const docRef = db.collection('demandas').doc(id);

    return await db.runTransaction(async (transaction) => {
        const snap = await transaction.get(docRef);
        if (!snap.exists) {
            return { reivindicado: false, motivo: 'NOT_FOUND' };
        }

        const data = snap.data() as Demanda;
        const agora = Date.now();
        const agoraIso = new Date(agora).toISOString();
        const leaseExpiraEmIso = new Date(agora + timeoutLeaseMs).toISOString();

        const isPendente = data.status_classificacao === StatusProcessamentoClassificacao.PENDENTE;
        let isLeaseExpirado = false;

        if (data.status_classificacao === StatusProcessamentoClassificacao.PROCESSANDO) {
            const inicioMs = data.data_inicio_processamento
                ? new Date(data.data_inicio_processamento).getTime()
                : 0;
            if (!inicioMs || isNaN(inicioMs) || agora - inicioMs > timeoutLeaseMs) {
                isLeaseExpirado = true;
            }
        }

        // Se não estiver PENDENTE e o lease atual ainda for válido, rejeita reivindicação concorrente
        if (!isPendente && !isLeaseExpirado) {
            return {
                reivindicado: false,
                motivo: `Demanda não elegível (status=${data.status_classificacao}, leaseAtivo=${!isLeaseExpirado})`
            };
        }

        // Fencing token único para esta execução específica
        const executionId = crypto.randomUUID();

        transaction.update(docRef, {
            status_classificacao: StatusProcessamentoClassificacao.PROCESSANDO,
            execution_id: executionId,
            data_inicio_processamento: agoraIso,
            lease_expira_em: leaseExpiraEmIso,
            data_atualizacao: agoraIso
        });

        return {
            reivindicado: true,
            demanda: {
                id: snap.id,
                ...data,
                execution_id: executionId,
                status_classificacao: StatusProcessamentoClassificacao.PROCESSANDO,
                data_inicio_processamento: agoraIso,
                lease_expira_em: leaseExpiraEmIso
            },
            executionId
        };
    });
};

/**
 * RISCO-01: Finalização protegida por Fencing Token via transação Firestore.
 * Aborta silenciosamente caso o executionId tenha sido substituído por outro worker mais recente.
 */
export const finalizarClassificacaoDemanda = async (
    id: string,
    executionId: string,
    updates: {
        status_classificacao: StatusProcessamentoClassificacao;
        sugestaoClassificacao?: SugestaoClassificacao;
        tentativas_classificacao?: number;
        erro_classificacao?: string | null;
        data_inicio_processamento?: string | null;
        lease_expira_em?: string | null;
    }
): Promise<boolean> => {
    const docRef = db.collection('demandas').doc(id);

    return await db.runTransaction(async (transaction) => {
        const snap = await transaction.get(docRef);
        if (!snap.exists) return false;

        const data = snap.data() as Demanda;

        // Fencing token mismatch: o lease expirou e outro worker já assumiu a demanda
        if (data.execution_id !== executionId) {
            logger.warn(
                `[FENCING TOKEN MISMATCH] Demanda ${id}: tentativa de gravação com token obsoleto (${executionId}). Token atual no Firestore: ${data.execution_id}. Gravação abortada para proteger integridade.`
            );
            return false;
        }

        const agoraIso = new Date().toISOString();
        const dadosLimpos: Record<string, any> = {};
        for (const [chave, valor] of Object.entries(updates)) {
            if (valor !== undefined) {
                dadosLimpos[chave] = valor;
            }
        }

        transaction.update(docRef, {
            ...dadosLimpos,
            data_atualizacao: agoraIso
        });

        return true;
    });
};

export interface PaginaDemandasPendentes {
    demandas: Demanda[];
    ultimoDocId: string | null;
    temMais: boolean;
}

/**
 * RISCO-02: Recuperação paginada com cursor para drenagem controlada de pendências sem sobrecarregar a memória.
 */
export const buscarDemandasPendentesPaginadas = async (
    tamanhoPagina: number = 20,
    ultimoDocId?: string | null,
    timeoutLeaseMs: number = CLASSIFICADOR_CONFIG.TIMEOUT_LEASE_PROCESSAMENTO_MS
): Promise<PaginaDemandasPendentes> => {
    try {
        let query = db.collection('demandas')
            .where('status_classificacao', 'in', [
                StatusProcessamentoClassificacao.PENDENTE,
                StatusProcessamentoClassificacao.PROCESSANDO
            ])
            .limit(tamanhoPagina * 3);

        if (ultimoDocId) {
            const ultimoSnap = await db.collection('demandas').doc(ultimoDocId).get();
            if (ultimoSnap.exists) {
                query = query.startAfter(ultimoSnap);
            }
        }

        const snapshot = await query.get();
        const docs = snapshot.docs;

        const agora = Date.now();
        const demandasElegiveis: Demanda[] = [];
        let ultimoCursorLido: string | null = null;

        for (const doc of docs) {
            const data = doc.data() as Demanda;
            const d: Demanda = { id: doc.id, ...data };
            ultimoCursorLido = doc.id;

            if (d.status_classificacao === StatusProcessamentoClassificacao.PENDENTE) {
                demandasElegiveis.push(d);
            } else if (d.status_classificacao === StatusProcessamentoClassificacao.PROCESSANDO) {
                const inicioMs = d.data_inicio_processamento
                    ? new Date(d.data_inicio_processamento).getTime()
                    : 0;
                if (!inicioMs || isNaN(inicioMs) || agora - inicioMs > timeoutLeaseMs) {
                    demandasElegiveis.push(d);
                }
            }

            if (demandasElegiveis.length >= tamanhoPagina) {
                break;
            }
        }

        const temMais = docs.length > demandasElegiveis.length;

        return {
            demandas: demandasElegiveis,
            ultimoDocId: ultimoCursorLido,
            temMais
        };
    } catch (err: any) {
        logger.warn('Erro ao buscar demandas pendentes paginadas no Firestore:', err?.message || err);
        return { demandas: [], ultimoDocId: null, temMais: false };
    }
};

export const buscarDemandasPendentesClassificacao = async (
    limite: number = CLASSIFICADOR_CONFIG.LIMITE_VARREDURA_RECUPERACAO,
    timeoutLeaseMs: number = CLASSIFICADOR_CONFIG.TIMEOUT_LEASE_PROCESSAMENTO_MS
): Promise<Demanda[]> => {
    try {
        let docs: FirebaseFirestore.QueryDocumentSnapshot[] = [];
        try {
            // Tenta consulta unificada via operador 'in'
            const snapshot = await db.collection('demandas')
                .where('status_classificacao', 'in', [
                    StatusProcessamentoClassificacao.PENDENTE,
                    StatusProcessamentoClassificacao.PROCESSANDO
                ])
                .limit(limite * 2)
                .get();
            docs = snapshot.docs;
        } catch {
            // Fallback resiliente caso operador 'in' ou índice composto falhe
            const snapPendentes = await db.collection('demandas')
                .where('status_classificacao', '==', StatusProcessamentoClassificacao.PENDENTE)
                .limit(limite)
                .get();
            const snapProcessando = await db.collection('demandas')
                .where('status_classificacao', '==', StatusProcessamentoClassificacao.PROCESSANDO)
                .limit(limite)
                .get();
            docs = [...snapPendentes.docs, ...snapProcessando.docs];
        }

        const agora = Date.now();
        const demandasRecuperaveis: Demanda[] = [];

        for (const doc of docs) {
            const data = doc.data() as Demanda;
            const demanda: Demanda = { id: doc.id, ...data };

            if (demanda.status_classificacao === StatusProcessamentoClassificacao.PENDENTE) {
                demandasRecuperaveis.push(demanda);
            } else if (demanda.status_classificacao === StatusProcessamentoClassificacao.PROCESSANDO) {
                // Recupera tarefas interrompidas cujo lease expirou ou sem timestamp de início
                const inicioMs = demanda.data_inicio_processamento
                    ? new Date(demanda.data_inicio_processamento).getTime()
                    : 0;

                if (!inicioMs || isNaN(inicioMs) || agora - inicioMs > timeoutLeaseMs) {
                    demandasRecuperaveis.push(demanda);
                }
            }

            if (demandasRecuperaveis.length >= limite) {
                break;
            }
        }

        return demandasRecuperaveis;
    } catch (err: any) {
        logger.warn('Erro ao buscar demandas pendentes de classificação no Firestore:', err?.message || err);
        return [];
    }
};

