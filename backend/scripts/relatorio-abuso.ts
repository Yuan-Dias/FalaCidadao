import { db } from '../src/config/firebase.js';
import logger from '../src/utils/logger.js';

interface Estatisticas {
    total: number;
    sucesso: number;
    nao_encontrado: number;
    bloqueado: number;
}

async function gerarRelatorioAbuso() {
    logger.info('=== RELATÓRIO DE AUDITORIA E DETECÇÃO DE ABUSO ===');
    const agora = new Date();
    const vinteQuatroHorasAtras = new Date(agora.getTime() - 24 * 60 * 60 * 1000).toISOString();

    const snapshot = await db.collection('auditoria_consultas')
        .where('timestamp', '>=', vinteQuatroHorasAtras)
        .get();

    if (snapshot.empty) {
        logger.info('Nenhum evento de consulta registrado nas últimas 24 horas.');
        return;
    }

    const porIp = new Map<string, Estatisticas>();
    const porCpf = new Map<string, Estatisticas>();

    snapshot.forEach(doc => {
        const item = doc.data();
        const ip = item.ip || 'desconhecido';
        const cpfHash = item.cpf_hash || 'desconhecido';
        const res = item.resultado;

        const updateStats = (map: Map<string, Estatisticas>, key: string) => {
            const current = map.get(key) || { total: 0, sucesso: 0, nao_encontrado: 0, bloqueado: 0 };
            current.total++;
            if (res === 'sucesso') current.sucesso++;
            else if (res === 'nao_encontrado') current.nao_encontrado++;
            else if (res === 'bloqueado') current.bloqueado++;
            map.set(key, current);
        };

        updateStats(porIp, ip);
        updateStats(porCpf, cpfHash);
    });

    logger.info(`Total de consultas auditadas: ${snapshot.size}`);

    logger.info('\n--- TOP IPs COM MAIOR ATIVIDADE ---');
    for (const [ip, stats] of Array.from(porIp.entries()).sort((a, b) => b[1].total - a[1].total).slice(0, 10)) {
        const flagAbuso = stats.nao_encontrado > 15 || stats.total > 50 ? ' [ALERTA DE POSSÍVEL ABUSO]' : '';
        logger.info(`IP ${ip}: ${stats.total} reqs (Sucessos: ${stats.sucesso}, Falhas: ${stats.nao_encontrado}, Bloqueados: ${stats.bloqueado})${flagAbuso}`);
    }

    logger.info('\n--- TOP CPFs MAIS CONSULTADOS ---');
    for (const [cpfHash, stats] of Array.from(porCpf.entries()).sort((a, b) => b[1].total - a[1].total).slice(0, 10)) {
        logger.info(`CPF Hash ${cpfHash.slice(0, 12)}...: ${stats.total} consultas (Sucessos: ${stats.sucesso}, Falhas: ${stats.nao_encontrado})`);
    }

    logger.info('\n=== FIM DO RELATÓRIO ===');
}

gerarRelatorioAbuso().catch((err) => {
    logger.error('Erro ao gerar relatório de abuso:', err);
    process.exit(1);
});
