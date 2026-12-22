import AppsScriptDashGerencialView from "@/components/apps-script-dash-gerencial-view";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "PROJETO APPS SCRIPT | Dash Gerencial Inbound",
  description:
    "Web App em Google Apps Script com descarga de veículos, aderência à programação, AWT, pontualidade e backlog do stage-in contra a capacidade de packing. Demonstração interativa com dados sintéticos."
};

export default function ProjetoAppsScriptDashGerencialPage() {
  return <AppsScriptDashGerencialView />;
}
