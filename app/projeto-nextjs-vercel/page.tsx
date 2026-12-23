import NextjsVercelProjectView from "@/components/nextjs-vercel-project-view";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "PROJETO NEXT.JS + VERCEL | Este portfólio",
  description:
    "O próprio portfólio como projeto: Next.js 14 com App Router e TypeScript estrito, dados sintéticos gerados no servidor e deploy automático na Vercel, com prévia por branch e produção a cada merge na main."
};

export default function ProjetoNextjsVercelPage() {
  return <NextjsVercelProjectView />;
}
