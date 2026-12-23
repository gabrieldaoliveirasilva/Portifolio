"use client";

// Botão discreto, no canto inferior direito, que oculta ou mostra as notas do apresentador
// (elementos com a classe "presenter-only"). O estado vai no rótulo e no ícone, não só na cor.
import { useEffect, useState } from "react";
import { PRESENTER_NOTES_ATTRIBUTE, PRESENTER_NOTES_STORAGE_KEY } from "@/lib/presenter-notes";

export default function PresenterNotesToggle() {
  const [hidden, setHidden] = useState(false);

  // O script do <head> já aplicou a escolha salva; aqui só sincroniza o botão com ela.
  useEffect(() => {
    setHidden(document.documentElement.hasAttribute(PRESENTER_NOTES_ATTRIBUTE));
  }, []);

  function toggle() {
    const next = !hidden;
    setHidden(next);
    if (next) {
      document.documentElement.setAttribute(PRESENTER_NOTES_ATTRIBUTE, "");
    } else {
      document.documentElement.removeAttribute(PRESENTER_NOTES_ATTRIBUTE);
    }
    try {
      if (next) {
        localStorage.setItem(PRESENTER_NOTES_STORAGE_KEY, "1");
      } else {
        localStorage.removeItem(PRESENTER_NOTES_STORAGE_KEY);
      }
    } catch {
      // Navegador sem localStorage (modo restrito): a escolha vale só até recarregar a página.
    }
  }

  const label = hidden ? "Mostrar notas do apresentador" : "Ocultar notas do apresentador";

  return (
    <button aria-label={label} aria-pressed={hidden} className="presenter-toggle" onClick={toggle} title={label} type="button">
      <svg aria-hidden="true" fill="none" height="16" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" viewBox="0 0 24 24" width="16">
        <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
        <circle cx="12" cy="12" r="3" />
        {hidden && <line x1="3" x2="21" y1="3" y2="21" />}
      </svg>
    </button>
  );
}
