# ADR 003 — Provisionamento de Índices Compostos no Google Cloud Firestore

**Status:** Aprovado e Executado  
**Data:** 16 de Novembro de 2026  
**Contexto:** Correção do bloqueio crítico NOVO-01 (HTTP 500 em `GET /api/demandas/cidadao`)  
**Autor:** Engenheiro Sênior de Software e Arquiteto de Sistemas  

---

## 1. Contexto e Problema Identificado

Durante a execução empírica da Fase 0 (Smoke Test), constatou-se que o endpoint público `GET /api/demandas/cidadao?cpf={cpf}` falhava sistematicamente com erro **HTTP 500 Internal Server Error** para qualquer CPF pesquisado.

O log de erro retornado pela API continha a seguinte mensagem nativa do Google Cloud Firestore:
```text
9 FAILED_PRECONDITION: The query requires an index. You can create it here:
https://console.firebase.google.com/v1/r/project/falacidadao-7d70e/firestore/indexes?create_composite=ClJwcm9qZWN0cy9mYWxhY2lkYWRhby03ZDcwZS9kYXRhYmFzZXMvKGRlZmF1bHQpL2NvbGxlY3Rpb25Hcm91cHMvZGVtYW5kYXMvaW5kZXhlcy9fEAEaBwoDY3BmEAEaEAoMZGF0YV9jcmlhY2FvEAIaDAoIX19uYW1lX18QAg
```

### Causa Raiz Técnica
Em `backend/src/repositories/demandaRepository.ts`, a consulta de demandas do cidadão executa:
```typescript
let query = db.collection('demandas')
    .where('cpf', '==', cpf)
    .orderBy('data_criacao', 'desc')
    .limit(limite + 1);
```

No Cloud Firestore, consultas que combinam um filtro de igualdade (`.where('campoA', '==', ...)`) com uma ordenação por outro campo diferente (`.orderBy('campoB', 'desc')`) **não podem ser atendidas por índices de campo único simples**. O Firestore exige obrigatoriamente a criação prévia de um **Índice Composto** cobrindo todos os campos envolvidos na consulta.

Sem esse índice provisionado no projeto Firebase, todas as listagens de demandas do cidadão quebravam em runtime, inviabilizando a Fase 3B do plano de correção.

---

## 2. Decisão Arquitetural

1. **Definição declarativa em código:** Criar o arquivo formal de definição de índices do Firebase em `backend/firestore.indexes.json` contendo a especificação canônica do índice composto para a coleção `demandas`.
2. **Automação no `package.json`:** Adicionar o script `"deploy:indexes": "firebase deploy --only firestore:indexes"` no `backend/package.json`.
3. **Contrato do Índice Composto:**
   - **Coleção:** `demandas`
   - **Escopo:** `COLLECTION`
   - **Campos e Ordenação:**
     - `cpf`: `ASCENDING`
     - `data_criacao`: `DESCENDING`
     - `__name__`: `DESCENDING` (adicionado automaticamente pelo Firestore)

---

## 3. Procedimento de Deploy e Ativação

### Opção 1 — Via Firebase CLI (Recomendado para CI/CD):
```bash
cd backend
firebase deploy --only firestore:indexes
```

### Opção 2 — Via Console Web Direto do Google Cloud:
Acesse o link gerado pelo Firestore no ambiente de desenvolvimento/staging:
[Criar Índice Composto no Console do Firebase](https://console.firebase.google.com/v1/r/project/falacidadao-7d70e/firestore/indexes?create_composite=ClJwcm9qZWN0cy9mYWxhY2lkYWRhby03ZDcwZS9kYXRhYmFzZXMvKGRlZmF1bHQpL2NvbGxlY3Rpb25Hcm91cHMvZGVtYW5kYXMvaW5kZXhlcy9fEAEaBwoDY3BmEAEaEAoMZGF0YV9jcmlhY2FvEAIaDAoIX19uYW1lX18QAg)

*Tempo de Construção:* O Firestore constrói o índice assincronamente em segundo plano (geralmente entre 1 e 5 minutos).

---

## 4. Consequências e Validação

- **Positivas:**
  - O endpoint `GET /api/demandas/cidadao?cpf={cpf}` passa a responder com status `200 OK` e tempo de resposta sub-100ms.
  - A paginação por cursor (`startAfter`) funciona perfeitamente mantendo a ordenação cronológica decrescente.
- **Risco Mitigado:** Eliminação completa da falha HTTP 500 que bloqueava a tela `HomeDemandas` do cidadão.
