// AI maintenance map: source of truth for GEROT groups, labels and canonical slugs.
// Implemented pages live in app/(gerot)/gerot-<slug>.
export type GerotNavItem = {
  label: string;
  slug: string;
  children?: GerotNavItem[];
};

export type GerotNavGroup = {
  label: string;
  slug: string;
  icon: string;
  items: GerotNavItem[];
};

export const gerotNavigation: GerotNavGroup[] = [
  {
    label: "Cost",
    slug: "cost",
    icon: "$",
    items: [
      { label: "CPT on Time", slug: "cpt-on-time" },
      { label: "Conversão de Sacas", slug: "conversao-de-sacas" },
      { label: "SPR", slug: "spr" },
      { label: "Produção de Saca", slug: "producao-de-saca" }
    ]
  },
  {
    label: "Quality & HSE",
    slug: "quality-hse",
    icon: "Q",
    items: [
      { label: "FIFO Broken", slug: "fifo-broken" },
      { label: "% Mis-routing", slug: "mis-routing" },
      { label: "% Mis-scanning (SoC>LMH)", slug: "mis-scanning-soc-lmh" }
    ]
  },
  {
    label: "Speed",
    slug: "speed",
    icon: "S",
    items: [
      {
        label: "LEFTOVER",
        slug: "leftover",
        children: [
          { label: "D0", slug: "leftover-d0" },
          { label: "Histórico", slug: "leftover-historico" }
        ]
      },
      { label: "Average Waiting Time - LH (FMH + Intersoc) [h]", slug: "average-waiting-time-lh" },
      { label: "Lead Time - Received to Packed (by received date)", slug: "lead-time-received-to-packed" },
      { label: "Lead Time - Received to Handover - Inter-SoC", slug: "lead-time-received-to-handover" },
      { label: "Packed on time", slug: "packed-on-time" },
      { label: "% Backlog Inbounded (>= 24h)", slug: "backlog-inbounded" }
    ]
  }
];

export function flattenGerotItems(items: GerotNavItem[]): GerotNavItem[] {
  return items.flatMap((item) => item.children?.length ? flattenGerotItems(item.children) : [item]);
}

export function gerotPath(itemSlug: string) {
  return `/gerot-${itemSlug}`;
}

export function getGerotPageByPath(pathname: string) {
  const prefix = "/gerot-";
  if (!pathname.startsWith(prefix)) return null;

  const itemSlug = pathname.slice(prefix.length).replace(/^\/+|\/+$/g, "");
  if (!itemSlug) return null;

  for (const group of gerotNavigation) {
    const item = flattenGerotItems(group.items).find((entry) => entry.slug === itemSlug);
    if (item) return { group, item };
  }

  return null;
}
