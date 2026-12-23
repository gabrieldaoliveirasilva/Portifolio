"use client";

// Projeto Next.js + Vercel: o próprio portfólio como projeto (arquitetura, dados sintéticos e deploy automático).
// Números conferidos no repositório (rotas, redirects, dependências) e no deploy do PR #2 na Vercel.
import type { CSSProperties, ReactNode } from "react";
import { ExecutiveSummary, StepList } from "@/components/case-presentation";
import { PyCaseTopBar, PyCodeTabs, PyFlow, PyHero, pyStyles } from "@/components/python-case-ui";

// Quase preto, como a identidade da Vercel: contraste alto com texto branco.
const ACCENT = "#111827";

type Passo = {
  title: string;
  tools: string[];
  items: ReactNode[];
  pitch: string;
};

const fluxo = [
  { title: "Código local", detail: "npm run dev com dados sintéticos" },
  { title: "Validação", detail: "npx tsc --noEmit e npm run build" },
  { title: "Branch e push", detail: "a Vercel cria uma prévia com URL própria" },
  { title: "Pull Request", detail: "o que mudou, validação e impacto" },
  { title: "Merge na main", detail: "dispara o deploy de produção" },
  { title: "Produção", detail: "no ar em cerca de 80 segundos" }
];

const passos: Passo[] = [
  {
    title: "Desenvolvimento local",
    tools: ["Next.js 14", "npm run dev", "TypeScript estrito"],
    items: [
      <>O site roda em <code>localhost:3000</code> com um único comando, sem nenhuma credencial configurada.</>,
      <>Sem planilha conectada, cada tela usa um gerador de dados sintéticos no servidor, então tudo aparece preenchido desde o primeiro acesso.</>
    ],
    pitch: "Qualquer pessoa clona o repositório e vê o site completo, porque os dados de exemplo são gerados no servidor."
  },
  {
    title: "Validação antes de publicar",
    tools: ["npx tsc --noEmit", "npm run build", "Conferência visual"],
    items: [
      <>Checagem de tipos em modo estrito no projeto inteiro.</>,
      <>Build de produção completo, o mesmo que a Vercel executa.</>,
      <>Conferência das telas alteradas com <code>next start</code> e screenshots, antes de abrir o PR.</>
    ],
    pitch: "Nada vai para o ar sem passar pela checagem de tipos e pelo build de produção."
  },
  {
    title: "Branch, push e prévia",
    tools: ["Git", "GitHub", "Preview Deployment"],
    items: [
      <>Cada mudança fica numa branch própria; a <code>main</code> só recebe código por Pull Request.</>,
      <>O push da branch gera um deploy de prévia na Vercel, com URL própria, sem tocar no site principal.</>,
      <>O PR descreve o que mudou, como foi validado e o que acontece no merge.</>
    ],
    pitch: "Cada mudança ganha uma URL de prévia antes de chegar ao site principal."
  },
  {
    title: "Merge e deploy de produção",
    tools: ["Integração Git da Vercel", "Production Deployment"],
    items: [
      <>O merge na <code>main</code> dispara o build na Vercel automaticamente, sem comando manual.</>,
      <>No merge do PR #2, o build e a publicação levaram cerca de 80 segundos.</>,
      <>O domínio de produção só passa para o novo deploy quando o build termina sem erro.</>
    ],
    pitch: "O merge na main publica o site sozinho; se o build falhar, a versão anterior continua no ar."
  },
  {
    title: "Conferência e rollback",
    tools: ["API da Vercel", "Teste das rotas"],
    items: [
      <>O status do deploy é conferido pela API da Vercel, de BUILDING até READY.</>,
      <>As rotas principais são testadas no domínio público logo depois da publicação.</>,
      <>Os deploys anteriores continuam disponíveis para voltar a versão em um clique (rollback).</>
    ],
    pitch: "Confiro o deploy pela API e, se algo der errado, volto para a versão anterior em um clique."
  },
  {
    title: "Segurança e dados",
    tools: ["Dados sintéticos", "Variáveis de ambiente"],
    items: [
      <>Nenhuma credencial fica no código: IDs de planilha e chave de serviço só entram por variáveis de ambiente.</>,
      <>O projeto na Vercel não tem variáveis configuradas, então o site público mostra apenas dados sintéticos.</>,
      <>Antes do merge, uma busca no código confirma que não há referência a domínios ou e-mails corporativos.</>
    ],
    pitch: "O site público roda sem nenhuma credencial: tudo o que aparece é sintético."
  }
];

const camadas: { camada: string; oQueFaz: string; onde: string }[] = [
  { camada: "Páginas (App Router)", oQueFaz: "44 páginas: capa e projetos, Portal de Indicadores, Gerencial com 12 abas, 15 páginas GEROT e Oráculo.", onde: "app/" },
  { camada: "Rotas de API", oQueFaz: "15 rotas que devolvem em JSON os dados das telas, como o histórico de LHs.", onde: "app/api/" },
  { camada: "Camada de dados", oQueFaz: "Lê Google Sheets quando há credenciais; sem elas, usa os geradores sintéticos.", onde: "lib/" },
  { camada: "Cache", oQueFaz: "Guarda as linhas lidas (60 s nas telas ao vivo, 2 h nos históricos) e o resultado já calculado.", onde: "lib/data-source.ts, lib/computed-cache.ts" },
  { camada: "Middleware", oQueFaz: "Acesso público sem login; a rota /login volta para a capa.", onde: "middleware.ts" },
  { camada: "Redirecionamentos", oQueFaz: "17 redirecionamentos permanentes preservam links antigos sem duplicar páginas.", onde: "next.config.mjs" },
  { camada: "Gráficos", oQueFaz: "Componentes SVG próprios, sem biblioteca de gráficos no pacote.", onde: "components/" }
];

const decisoes: { titulo: string; texto: string }[] = [
  {
    titulo: "Dados sintéticos determinísticos",
    texto: "Os geradores usam uma semente baseada na data: os números ficam iguais a cada recarga e mudam de um dia para o outro."
  },
  {
    titulo: "Leitura real opcional",
    texto: "Com as variáveis de ambiente, as telas leem Google Sheets; sem elas, caem nos dados sintéticos sem quebrar a página."
  },
  {
    titulo: "Poucas dependências",
    texto: "5 dependências de produção (Next.js, React, React DOM, NextAuth e googleapis); os gráficos são SVG próprio."
  },
  {
    titulo: "Links antigos preservados",
    texto: "Rotas renomeadas viram redirecionamentos permanentes no next.config.mjs, em vez de páginas duplicadas."
  }
];

const codigoRedirects = String.raw`// next.config.mjs (trecho)
/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Rotas removidas: redirects permanentes preservam links e favoritos antigos.
  async redirects() {
    return [
      { source: "/gerencial", destination: "/live-prod-esteiras", permanent: true },
      { source: "/inbound", destination: "/inbound-live", permanent: true },
      { source: "/gerot-kpis-performance/:group/:slug", destination: "/gerot-:slug", permanent: true },
      ...
    ];
  }
};

export default nextConfig;`;

const codigoMiddleware = String.raw`// middleware.ts
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export function middleware(req: NextRequest) {
  // Acesso 100% público e irrestrito para qualquer visitante ou recrutador com o link
  if (req.nextUrl.pathname.startsWith("/login")) {
    return NextResponse.redirect(new URL("/", req.nextUrl.origin));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"]
};`;

const codigoFallback = String.raw`// lib/historico-inbound.ts (trecho)
export async function getHistoricoInboundData(options?: { forceRefresh?: boolean }) {
  const spreadsheetId = getHistoricoInboundSpreadsheetId();

  // Sem planilha configurada (caso do site público): dados sintéticos.
  if (!spreadsheetId) {
    return generateMockHistoricoInboundData();
  }

  try {
    return await withComputedCache({ key: ..., ttlMs: HISTORICO_CACHE_TTL_MS }, async () => {
      const rawRows = await readSheetRows("hist", HISTORICO_INBOUND_RANGE, spreadsheetId);
      ...
    });
  } catch (error) {
    return generateMockHistoricoInboundData();
  }
}`;

const codigoSemente = String.raw`// lib/mock-random.ts (trecho)
export function createMockRandom(seed: string): MockRandom {
  // Mulberry32: pequeno, rápido e suficiente para dados de demonstração.
  let state = hashSeed(seed);
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
  ...
}` +
  // Linha de uso em string comum: dentro do String.raw, a crase escapada sairia com a barra.
  "\n\n// Uso: uma semente por data, então os dias passados não mudam.\nconst random = createMockRandom(`historico-inbound-${dateStr}`);";

const codigoDeploy = String.raw`# 1. Validação local
npx tsc --noEmit
npm run build

# 2. Branch própria e push: a Vercel cria uma prévia com URL própria
git switch -c fix/minha-mudanca
git commit -m "fix: descrição da mudança"
git push -u origin fix/minha-mudanca

# 3. Pull Request para a main
#    O merge dispara o deploy de produção na Vercel:
#    BUILDING -> READY em cerca de 80 segundos`;

const roteiroDemo = [
  "No GitHub, mostre a pasta app/ com as rotas e a pasta lib/ com a camada de dados.",
  "Abra o PR #2 e mostre a descrição: o que mudou, a validação e o impacto do merge.",
  "Na Vercel, mostre a lista de deploys: a prévia da branch e a produção da main.",
  "Abra o deploy de produção e mostre o status READY e o tempo de build.",
  "Volte ao site e abra o Live Prod Esteiras com os dados sintéticos do dia."
];

// Neutraliza as regras globais de table/th/td (min-width 960px, caixa alta, fundo) nesta página.
const th: CSSProperties = {
  padding: "10px 12px",
  fontSize: "12px",
  fontWeight: 700,
  color: "#334155",
  textAlign: "left",
  textTransform: "none",
  background: "#f1f5f9",
  borderBottom: "1px solid #e2e8f0",
  whiteSpace: "nowrap"
};
const td: CSSProperties = { padding: "10px 12px", fontSize: "12.5px", color: "#0f172a", borderBottom: "1px solid #e2e8f0", verticalAlign: "top" };

export default function NextjsVercelProjectView({ onBackToCapa }: { onBackToCapa?: () => void } = {}) {
  return (
    <div style={pyStyles.page}>
      <PyCaseTopBar onBack={onBackToCapa} />

      <PyHero
        accent={ACCENT}
        description={
          <>
            Este portfólio também é um projeto: site em Next.js 14 com App Router e TypeScript estrito, dados sintéticos gerados no servidor e
            publicação automática na Vercel. Cada branch ganha uma prévia com URL própria, e cada merge na main vai para produção sozinho.
          </>
        }
        highlights={[
          { label: "Páginas", value: "44", note: "e 15 rotas de API" },
          { label: "Deploy", value: "~80 s", note: "do merge à produção" },
          { label: "Dependências", value: "5", note: "sem biblioteca de gráficos" },
          { label: "Credenciais", value: "0", note: "site público só com dados sintéticos" }
        ]}
        kicker="Next.js 14 · TypeScript · GitHub · Vercel"
        title="Este portfólio: Next.js com deploy automático na Vercel"
      />

      <section className="card" style={pyStyles.card} aria-labelledby="nxv-resumo">
        <h2 id="nxv-resumo" style={pyStyles.h2}>
          1. Resumo executivo
        </h2>
        <ExecutiveSummary
          accent={ACCENT}
          items={[
            {
              label: "Problema",
              text: "Mostrar projetos de dados a recrutadores e gestores exige um link público, rápido e seguro, sem expor dados nem credenciais de empresa."
            },
            {
              label: "Solução",
              text: "Site em Next.js 14 com TypeScript estrito, dados sintéticos no servidor e publicação automática na Vercel a partir do GitHub."
            },
            {
              label: "Resultado",
              text: "Link público sem login, prévia para cada branch e produção atualizada a cada merge na main, em cerca de 80 segundos."
            },
            { label: "Ferramentas", text: "Next.js 14, React 18, TypeScript, GitHub, Vercel e Claude Code para automatizar PR, merge e conferência do deploy." }
          ]}
        />
      </section>

      <section className="card" style={pyStyles.card} aria-labelledby="nxv-fluxo">
        <h2 id="nxv-fluxo" style={pyStyles.h2}>
          2. Fluxo de publicação
        </h2>
        <p style={pyStyles.lead}>Do código na máquina ao site no ar, sem nenhum passo manual na Vercel.</p>
        <PyFlow accent={ACCENT} steps={fluxo} />
      </section>

      <section className="card" style={pyStyles.card} aria-labelledby="nxv-passos">
        <h2 id="nxv-passos" style={pyStyles.h2}>
          3. Como funciona: passo a passo
        </h2>
        <p style={pyStyles.lead}>Cada etapa lista as ferramentas usadas, o que foi feito e, entre aspas, a ideia central em uma frase.</p>
        <StepList
          accent={ACCENT}
          steps={passos.map((p) => ({
            title: p.title,
            tools: p.tools,
            pitch: p.pitch,
            detail: (
              <ul style={{ margin: 0, paddingLeft: "18px", display: "grid", gap: "4px" }}>
                {p.items.map((item, j) => (
                  <li key={j}>{item}</li>
                ))}
              </ul>
            )
          }))}
        />
      </section>

      <section className="card" style={pyStyles.card} aria-labelledby="nxv-arquitetura">
        <h2 id="nxv-arquitetura" style={pyStyles.h2}>
          4. Arquitetura do site
        </h2>
        <p style={pyStyles.lead}>Cada camada tem um papel e um lugar fixo no repositório.</p>
        <div style={{ overflowX: "auto", border: "1px solid #e2e8f0", borderRadius: "8px" }}>
          <table style={{ width: "100%", minWidth: "640px", borderCollapse: "collapse" }}>
            <thead>
              <tr>
                <th scope="col" style={th}>
                  Camada
                </th>
                <th scope="col" style={th}>
                  O que faz
                </th>
                <th scope="col" style={th}>
                  Onde
                </th>
              </tr>
            </thead>
            <tbody>
              {camadas.map((c) => (
                <tr key={c.camada}>
                  <th scope="row" style={{ ...td, fontWeight: 700, textAlign: "left", textTransform: "none", background: "transparent", whiteSpace: "nowrap" }}>
                    {c.camada}
                  </th>
                  <td style={td}>{c.oQueFaz}</td>
                  <td style={td}>
                    <code style={{ fontSize: "12px", color: "#1e3a8a" }}>{c.onde}</code>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div style={{ ...pyStyles.grid(240), marginTop: "18px" }}>
          {decisoes.map((d) => (
            <div key={d.titulo} style={pyStyles.box}>
              <h3 style={pyStyles.boxTitle}>{d.titulo}</h3>
              <p style={pyStyles.boxText}>{d.texto}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="card" style={pyStyles.card} aria-labelledby="nxv-codigo">
        <h2 id="nxv-codigo" style={pyStyles.h2}>
          5. Código (trechos do projeto)
        </h2>
        <p style={pyStyles.lead}>Trechos dos arquivos do repositório. Partes repetitivas foram abreviadas com &quot;...&quot;.</p>
        <PyCodeTabs
          files={[
            { id: "deploy", label: "Fluxo de deploy", code: codigoDeploy },
            { id: "fallback", label: "Dados reais ou sintéticos", code: codigoFallback },
            { id: "semente", label: "mock-random.ts", code: codigoSemente },
            { id: "redirects", label: "next.config.mjs", code: codigoRedirects },
            { id: "middleware", label: "middleware.ts", code: codigoMiddleware }
          ]}
        />
      </section>

      {/* Nota do apresentador: some quando o botão discreto do canto da tela oculta as notas. */}
      <section className="card presenter-only" style={pyStyles.card} aria-labelledby="nxv-apresentar">
        <h2 id="nxv-apresentar" style={pyStyles.h2}>
          6. Como apresentar
        </h2>
        <div style={pyStyles.grid(320)}>
          <div style={pyStyles.box}>
            <h3 style={pyStyles.boxTitle}>Fala de 30 segundos</h3>
            <p style={pyStyles.boxText}>
              &quot;Este portfólio também é um projeto: um site em Next.js 14 com TypeScript estrito, 44 páginas e dados sintéticos gerados no
              servidor. O código está no GitHub e a Vercel publica sozinha: cada branch ganha uma prévia e cada merge na main vai para produção em
              cerca de 80 segundos, sem nenhuma credencial no site público.&quot;
            </p>
          </div>
          <div style={pyStyles.box}>
            <h3 style={pyStyles.boxTitle}>Roteiro da demonstração ao vivo</h3>
            <ol style={{ margin: "6px 0 0", paddingLeft: "18px", display: "grid", gap: "4px" }}>
              {roteiroDemo.map((r) => (
                <li key={r} style={pyStyles.boxText}>
                  {r}
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>
    </div>
  );
}
