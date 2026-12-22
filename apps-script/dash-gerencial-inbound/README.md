# Dash Gerencial Inbound · Web App (Google Apps Script)

Réplica de portfólio da página **Dash Gerencial** do Painel do Líder Inbound. A página reúne, para o período e o turno escolhidos, a descarga de veículos, a aderência à programação, o AWT (fila + doca), a pontualidade de chegada, os estouros com justificativa e o backlog do stage-in comparado com a capacidade de packing.

Só esta página foi replicada. As outras abas do app original (Live, Programação, Stage-in, Justificativas e Report) ficaram de fora.

**Dados 100% sintéticos.** `Código.js` gera as viagens, as fotos do stage-in e o plano de capacidade de forma determinística por dia operacional: a mesma data gera sempre os mesmos números. Origens, transportadoras, LTs (`LTS…`) e placas (`SIM…`) são fictícios. As faixas de meta de doca por volume também são fictícias.

## Links

- **Web App (público, sem login):** [https://script.google.com/macros/s/AKfycbyDUT3DHQ5bqphVRWIbvJvlfD3ia0fqtZ5z0ruyNi2J_SyQ-z8tiBVd0zBWMoRzzfur/exec](https://script.google.com/macros/s/AKfycbyDUT3DHQ5bqphVRWIbvJvlfD3ia0fqtZ5z0ruyNi2J_SyQ-z8tiBVd0zBWMoRzzfur/exec)
- **Script ID:** `1ycWjPNMlmrdTW6cXReYKrmc6hZ9Jpf2ju42F7ve7nsDDKOV276sfOpK7`
- **Deployment ID (versão 1):** `AKfycbyDUT3DHQ5bqphVRWIbvJvlfD3ia0fqtZ5z0ruyNi2J_SyQ-z8tiBVd0zBWMoRzzfur`
- **Conta proprietária:** `gabrieldaoliveirasilva@gmail.com`

## Arquivos

| Arquivo | Papel |
| --- | --- |
| `appsscript.json` | Manifesto: V8, fuso `America/Sao_Paulo`, Web App executado como quem publica e aberto a qualquer pessoa. |
| `Código.js` | `doGet` e as 3 funções chamadas pela tela, com o mesmo contrato do app original. |
| `Index.html` | A página Dash Gerencial: filtros, KPIs, gráficos (Chart.js), rankings e tabela. |
| `gerar-demo.mjs` | Gera a demonstração estática usada no portfólio, sem publicar nada. |

## Contrato com a tela

| Função | Devolve |
| --- | --- |
| `getDashGerencial(ini, fim)` | `{ erro, rows, metaAwtMs, metaFilaMs, geradoEm, base, t }`: uma linha por viagem. |
| `getBacklogStageIn(ini, fim)` | `{ erro, fotos, primeira, t }`: foto do stage-in no começo de cada hora. |
| `getCapacidadePacking(ini, fim)` | `{ erro, cap, t }`: capacidade de packing por hora, com 5 min de cache. |

As datas chegam como `yyyy-MM-dd`. `t` traz o início e o fim da execução no servidor, para a tela separar o tempo de execução da espera na fila do Apps Script.

A tela faz as 3 chamadas em paralelo, cada uma com `withSuccessHandler` e `withFailureHandler`. Se o backlog ou a capacidade falharem, o resto do painel aparece do mesmo jeito.

## Regras de negócio (as mesmas do original)

- **Dia operacional:** das 06h às 06h. Um horário antes das 06h pertence ao dia anterior.
- **Turno:** T1 06h–14h, T2 14h–22h, T3 22h–06h. A viagem conta no turno em que descarregou, não no programado.
- **Aderência à programação:** programadas do período que descarregaram no dia planejado ou antes.
- **AWT:** fila (chegada até docagem) + doca (docagem até fim da descarga). Meta de 4h.
- **Estouro de fila:** acima de 3h. **Estouro de doca:** acima da meta pelo volume da viagem.
- **Pontualidade:** até 20 min do ETA, para mais ou para menos, conta como no prazo.
- **Ocultar transbordo:** tira as viagens de origens de transbordo de todos os indicadores.

## Como atualizar a versão publicada (só com autorização)

1. Copie `Código.js`, `Index.html` e `appsscript.json` para o projeto do Script ID acima.
2. Crie uma nova versão e aponte a implantação existente para ela (**Implantar → Gerenciar implantações → Editar**). Assim o link `/exec` não muda.
3. O acesso é `ANYONE_ANONYMOUS`: qualquer pessoa abre o Web App sem login. Isso só é seguro porque todos os dados são sintéticos.

## Demonstração no portfólio

```bash
node apps-script/dash-gerencial-inbound/gerar-demo.mjs
```

O script grava `public/demos/dash-gerencial/index.html`. Nesse arquivo, um substituto de `google.script.run` chama as funções de `Código.js` no navegador. A página do portfólio `/projeto-apps-script-dash-gerencial` exibe essa demonstração.
