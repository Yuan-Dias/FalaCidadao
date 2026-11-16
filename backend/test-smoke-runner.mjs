// backend/test-smoke-runner.mjs
import fetch from 'node-fetch';

const BASE_URL = 'http://localhost:3000';

function gerarCpfValido(baseNum = 1) {
    // Gera CPFs matematicamente válidos para testes
    const n = String(baseNum).padStart(8, '0');
    const d = ('52' + n).slice(0, 9).split('').map(Number);
    
    let soma1 = 0;
    for (let i = 0; i < 9; i++) soma1 += d[i] * (10 - i);
    let resto1 = (soma1 * 10) % 11;
    let dig1 = resto1 === 10 ? 0 : resto1;
    d.push(dig1);
    
    let soma2 = 0;
    for (let i = 0; i < 10; i++) soma2 += d[i] * (11 - i);
    let resto2 = (soma2 * 10) % 11;
    let dig2 = resto2 === 10 ? 0 : resto2;
    d.push(dig2);
    
    return d.join('');
}

async function run() {
    console.log('--- INICIANDO SMOKE TEST EMPÍRICO FASE 0 ---');
    const results = {};

    const cpfTeste1 = '52998224725'; // CPF válido padrão
    const cpfTeste2 = gerarCpfValido(2); // Outro CPF válido
    const cpfInexistente = gerarCpfValido(9999);

    // ==========================================
    // 1. POST /api/cidadaos/registrar
    // ==========================================
    results.cidadaos_registrar = {};

    // Caso A: CPF válido nunca cadastrado (usamos um CPF gerado único baseado em timestamp)
    const cpfNovo = gerarCpfValido(Math.floor(Date.now() % 10000000));
    console.log(`Testando POST /api/cidadaos/registrar Caso A com CPF: ${cpfNovo}`);
    const resRegA = await fetch(`${BASE_URL}/api/cidadaos/registrar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cpf: cpfNovo })
    });
    results.cidadaos_registrar.casoA = {
        status: resRegA.status,
        body: await resRegA.json()
    };

    // Caso B: Mesmo CPF de novo
    const resRegB = await fetch(`${BASE_URL}/api/cidadaos/registrar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cpf: cpfNovo })
    });
    results.cidadaos_registrar.casoB = {
        status: resRegB.status,
        body: await resRegB.json()
    };

    // Caso C: CPF matematicamente inválido
    const resRegC = await fetch(`${BASE_URL}/api/cidadaos/registrar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cpf: '11111111111' })
    });
    results.cidadaos_registrar.casoC = {
        status: resRegC.status,
        body: await resRegC.json()
    };

    // Caso D: CPF com máscara
    const cpfFormatado = cpfNovo.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
    const resRegD = await fetch(`${BASE_URL}/api/cidadaos/registrar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cpf: cpfFormatado })
    });
    results.cidadaos_registrar.casoD = {
        status: resRegD.status,
        body: await resRegD.json()
    };

    // ==========================================
    // 2. POST /api/demandas
    // ==========================================
    results.demandas_criar = {};

    // Caso A: Payload completo
    const payloadA = {
        cpf: cpfTeste1,
        descricao: 'Buraco grande na via pública dificultando o tráfego de veículos',
        latitude: -16.3721,
        longitude: -39.5756
    };
    const resDemA = await fetch(`${BASE_URL}/api/demandas`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payloadA)
    });
    results.demandas_criar.casoA = {
        status: resDemA.status,
        body: await resDemA.json()
    };
    const protocoloCriadoA = results.demandas_criar.casoA.body.protocolo;

    // Caso B: Payload com endereço textual
    const payloadB = {
        cpf: cpfTeste1,
        descricao: 'Lâmpada do poste queimada gerando escuridão na calçada',
        endereco: 'Rua das Flores, nº 123, Centro',
        latitude: -16.3725,
        longitude: -39.5760
    };
    const resDemB = await fetch(`${BASE_URL}/api/demandas`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payloadB)
    });
    results.demandas_criar.casoB = {
        status: resDemB.status,
        body: await resDemB.json()
    };
    const protocoloCriadoB = results.demandas_criar.casoB.body.protocolo;

    // Caso C: Sem endereço
    const payloadC = {
        cpf: cpfTeste1,
        descricao: 'Vazamento contínuo de água limpa na sarjeta'
    };
    const resDemC = await fetch(`${BASE_URL}/api/demandas`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payloadC)
    });
    results.demandas_criar.casoC = {
        status: resDemC.status,
        body: await resDemC.json()
    };

    // Caso D: CPF inválido
    const resDemD = await fetch(`${BASE_URL}/api/demandas`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            cpf: '11111111111',
            descricao: 'Reclamação com CPF inválido'
        })
    });
    results.demandas_criar.casoD = {
        status: resDemD.status,
        body: await resDemD.json()
    };

    // Caso E: Descrição vazia
    const resDemE = await fetch(`${BASE_URL}/api/demandas`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            cpf: cpfTeste1,
            descricao: ''
        })
    });
    results.demandas_criar.casoE = {
        status: resDemE.status,
        body: await resDemE.json()
    };

    // ==========================================
    // 3. GET /api/demandas/cidadao?cpf={cpf}
    // ==========================================
    results.demandas_listar = {};

    // Caso A: CPF com demandas
    const resListA = await fetch(`${BASE_URL}/api/demandas/cidadao?cpf=${cpfTeste1}`);
    results.demandas_listar.casoA = {
        status: resListA.status,
        body: await resListA.json()
    };

    // Caso B: CPF sem demandas
    const resListB = await fetch(`${BASE_URL}/api/demandas/cidadao?cpf=${cpfInexistente}`);
    results.demandas_listar.casoB = {
        status: resListB.status,
        body: await resListB.json()
    };

    // Caso C: CPF inválido
    const resListC = await fetch(`${BASE_URL}/api/demandas/cidadao?cpf=11111111111`);
    results.demandas_listar.casoC = {
        status: resListC.status,
        body: await resListC.json()
    };

    // Caso D: Paginação com limite e ultimoId
    const resListD1 = await fetch(`${BASE_URL}/api/demandas/cidadao?cpf=${cpfTeste1}&limite=1`);
    const bodyD1 = await resListD1.json();
    let bodyD2 = null;
    if (bodyD1.proximoUltimoId) {
        const resListD2 = await fetch(`${BASE_URL}/api/demandas/cidadao?cpf=${cpfTeste1}&limite=1&ultimoId=${bodyD1.proximoUltimoId}`);
        bodyD2 = await resListD2.json();
    }
    results.demandas_listar.casoD = {
        page1: { status: resListD1.status, body: bodyD1 },
        page2: bodyD2
    };

    // ==========================================
    // 4. GET /api/demandas/:protocolo?cpf={cpf}
    // ==========================================
    results.demandas_consultar_protocolo = {};

    // Caso A: Protocolo válido + CPF dono
    const resProtA = await fetch(`${BASE_URL}/api/demandas/${protocoloCriadoA}?cpf=${cpfTeste1}`);
    results.demandas_consultar_protocolo.casoA = {
        status: resProtA.status,
        body: await resProtA.json()
    };

    // Caso B: Protocolo de outra pessoa + CPF alheio
    const resProtB = await fetch(`${BASE_URL}/api/demandas/${protocoloCriadoA}?cpf=${cpfTeste2}`);
    results.demandas_consultar_protocolo.casoB = {
        status: resProtB.status,
        body: await resProtB.json()
    };

    // Caso C: Protocolo inexistente
    const resProtC = await fetch(`${BASE_URL}/api/demandas/9999999999?cpf=${cpfTeste1}`);
    results.demandas_consultar_protocolo.casoC = {
        status: resProtC.status,
        body: await resProtC.json()
    };

    // ==========================================
    // 5. GET /api/demandas/:id/historico?cpf={cpf}
    // ==========================================
    results.demandas_historico = {};

    // Caso A: Chamar com PROTOCOLO no lugar do id
    const resHistA = await fetch(`${BASE_URL}/api/demandas/${protocoloCriadoA}/historico?cpf=${cpfTeste1}`);
    results.demandas_historico.casoA = {
        status: resHistA.status,
        body: await resHistA.json()
    };

    // Caso B: Chamar com ID do Firestore
    // Como obter o doc ID? Vamos inspecionar via admin ou listar demandas admin
    // Ou usando um login admin ou lendo o proximoUltimoId da paginação de 1 item
    // Note que na paginação limite=1, o proximoUltimoId É o doc.id do Firestore!
    const docIdFirestore = bodyD1.proximoUltimoId;
    console.log(`Document ID Firestore obtido via paginação: ${docIdFirestore}`);
    if (docIdFirestore) {
        const resHistB = await fetch(`${BASE_URL}/api/demandas/${docIdFirestore}/historico?cpf=${cpfTeste1}`);
        results.demandas_historico.casoB = {
            docId: docIdFirestore,
            status: resHistB.status,
            body: await resHistB.json()
        };
    } else {
        results.demandas_historico.casoB = {
            error: 'Não foi possível obter docId'
        };
    }

    // ==========================================
    // 6. GET /api/postagens
    // ==========================================
    results.postagens = {};

    // Caso A: Lista
    const resPostA = await fetch(`${BASE_URL}/api/postagens`);
    results.postagens.casoA = {
        status: resPostA.status,
        body: await resPostA.json()
    };

    // Caso B: Paginação
    const resPostB = await fetch(`${BASE_URL}/api/postagens?limite=1`);
    results.postagens.casoB = {
        status: resPostB.status,
        body: await resPostB.json()
    };

    // ==========================================
    // 7. TESTE DE CONCORRÊNCIA NO PROTOCOLO (50 requisições simultâneas)
    // ==========================================
    console.log('Iniciando teste de concorrência com 50 POSTs simultâneos...');
    const tInicioConc = Date.now();
    const promessasConcorrencia = [];
    for (let i = 0; i < 50; i++) {
        const cpf = gerarCpfValido(100 + i);
        promessasConcorrencia.push(
            fetch(`${BASE_URL}/api/demandas`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    cpf,
                    descricao: `Teste de concorrência simultânea nº ${i + 1}`
                })
            }).then(async r => ({
                status: r.status,
                data: await r.json()
            })).catch(err => ({ error: err.message }))
        );
    }

    const respostasConcorrencia = await Promise.all(promessasConcorrencia);
    const duracaoConc = Date.now() - tInicioConc;
    
    const protocolosRetornados = respostasConcorrencia
        .filter(r => r.status === 201 && r.data?.protocolo)
        .map(r => r.data.protocolo);
    
    const protocolosUnicos = new Set(protocolosRetornados);
    const falhasConc = respostasConcorrencia.filter(r => r.status !== 201);

    results.concorrencia = {
        duracaoMs: duracaoConc,
        totalEnviado: 50,
        totalSucesso: protocolosRetornados.length,
        totalFalhas: falhasConc.length,
        totalUnicos: protocolosUnicos.size,
        colisoes: protocolosRetornados.length - protocolosUnicos.size,
        primeiroProtocolo: protocolosRetornados[0],
        ultimoProtocolo: protocolosRetornados[protocolosRetornados.length - 1],
        amostraFalhas: falhasConc.slice(0, 3)
    };

    // ==========================================
    // 8. TESTE DE IDEMPOTÊNCIA
    // ==========================================
    console.log('Iniciando teste de idempotência...');
    const idempotencyKey = `idem-${Date.now()}`;
    const payloadIdem = {
        cpf: cpfTeste2,
        descricao: 'Teste de duplicidade com Idempotency-Key idêntica'
    };

    const [resIdem1, resIdem2] = await Promise.all([
        fetch(`${BASE_URL}/api/demandas`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Idempotency-Key': idempotencyKey
            },
            body: JSON.stringify(payloadIdem)
        }).then(r => r.json()),
        fetch(`${BASE_URL}/api/demandas`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Idempotency-Key': idempotencyKey
            },
            body: JSON.stringify(payloadIdem)
        }).then(r => r.json())
    ]);

    results.idempotencia = {
        key: idempotencyKey,
        req1: resIdem1,
        req2: resIdem2,
        protocolosIguais: resIdem1.protocolo === resIdem2.protocolo
    };

    console.log(JSON.stringify(results, null, 2));
}

run().catch(console.error);
