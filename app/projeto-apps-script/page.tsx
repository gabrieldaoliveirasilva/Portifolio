import AppsScriptProjectView from "@/components/apps-script-project-view";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "PROJETO APPS SCRIPT | Leftover Control",
  description:
    "Web App em Google Apps Script que antecipa sobras (leftover) por destino antes do corte de CPT e projeta posições de pallet e veículos das próximas 12 horas. Demonstração interativa com dados sintéticos, cache em blocos no CacheService e trava com LockService."
};

export default function ProjetoAppsScriptPage() {
  return <AppsScriptProjectView />;
}
