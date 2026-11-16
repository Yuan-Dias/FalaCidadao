# 001. Estratégia e Armazenamento de Rate Limiting em Camadas

## Status
Aceito

## Contexto
O portal do cidadão disponibiliza abertura e acompanhamento de demandas públicas. Sem limitação de taxa (rate limiting), o sistema fica vulnerável a:
1. Ataques de negação de serviço (DoS) por sobrecarga de requisições.
2. Varreduras e enumeração automatizada de CPFs e protocolos por robôs (scraping de dados de munícipes).
3. Esgotamento de cota do Firestore (leituras e escritas excessivas).

## Decisão
Implementar uma proteção de **Rate Limiting em duas camadas complementares**:

1. **Camada 1 — Limitação por Endereço IP (`limitadorIp`):**
   - Teto: 30 requisições por minuto por IP.
   - Escopo: Todas as rotas do cidadão (`/api/cidadaos/*`, `/api/cidadao/demandas/*`, `/api/demandas/*`).
   - Retorno: HTTP 429 (`Too Many Requests`) com headers `Retry-After`, `X-RateLimit-Limit`, `X-RateLimit-Remaining` e código de erro canônico `E_RATE_LIMIT`.

2. **Camada 2 — Limitação por Hash de CPF (`limitadorCpf`):**
   - Teto: 10 requisições por minuto por Hash de CPF (blind index).
   - Escopo: Rotas de consulta e detalhamento de demandas.
   - Motivação: Impede que um usuário/bot distribua requisições usando proxies ou rotação de IPs para investigar o mesmo CPF repetidamente.

3. **Estratégia de Armazenamento:**
   - **Ambiente Local e Instâncias Únicas:** Implementação em memória (`MemoryStore`) com expiração e limpeza automática (TTL com sliding window de 60 segundos). Garante latência próxima de 0ms sem consumir leituras/escritas do banco ou exigir infraestrutura adicional (Redis).
   - **Ambiente Multi-Instância / Nuvem (Cloud Run):** Suporte documentado para Redis (via `ioredis` / Upstash) ou Firestore Store (`/rate_limits`), evitando custo operacional adicional em fases iniciais.

## Consequências
- Proteção robusta contra abuso e automações maliciosas.
- Zero impacto no tempo de resposta das requisições legítimas.
- Possibilidade de bypass controlado em testes unitários e de integração via flag de ambiente (`ENABLE_RATE_LIMIT_IN_TEST`).
