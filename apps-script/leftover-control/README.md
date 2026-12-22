# Leftover Control - Web App (Google Apps Script)

Aplicação Web App corporativa de missão crítica construída sobre Google Apps Script e HtmlService.
Conecta o estoque em tempo real de Ordens de Transporte embaladas (`tos_packed`) com a programação de viagens de carretas (`db_all`), calculando sobras projetadas (*Leftovers*), alertando estouros de capacidade física do veículo e sugerindo reforços de frota antes do corte de **CPT (Critical Pull Time)**.

---

## 🔗 Links Oficiais do Projeto

- **Web App (Execução Direta):**  
  [https://script.google.com/macros/s/AKfycbyrcswEphxWkkH3qaoh5BD6pWqUZz26RqMbSLWaOQTgiLNAyHnBu8vTNjB_C-51-FMiWA/exec](https://script.google.com/macros/s/AKfycbyrcswEphxWkkH3qaoh5BD6pWqUZz26RqMbSLWaOQTgiLNAyHnBu8vTNjB_C-51-FMiWA/exec)

- **Editor do Google Apps Script:**  
  [https://script.google.com/d/1GKxq-QjHHibSR5LNTy7mNXOai8e5OtUTGzR3rq_XrCB5oH3ukcuXMrYN/edit](https://script.google.com/d/1GKxq-QjHHibSR5LNTy7mNXOai8e5OtUTGzR3rq_XrCB5oH3ukcuXMrYN/edit)

- **Script ID:** `1GKxq-QjHHibSR5LNTy7mNXOai8e5OtUTGzR3rq_XrCB5oH3ukcuXMrYN`
- **Deployment ID (versão 1, acesso público):** `AKfycbyrcswEphxWkkH3qaoh5BD6pWqUZz26RqMbSLWaOQTgiLNAyHnBu8vTNjB_C-51-FMiWA`
- **Conta Proprietária:** `gabrieldaoliveirasilva@gmail.com`

---

## 🏗️ Padrões de Arquitetura Implementados

1. **HtmlService & RPC Assíncrono (`google.script.run`):**  
   Interface desacoplada com callbacks assíncronos (`withSuccessHandler` e `withFailureHandler`), garantindo alta velocidade de renderização e sem travamento de página.

2. **LockService (Zero Race Condition):**  
   `LockService.getScriptLock().tryLock(8000)` para serialização de transações concorrentes na gravação de justificativas e atualização de cache.

3. **CacheService com Chunking de 70KB:**  
   Algoritmo proprietário de particionamento dinâmico de JSON em blocos de 70KB (`cache.putAll`), superando o limite padrão de 100KB do Google Apps Script e reduzindo a latência para sub-200ms.

4. **Batch Operations (`getValues`):**  
   Processamento em lote via matriz em memória JavaScript (motor V8), eliminando acessos célula-a-célula (`getValue`) no Google Sheets.

