"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import AppHeader from "@/components/app-header";
import { useAutoCollapseSidebar } from "@/components/use-auto-collapse-sidebar";

const LOAD_TIMEOUT_MS = 25000;

const sections = ["People Track", "Registro de presença", "ABS", "SPAN"] as const;
type PeopleSection = (typeof sections)[number];

// Os Web Apps originais rodam no Google Workspace da empresa e não são publicados neste portfólio.
// Uma seção só vira iframe se ganhar aqui um Web App público (conta própria, dados sintéticos).
const embeddedApps: Partial<Record<PeopleSection, string>> = {};

export default function PeopleWorkspace() {
  const [activeSection, setActiveSection] = useState<PeopleSection>("People Track");
  const { collapseSidebar, sidebarCollapsed, toggleSidebar } = useAutoCollapseSidebar("people-sidebar");
  const [iframeKey, setIframeKey] = useState(0);
  const [iframeStatus, setIframeStatus] = useState<"loading" | "ready" | "error">("loading");
  const activeAppUrl = embeddedApps[activeSection];
  const embeddedPageHasNativeHeader = Boolean(activeAppUrl);

  useEffect(() => {
    if (!activeAppUrl || iframeStatus !== "loading") return;

    const timeout = window.setTimeout(() => setIframeStatus("error"), LOAD_TIMEOUT_MS);
    return () => window.clearTimeout(timeout);
  }, [activeAppUrl, iframeKey, iframeStatus]);

  const retryEmbeddedApp = () => {
    setIframeStatus("loading");
    setIframeKey((current) => current + 1);
  };

  return (
    <>
      <div
        aria-hidden={embeddedPageHasNativeHeader}
        className={`people-app-header ${embeddedPageHasNativeHeader ? "collapsed" : ""}`}
      >
        <AppHeader title="People" />
      </div>

      <div className={`people-layout ${sidebarCollapsed ? "collapsed" : ""}`}>
      <aside className={`people-sidebar side-nav card ${sidebarCollapsed ? "collapsed" : ""}`}>
        <button
          aria-label={sidebarCollapsed ? "Expandir menu" : "Recolher menu"}
          className="side-collapse"
          onClick={toggleSidebar}
          type="button"
        >
          {sidebarCollapsed ? ">" : "<"}
        </button>

        <Link className="side-item side-oraculo-link" href="/">
          <span className="side-icon" aria-hidden="true">I</span>
          {!sidebarCollapsed && <span className="side-label">Início</span>}
          {!sidebarCollapsed && <span className="side-arrow" aria-hidden="true" />}
        </Link>

        <div className="people-menu-title">
          <span className="side-topic-letter" aria-hidden="true">P</span>
          {!sidebarCollapsed && <strong>PEOPLE</strong>}
        </div>

        <nav className="people-nav" aria-label="Menu People">
          {sections.map((section) => (
            <button
              aria-current={activeSection === section ? "page" : undefined}
              className={`side-item side-subitem ${activeSection === section ? "active" : ""}`}
              key={section}
              onClick={() => {
                setActiveSection(section);
                if (embeddedApps[section]) {
                  setIframeStatus("loading");
                  setIframeKey((current) => current + 1);
                  collapseSidebar();
                }
              }}
              type="button"
            >
              <span className="side-icon" aria-hidden="true">{section.slice(0, 1)}</span>
              {!sidebarCollapsed && <span className="side-label">{section}</span>}
              {!sidebarCollapsed && <span className="side-arrow" aria-hidden="true" />}
            </button>
          ))}
        </nav>
      </aside>

      <section className="people-content" aria-live="polite">
        {activeAppUrl ? (
          <section className="people-embed" aria-label={activeSection}>
            {iframeStatus === "loading" && (
              <div className="people-embed-state">
                <span className="packet-productivity-spinner" aria-hidden="true" />
                <strong>Carregando {activeSection}...</strong>
              </div>
            )}

            {iframeStatus === "error" && (
              <div className="people-embed-state" role="alert">
                <strong>Não foi possível abrir {activeSection}.</strong>
                <p>Verifique sua conexão e tente carregar o painel novamente.</p>
                <div className="people-embed-actions">
                  <button onClick={retryEmbeddedApp} type="button">Tentar novamente</button>
                  <a href={activeAppUrl} rel="noreferrer" target="_blank">Abrir em nova aba</a>
                </div>
              </div>
            )}

            <iframe
              allow="clipboard-read; clipboard-write; fullscreen"
              allowFullScreen
              className={iframeStatus === "ready" ? "ready" : ""}
              key={iframeKey}
              onError={() => setIframeStatus("error")}
              onLoad={() => setIframeStatus("ready")}
              src={activeAppUrl}
              title={activeSection}
            />
          </section>
        ) : (
          <section className="card people-section-placeholder">
            <span className="oraculo-option-eyebrow">People</span>
            <h2>{activeSection}</h2>
            <p>Ferramenta interna da operação, sem acesso público neste portfólio.</p>
          </section>
        )}
      </section>
      </div>
    </>
  );
}
