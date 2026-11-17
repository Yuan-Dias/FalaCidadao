# 002. Proteção de CPF com Blind Index (HMAC-SHA256 + Pepper) e Cifra AES-256-GCM

## Status
Aceito

## Contexto
Na Fase 0 de diagnóstico, identificou-se que os CPFs dos cidadãos estavam armazenados em texto simples (plaintext) tanto na coleção `/cidadaos` quanto em `/demandas`.
O CPF é um dado pessoal sensível conforme a LGPD (Lei Geral de Proteção de Dados - Lei nº 13.709/2018). Em caso de vazamento de banco ou acesso indevido por credencial de serviço, a exposição direta do CPF compromete a privacidade dos munícipes.

No entanto, o sistema precisa permitir:
1. Buscar o cidadão pelo seu CPF de forma rápida (necessidade de indexação).
2. Garantir que um dump do banco não permita enumeração ou ataques de dicionário aos CPFs.
3. Permitir a recuperação do dado original quando estritamente necessário para fins de auditoria interna ou despacho administrativo.

## Decisão
Adotar uma arquitetura de duas camadas de proteção criptográfica:

1. **Blind Indexing via HMAC-SHA256 com Pepper Secreto (`cpf_hash`):**
   - Antes de persistir ou buscar por CPF, o valor é normalizado (somente dígitos) e submetido a uma função HMAC-SHA256 utilizando um pepper secreto injetado via variável de ambiente (`CPF_PEPPER`).
   - O hash resultante é determinístico (permite consultas exatas de igualdade com alta performance no Firestore) e resistente a ataques de força bruta/rainbow tables, pois o invasor não possui o pepper do servidor.

2. **Cifra Simétrica Reversível via AES-256-GCM (`cpf_cifrado`):**
   - O CPF é cifrado utilizando uma chave de 256 bits (`CPF_CIPHER_KEY`) em modo GCM (Galois/Counter Mode), que garante confidencialidade e autenticidade da mensagem (autenticação com auth tag e IV aleatório de 12 bytes por registro).
   - O formato armazenado é `iv_hex:authTag_hex:ciphertext_hex`.

3. **Estratégia de Migração e Compatibilidade:**
   - Durante a Fase 2 a 4, o campo legado `cpf` é mantido paralelamente a `cpf_hash` e `cpf_cifrado` para garantir zero downtime e retrocompatibilidade com endpoints em transição.
   - Scripts de migração foram criados (`backend/scripts/migrate-cpf-to-hash.ts`).
   - A remoção total do campo `cpf` em texto puro ocorrerá na Fase 5 após a migração completa.

## Consequências
- **Positivas:**
  - Proteção e conformidade imediata com a LGPD.
  - Consultas rápidas por índice exato (`cpf_hash == ...`).
  - Impossibilidade de decifrar ou realizar ataques offline sem o pepper e a chave criptográfica.
- **Atenção operacional:**
  - As chaves `CPF_PEPPER` e `CPF_CIPHER_KEY` nunca devem ser commitadas no repositório.
  - A rotação de pepper exigirá execução de script de re-hashing.
