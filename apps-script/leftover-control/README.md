# Leftover Control - Web App (Google Apps Script)

Réplica de portfólio da tela de **Monitoramento** do Leftover Control.
Cruza a programação de viagens (`db_all`) com as TOs prontas (`tos_packed`) e antecipa, por destino, as sobras (*leftover*) antes do corte de **CPT (Critical Pull Time)**. Também projeta as posições de pallet das próximas 12 horas e recomenda solicitar, cancelar ou trocar veículos.

A regra de negócio (`buildDashboardFromTables_` em diante) é a mesma da versão em produção. A diferença está na leitura: em vez das abas `db_all`, `tos_packed` e `code`, a função `buildMockTables_` gera tabelas sintéticas com os mesmos cabeçalhos, com horários relativos ao momento da leitura. Destinos, viagens, placas, motoristas e transportadoras são fictícios. A tela de Histórico da versão em produção não faz parte desta réplica.

---

## 📁 Arquivos

- `Código.js`: servidor (doGet, leitura com dados sintéticos, regra de risco, planejamento de veículos e cache).
- `Index.html`: tela de Monitoramento (filtros, KPIs, cards por destino e modais de detalhe).
- `gerar-demo.mjs`: gera `public/demos/leftover/index.html`, a demonstração estática usada no portfólio. Rode `node apps-script/leftover-control/gerar-demo.mjs` sempre que `Código.js` ou `Index.html` mudarem.
- `appsscript.json`: manifesto (V8, fuso `America/Sao_Paulo`, Web App com acesso público).

---

## 🔗 Links do Projeto

O Web App publicado ainda roda a **versão anterior**, que lê uma planilha de demonstração. Para publicar esta versão, é preciso colar `Código.js` e `Index.html` no editor e criar uma nova versão do deployment.

- **Web App (execução direta):**  
  [https://script.google.com/macros/s/AKfycbyrcswEphxWkkH3qaoh5BD6pWqUZz26RqMbSLWaOQTgiLNAyHnBu8vTNjB_C-51-FMiWA/exec](https://script.google.com/macros/s/AKfycbyrcswEphxWkkH3qaoh5BD6pWqUZz26RqMbSLWaOQTgiLNAyHnBu8vTNjB_C-51-FMiWA/exec)

- **Editor do Google Apps Script:**  
  [https://script.google.com/d/1GKxq-QjHHibSR5LNTy7mNXOai8e5OtUTGzR3rq_XrCB5oH3ukcuXMrYN/edit](https://script.google.com/d/1GKxq-QjHHibSR5LNTy7mNXOai8e5OtUTGzR3rq_XrCB5oH3ukcuXMrYN/edit)

- **Script ID:** `1GKxq-QjHHibSR5LNTy7mNXOai8e5OtUTGzR3rq_XrCB5oH3ukcuXMrYN`
- **Deployment ID (versão 1, acesso público):** `AKfycbyrcswEphxWkkH3qaoh5BD6pWqUZz26RqMbSLWaOQTgiLNAyHnBu8vTNjB_C-51-FMiWA`
- **Conta Proprietária:** `gabrieldaoliveirasilva@gmail.com`

---

## 📏 Regras de negócio

- **Corte:** 1h antes do STD do próximo CPT do destino.
- **Risco crítico:** o corte já passou; TOs Packed concluídas até o corte e ainda não embarcadas.
- **CPT vencido:** uma viagem do destino já saiu e ficaram TOs prontas antes do corte dela, com o próximo CPT a mais de 1h.
- **Sem viagem programada:** TOs Packed de destinos sem CPT futuro vão para o alerta do topo.
- **Posição de pallet:** cada TO de Pallet, Scuttle ou Volumoso. Capacidades: HR 6, 3/4 8, Toco 14, Truck 16 e Carreta 28.
- **Recomendação (12 horas):** solicitar capacidade, avaliar cancelamento, avaliar redimensionamento, capacidade adequada ou capacidade não validada.

---

## 🏗️ Padrões de Arquitetura Implementados

1. **HtmlService & RPC assíncrono (`google.script.run`):**  
   A tela chama `getDashboardData` com `withSuccessHandler` e `withFailureHandler`. Se uma atualização falhar, a visualização anterior é preservada e um aviso aparece.

2. **LockService:**  
   `LockService.getScriptLock().tryLock(8000)` com nova leitura do cache depois da trava, para leituras simultâneas não recalcularem o painel ao mesmo tempo.

3. **CacheService em blocos de 70 KB:**  
   O resultado é dividido em blocos de 70 KB (`putAll`, até 80 blocos, por 10 minutos), abaixo do limite de 100 KB por valor do CacheService.

4. **Leitura em bloco (`getValues`) na versão em produção:**  
   As abas são lidas de uma vez, em matriz, e as colunas são localizadas pelo cabeçalho, não pela posição.
