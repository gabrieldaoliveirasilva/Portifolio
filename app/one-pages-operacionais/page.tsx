import type { Metadata } from "next";
import AppsScriptHub, { type AppsScriptHubItem } from "@/components/apps-script-hub";

export const metadata: Metadata = {
  title: "One Pages Operacionais | ORACULO MG4"
};

const items = [
  {
    description: "Visao operacional consolidada do fluxo Inbound.",
    id: "inbound",
    title: "Inbound",
    url: ""
  },
  {
    description: "Acompanhamento operacional da produtividade das esteiras.",
    id: "produtividade-esteiras",
    title: "Produtividade Esteiras",
    url: ""
  },
  {
    description: "Visao operacional consolidada do fluxo Outbound.",
    id: "outbound",
    title: "Outbound",
    url: ""
  }
] as const satisfies readonly AppsScriptHubItem[];

export default function OnePagesOperacionaisPage() {
  return (
    <AppsScriptHub
      eyebrow="Operacao"
      items={items}
      title="One Pages Operacionais"
    />
  );
}
