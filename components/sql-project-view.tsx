"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import SqlExpedicaoView from "@/components/sql-expedicao-view";
import SqlProdutividadeView from "@/components/sql-produtividade-view";

interface SqlProjectViewProps {
  onBackToCapa?: () => void;
}

export default function SqlProjectView({ onBackToCapa }: SqlProjectViewProps = {}) {
  const router = useRouter();
  const [activeQuery, setActiveQuery] = useState<"query1" | "query2">("query1");

  return (
    <div style={{ maxWidth: "1280px", margin: "0 auto", padding: "32px 36px 60px" }}>
      {/* Top Breadcrumb & Navigation */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px", flexWrap: "wrap", gap: "12px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <button
            onClick={() => {
              if (onBackToCapa) {
                onBackToCapa();
              } else if (typeof window !== "undefined" && window.history.length > 1) {
                router.back();
              } else {
                router.push("/");
              }
            }}
            style={{
              background: "#ffffff",
              border: "1px solid #cbd5e1",
              borderRadius: "6px",
              padding: "6px 14px",
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              fontSize: "13px",
              fontWeight: 700,
              color: "#1e3048",
              boxShadow: "0 1px 2px rgba(0, 0, 0, 0.05)"
            }}
            type="button"
            title="Voltar à página anterior"
          >
            ← Voltar à página anterior
          </button>

          <Link
            href="/"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "5px",
              fontSize: "13px",
              fontWeight: 600,
              color: "#64748b",
              textDecoration: "none",
              padding: "6px 10px",
              borderRadius: "6px",
              background: "#f8fafc",
              border: "1px solid #e2e8f0"
            }}
            title="Ir para a Capa Principal"
          >
            🏠 Capa Principal
          </Link>
        </div>
        <Link
          href="/portal"
          style={{
            fontSize: "13px",
            fontWeight: 600,
            color: "#2563eb",
            textDecoration: "underline"
          }}
        >
          Acessar Portal Completo (Hub) ↗
        </Link>
      </div>

      {/* Query Selector Tabs Bar */}
      <div
        style={{
          display: "flex",
          gap: "12px",
          marginBottom: "24px",
          background: "#f1f5f9",
          padding: "6px",
          borderRadius: "10px",
          border: "1px solid #e2e8f0"
        }}
      >
        <button
          onClick={() => setActiveQuery("query1")}
          style={{
            flex: 1,
            padding: "12px 18px",
            borderRadius: "8px",
            border: "none",
            background: activeQuery === "query1" ? "#ffffff" : "transparent",
            color: activeQuery === "query1" ? "#0f172a" : "#64748b",
            fontWeight: activeQuery === "query1" ? 800 : 600,
            fontSize: "13.5px",
            cursor: "pointer",
            boxShadow: activeQuery === "query1" ? "0 2px 8px rgba(0,0,0,0.06)" : "none",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "8px",
            transition: "all 0.2s ease"
          }}
          type="button"
        >
          <span>📐</span>
          <span>Consulta 1: Produtividade por operador nas esteiras</span>
        </button>

        <button
          onClick={() => setActiveQuery("query2")}
          style={{
            flex: 1,
            padding: "12px 18px",
            borderRadius: "8px",
            border: "none",
            background: activeQuery === "query2" ? "#ffffff" : "transparent",
            color: activeQuery === "query2" ? "#0f172a" : "#64748b",
            fontWeight: activeQuery === "query2" ? 800 : 600,
            fontSize: "13.5px",
            cursor: "pointer",
            boxShadow: activeQuery === "query2" ? "0 2px 8px rgba(0,0,0,0.06)" : "none",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "8px",
            transition: "all 0.2s ease"
          }}
          type="button"
        >
          <span>🚚</span>
          <span>Consulta 2: Histórico de Expedição (Linehaul de origem)</span>
        </button>
      </div>

      {/* ==================================================================================
          VIEW CONSULTA 1: PRODUTIVIDADE POR OPERADOR NAS ESTEIRAS
          Conteúdo em components/sql-produtividade-view.tsx.
          ================================================================================== */}
      {activeQuery === "query1" && <SqlProdutividadeView />}

      {/* ==================================================================================
          VIEW CONSULTA 2: HISTÓRICO DE EXPEDIÇÃO (LINEHAUL DE ORIGEM)
          Conteúdo em components/sql-expedicao-view.tsx (versão condensada e anonimizada).
          ================================================================================== */}
      {activeQuery === "query2" && <SqlExpedicaoView />}

      {/* Seção Final: Governança & Padrões do Case */}
      <div className="card" style={{ padding: "32px" }}>
        <h2 style={{ fontSize: "20px", color: "#0f172a", margin: "0 0 16px", fontWeight: 800 }}>
          O que as duas consultas têm em comum
        </h2>

        <div
          style={{
            background: "#eff6ff",
            border: "1px solid #bfdbfe",
            padding: "20px 24px",
            borderRadius: "8px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "14px"
          }}
        >
          <div>
            <strong style={{ fontSize: "13px", color: "#1e40af", display: "block", marginBottom: "4px" }}>
              Dados confiáveis para a operação e para a gestão
            </strong>
            <p style={{ fontSize: "12.5px", color: "#1e3a8a", margin: 0, lineHeight: 1.6 }}>
              Leitura só do período necessário (<em>Partition Pruning</em>, Consulta 1), deduplicação com <em>Window Functions</em>,
              agregação condicional em uma única leitura, proteção com <code>TRY_CAST</code> e datas no fuso <code>America/Sao_Paulo</code>.
            </p>
          </div>
          <span
            style={{
              fontSize: "12px",
              fontWeight: 700,
              color: "#1e40af",
              background: "#dbeafe",
              padding: "6px 14px",
              borderRadius: "6px",
              whiteSpace: "nowrap"
            }}
          >
            SQL · Trino / Presto
          </span>
        </div>
      </div>
    </div>
  );
}
