# 🚀 Portfólio de Inteligência Operacional & Analytics Engineering

> **Plataforma Executiva & Técnica de Portfólio de Dados** desenvolvida por **Gabriel Silva** (Analista de Dados Pleno | Business Intelligence & Supply Chain Analytics).  
> Construída com **Next.js 14 (App Router)**, **React 18**, **TypeScript Estrito** e **Micro-Visualizações Nativas em SVG**.

Projetado especificamente para ser apresentado a recrutadores, gestores e lideranças técnicas através do **LinkedIn** e **GitHub**, demonstrando domínio prático de **Engenharia de Dados**, **Modelagem SQL Avançada**, **Automação em Python**, **Web Apps em Google Apps Script** e **Business Intelligence para Supply Chain de Alta Escala**.

Cada página de projeto segue o mesmo roteiro de apresentação: **resumo executivo** (problema, solução, resultado e ferramentas), **passo a passo** com a ideia central de cada etapa em uma frase entre aspas, regras de negócio e trechos de código anonimizados.

---

## 🌟 Estrutura e Módulos do Portfólio

### 1. Capa Executiva & Biografia Profissional (`/`)
- **Apresentação & Posicionamento:** Foco em inteligência logística, planejamento de capacidade (*capacity planning*), balanceamento de esteiras e governança de indicadores operacionais.
- **Resumo Biográfico:** Trajetória fundamentada em mais de 3 anos de atuação em grandes centros de triagem e e-commerce (*Shopee*, *Mercado Livre*, *Arado*).
- **Trajetória Operacional Completa:** Histórico profissional com contextos de negócio, rotinas, responsabilidades e ferramentas aplicadas.
- **Formação & Certificações:** CST em Gestão da Cadeia de Suprimentos e Logística (Estácio) e especializações técnicas em Looker Studio, SQL Server 2022 e Power BI (Alura).

### 2. Skills & Bastidores Técnicos Deste Dashboard (`/bio`)
- **Matriz de Competências:** Indicadores de proficiência em *BI & Analytics*, *Bancos de Dados & Linguagens*, *Gestão & Supply Chain* e *Ferramentas & WMS*.
- **Deep Dive Arquitetural (5 Pilares):**
  1. *O Problema Logístico:* Por que planilhas tradicionais travam e a necessidade de sistemas analíticos dedicados.
  2. *Arquitetura Frontend & Micro-SVGs:* Renderização nativa vetorial com FCP sub-150ms e zero bibliotecas gráficas pesadas.
  3. *Pipeline de Dados & Cache SWR:* Padrão *Stale-While-Revalidate* e sincronização assíncrona.
  4. *Concorrência & Apps Script:* `LockService` contra *race conditions* e particionamento em chunks do `CacheService`.
  5. *Governança & LGPD:* 100% de blindagem com dados sintéticos (*Mock-Safe*).

### 3. Projeto Python: 3 automações (`/projeto-python`)
- **Caso 1 — Robô de TOs (`/projeto-python`):** pipeline autônomo com autenticação SSO/CSRF, desduplicação em memória via Pandas e ingestão em lote (*Batch Update*) na Google Sheets API v4.
- Tratamento de exceções, paginação resiliente e arquitetura desacoplada pronta para execução em contêineres/cron jobs.
- **Caso 2 — Coleta SOC (`/projeto-python-coleta-soc`):** ETL Sheets → Sheets com `gspread`; leitura em lote da planilha diária, janela móvel de 30 dias, fechamentos semanais, backup CSV com rotação e modo `--simular`.
- **Caso 3 — Relatório ABS (`/projeto-python-relatorio-abs`):** orquestrador de envio automático com processo isolado, pacote de código verificado por SHA-256 e manifesto, lista fechada de chamadas externas e falha sem repetição automática.
- No menu, os três casos ficam como sub-itens de "Projeto Python". Identificadores e credenciais dos scripts originais foram removidos.

### 4. Projeto SQL: 2 consultas (`/projeto-sql`)
- Dialeto Trino / Presto, com nomes de tabelas, unidades e agências substituídos por nomes genéricos.
- **Consulta 1 — Produtividade por operador nas esteiras:** CTEs, normalização da chave do operador com `REGEXP_EXTRACT`, filtro por partição e conversão de fuso horário.
- **Consulta 2 — Histórico de Expedição (linehaul de origem):** versão condensada da consulta de produção em 8 CTEs (parâmetros, resumo de TOs, volume por viagem, eventos, marcos da estação, base, regras e resultado final), com window functions e agregação condicional.

### 5. Projeto Apps Script: 2 Web Apps
- **Caso 1 — Leftover Control (`/projeto-apps-script`, código em `apps-script/leftover-control`):** Web App que cruza TOs embaladas com viagens programadas e projeta sobras por destino antes do corte de CPT.
  - Interface reativa com micro-componentes HtmlService.
  - Bloqueio de concorrência com `LockService.getScriptLock()` para gravações atômicas de pátio e sobras.
  - Cache chunking superando o limite padrão de 100KB do `CacheService`.
- **Caso 2 — Dash Gerencial Inbound (`/projeto-apps-script-dash-gerencial`, código em `apps-script/dash-gerencial-inbound`):**
  - Réplica da página Dash Gerencial com dados sintéticos: aderência à programação, AWT, pontualidade, estouros e backlog do stage-in contra a capacidade de packing.
  - Três leituras paralelas por `google.script.run`, com tratamento de sucesso e falha em cada uma.
  - Demonstração estática gerada por `node apps-script/dash-gerencial-inbound/gerar-demo.mjs`.

### 6. Projeto Power BI: Last Mile e OTIF (`/projeto-power-bi`)
- Relatório publicado na web e incorporado na página, com projeto PBIP em `power-bi/`.
- Modelo em estrela com 55 medidas DAX em 9 pastas: metas por hub, inteligência de tempo e OTIF separado em prazo e completude.
- Relatório de 4 páginas e 62 visuais; o layout (JSON PBIR) é gerado por `power-bi/gerar-relatorio.mjs`.

### 7. Portal Completo de Indicadores / Hub (`/portal`)
- Visão centralizada com oráculo de navegação para todos os módulos: *Inbound Live*, *Produtividade de Esteiras*, *Histórico de Linehaul*, *Matriz GEROT*, *People Track* e *One Pages Operacionais*.

---

## 🛡️ Blindagem de Compliance & Anonimização de Dados

Este projeto foi concebido sob rigorosas diretrizes de compliance, ética corporativa e proteção de propriedade intelectual:
- **Zero Dados Reais ou Pessoais (LGPD):** Todos os números de pacotes, identificadores de carretas, nomes de motoristas e operadores são gerados algoritmicamente via motor determinístico.
- **Descaracterização Total:** Nenhuma métrica confidencial ou credencial interna de empresas parceiras foi mantida.
- **Portfólio Público Seguro:** Permite que gestores e recrutadores avaliem a profundidade técnica do candidato sem qualquer quebra de acordos de confidencialidade (NDA).

---

## 🛠️ Stack Tecnológica

- **Frontend & Fullstack:** [Next.js 14](https://nextjs.org/) (App Router), React 18, TypeScript Estrito.
- **Estilização:** CSS moderno com Design Tokens corporativos e variáveis CSS.
- **Visualização de Dados:** Micro-componentes SVG matemáticos puros (zero bloatware).
- **Linguagens & Dados:** SQL (Trino / Presto), Python 3.11 (Requests, Pandas, gspread), Google Apps Script (JavaScript ES6+, Chart.js nas telas).
- **Business Intelligence:** Power BI (modelo em estrela, DAX, PBIP/PBIR).

---

## 🚀 Como Executar Localmente

```bash
# 1. Entrar na pasta do repositório clonado
cd Portifolio

# 2. Instalar dependências (caso necessário)
npm install

# 3. Executar o servidor de desenvolvimento
npm run dev

# Validação antes de publicar
npx tsc --noEmit
npm run build
```

Acesse em seu navegador:  
👉 **`http://localhost:3000`**

---

## 🌐 Como Publicar (Deploy para o LinkedIn)

Para gerar um link público para fixar no perfil do LinkedIn e enviar a recrutadores:
1. Suba o código em um repositório no [GitHub](https://github.com/).
2. Conecte o repositório na [Vercel](https://vercel.com/) (gratuito para projetos pessoais).
3. O deploy será feito automaticamente em segundos com URL rápida (ex: `https://gabriel-silva-portfolio.vercel.app`).
