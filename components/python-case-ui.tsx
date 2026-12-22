"use client";

// Blocos visuais compartilhados pelos sub-casos do Projeto Python (Caso 2 e Caso 3).
// Segue o padrão de estilos inline de python-project-view.tsx; sem dependências externas.
import { useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export const pyStyles = {
  page: { maxWidth: "1280px", margin: "0 auto", padding: "32px 36px 60px" } as CSSProperties,
  card: { padding: "32px", marginBottom: "28px" } as CSSProperties,
  h2: { fontSize: "22px", color: "#0f172a", margin: "0 0 16px", fontWeight: 800 } as CSSProperties,
  lead: { fontSize: "13px", color: "#64748b", margin: "-8px 0 18px", lineHeight: 1.6 } as CSSProperties,
  grid: (min: number): CSSProperties => ({
    display: "grid",
    gridTemplateColumns: `repeat(auto-fit, minmax(${min}px, 1fr))`,
    gap: "16px"
  }),
  box: { background: "#f8fafc", padding: "18px", borderRadius: "8px", border: "1px solid #e2e8f0" } as CSSProperties,
  boxTitle: { fontSize: "14px", color: "#0f172a", margin: "6px 0 4px", fontWeight: 700 } as CSSProperties,
  boxText: { fontSize: "12.5px", color: "#475569", lineHeight: 1.65, margin: 0 } as CSSProperties
};

export function PyCaseTopBar({ onBack }: { onBack?: () => void }) {
  const router = useRouter();
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px", flexWrap: "wrap", gap: "12px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
        <button
          onClick={() => {
            if (onBack) onBack();
            else if (typeof window !== "undefined" && window.history.length > 1) router.back();
            else router.push("/");
          }}
          style={{
            background: "#ffffff",
            border: "1px solid #cbd5e1",
            borderRadius: "6px",
            padding: "6px 14px",
            cursor: "pointer",
            fontSize: "13px",
            fontWeight: 700,
            color: "#1e3048"
          }}
          title="Voltar à página anterior"
          type="button"
        >
          ← Voltar à página anterior
        </button>
        <Link
          href="/"
          style={{
            fontSize: "13px",
            fontWeight: 600,
            color: "#64748b",
            textDecoration: "none",
            padding: "6px 10px",
            borderRadius: "6px",
            background: "#f8fafc",
            border: "1px solid #e2e8f0"
          }}
        >
          🏠 Capa Principal
        </Link>
      </div>
      <span style={{ fontSize: "12px", fontWeight: 700, color: "#166534", background: "#f0fdf4", padding: "4px 10px", borderRadius: "999px" }}>
        ✓ Dados sintéticos · identificadores anonimizados
      </span>
    </div>
  );
}

export function PyHero({
  accent,
  kicker,
  title,
  description,
  highlights
}: {
  accent: string;
  kicker: string;
  title: string;
  description: ReactNode;
  highlights: { label: string; value: string; note: string }[];
}) {
  return (
    <div
      className="card"
      style={{ padding: "36px", marginBottom: "28px", borderLeft: `6px solid ${accent}`, background: "#ffffff", borderRadius: "12px" }}
    >
      <span
        style={{
          fontSize: "11px",
          fontWeight: 800,
          letterSpacing: "0.08em",
          color: accent,
          textTransform: "uppercase",
          background: "#f1f5f9",
          padding: "4px 10px",
          borderRadius: "999px"
        }}
      >
        {kicker}
      </span>
      <h1 style={{ fontSize: "30px", fontWeight: 900, color: "#0f172a", margin: "12px 0", letterSpacing: "-0.02em" }}>{title}</h1>
      <p style={{ fontSize: "15.5px", color: "#475569", lineHeight: 1.6, margin: "0 0 24px", maxWidth: "900px" }}>{description}</p>
      <div style={pyStyles.grid(200)}>
        {highlights.map((h) => (
          <div key={h.label} style={{ background: "#f8fafc", padding: "14px 16px", borderRadius: "8px", border: "1px solid #e2e8f0" }}>
            <span style={{ fontSize: "10px", fontWeight: 800, color: "#64748b", textTransform: "uppercase" }}>{h.label}</span>
            <strong style={{ display: "block", fontSize: "19px", color: "#0f172a", marginTop: "2px" }}>{h.value}</strong>
            <small style={{ color: "#64748b", fontSize: "11px" }}>{h.note}</small>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Fluxo horizontal de etapas numeradas (quebra em linhas no mobile). */
export function PyFlow({ steps, accent }: { steps: { title: string; detail: string }[]; accent: string }) {
  return (
    <ol style={{ listStyle: "none", padding: 0, margin: 0, ...pyStyles.grid(170) }}>
      {steps.map((s, i) => (
        <li key={s.title} style={{ ...pyStyles.box, position: "relative" }}>
          <span
            aria-hidden="true"
            style={{
              display: "inline-flex",
              width: "24px",
              height: "24px",
              borderRadius: "50%",
              background: accent,
              color: "#ffffff",
              fontSize: "12px",
              fontWeight: 800,
              alignItems: "center",
              justifyContent: "center"
            }}
          >
            {i + 1}
          </span>
          <h4 style={pyStyles.boxTitle}>{s.title}</h4>
          <p style={pyStyles.boxText}>{s.detail}</p>
        </li>
      ))}
    </ol>
  );
}

/** Bloco de código com abas e botão de copiar. Conteúdo sempre sanitizado. */
export function PyCodeTabs({ files }: { files: { id: string; label: string; code: string }[] }) {
  const [active, setActive] = useState(files[0]?.id ?? "");
  const [copied, setCopied] = useState(false);
  const current = files.find((f) => f.id === active) ?? files[0];
  if (!current) return null;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(current.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div style={{ background: "#0f172a", borderRadius: "10px", overflow: "hidden" }}>
      <div
        role="tablist"
        aria-label="Arquivos de código"
        style={{ display: "flex", flexWrap: "wrap", gap: "6px", alignItems: "center", padding: "10px 12px", background: "#1e293b" }}
      >
        {files.map((f) => (
          <button
            aria-selected={f.id === current.id}
            key={f.id}
            onClick={() => setActive(f.id)}
            role="tab"
            style={{
              padding: "6px 12px",
              borderRadius: "6px",
              border: "none",
              fontSize: "12px",
              fontWeight: 700,
              cursor: "pointer",
              background: f.id === current.id ? "#0284c7" : "transparent",
              color: f.id === current.id ? "#ffffff" : "#cbd5e1"
            }}
            type="button"
          >
            {f.label}
          </button>
        ))}
        <button
          onClick={copy}
          style={{
            marginLeft: "auto",
            padding: "6px 12px",
            borderRadius: "6px",
            border: "1px solid #334155",
            background: copied ? "#166534" : "#0f172a",
            color: "#ffffff",
            fontSize: "12px",
            fontWeight: 700,
            cursor: "pointer"
          }}
          type="button"
        >
          {copied ? "✓ Copiado" : "📋 Copiar"}
        </button>
      </div>
      <pre
        role="tabpanel"
        style={{ margin: 0, padding: "18px 20px", overflowX: "auto", fontSize: "12.5px", lineHeight: 1.6, color: "#e2e8f0", maxHeight: "560px" }}
      >
        <code>{current.code}</code>
      </pre>
    </div>
  );
}

/** Terminal simulado: saída de log fictícia, só para ilustração. */
export function PyTerminal({ title, lines }: { title: string; lines: string[] }) {
  return (
    <figure style={{ margin: 0, background: "#020617", borderRadius: "10px", overflow: "hidden", border: "1px solid #1e293b" }}>
      <figcaption style={{ padding: "8px 14px", background: "#0f172a", color: "#94a3b8", fontSize: "12px", fontWeight: 700 }}>
        {title} <span style={{ color: "#64748b", fontWeight: 500 }}>· saída simulada</span>
      </figcaption>
      <pre style={{ margin: 0, padding: "14px 16px", overflowX: "auto", fontSize: "12px", lineHeight: 1.65, color: "#cbd5e1" }}>
        {lines.join("\n")}
      </pre>
    </figure>
  );
}
