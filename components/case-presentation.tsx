// Blocos de apresentação comuns às páginas de projeto: resumo executivo, passo a passo e fala de apresentação.
// Pensados para leitura gerencial: uma ideia por linha, ferramentas em etiquetas e estado sempre em texto.
import type { CSSProperties, ReactNode } from "react";

const box: CSSProperties = { background: "#f8fafc", padding: "16px 18px", borderRadius: "8px", border: "1px solid #e2e8f0" };

const chip: CSSProperties = {
  display: "inline-block",
  fontSize: "11px",
  fontWeight: 700,
  color: "#334155",
  background: "#ffffff",
  border: "1px solid #e2e8f0",
  borderRadius: "999px",
  padding: "2px 9px"
};

/** Resumo executivo: Problema, Solução, Resultado e Ferramentas, uma frase cada. */
export function ExecutiveSummary({ items, accent }: { items: { label: string; text: ReactNode }[]; accent: string }) {
  return (
    <dl style={{ margin: 0, display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(240px, 100%), 1fr))", gap: "14px" }}>
      {items.map((it) => (
        <div key={it.label} style={{ ...box, borderTop: `3px solid ${accent}` }}>
          <dt style={{ fontSize: "11px", fontWeight: 800, color: accent, textTransform: "uppercase", letterSpacing: "0.05em" }}>{it.label}</dt>
          <dd style={{ margin: "6px 0 0", fontSize: "13.5px", color: "#1e293b", lineHeight: 1.6 }}>{it.text}</dd>
        </div>
      ))}
    </dl>
  );
}

export type CaseStep = { title: string; detail: ReactNode; tools?: string[]; pitch?: string };

/** Passo a passo numerado, com ferramentas/técnicas em etiquetas. */
export function StepList({ steps, accent }: { steps: CaseStep[]; accent: string }) {
  return (
    <ol style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: "10px" }}>
      {steps.map((s, i) => (
        <li key={s.title} style={{ ...box, display: "grid", gridTemplateColumns: "28px 1fr", gap: "12px", alignItems: "start" }}>
          <span
            aria-hidden="true"
            style={{
              display: "inline-flex",
              width: "28px",
              height: "28px",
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
          <div style={{ minWidth: 0 }}>
            <h3 style={{ fontSize: "14.5px", color: "#0f172a", margin: "4px 0 4px", fontWeight: 700 }}>
              <span style={{ position: "absolute", width: "1px", height: "1px", overflow: "hidden", clip: "rect(0 0 0 0)" }}>Etapa {i + 1}: </span>
              {s.title}
            </h3>
            {/* div (e não p): o detalhe pode conter listas. */}
            <div style={{ fontSize: "13px", color: "#475569", lineHeight: 1.6, margin: 0 }}>{s.detail}</div>
            {s.tools && s.tools.length > 0 && (
              <ul aria-label="Técnicas" style={{ listStyle: "none", padding: 0, margin: "8px 0 0", display: "flex", flexWrap: "wrap", gap: "6px" }}>
                {s.tools.map((t) => (
                  <li key={t} style={chip}>
                    {t}
                  </li>
                ))}
              </ul>
            )}
            {s.pitch && (
              <p style={{ margin: "10px 0 0", fontSize: "12.5px", color: "#78350f", background: "#fffbeb", border: "1px solid #fde68a", borderRadius: "6px", padding: "8px 10px", lineHeight: 1.55 }}>
                &quot;{s.pitch}&quot;
              </p>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}

/** Fala curta para apresentação, exibida só entre aspas (o título é opcional). */
export function PitchBox({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <div
      style={{
        marginTop: "16px",
        fontSize: "13px",
        color: "#78350f",
        background: "#fffbeb",
        border: "1px solid #fde68a",
        borderRadius: "8px",
        padding: "12px 14px",
        lineHeight: 1.6
      }}
    >
      {title && <strong>{title}: </strong>}
      {children}
    </div>
  );
}
