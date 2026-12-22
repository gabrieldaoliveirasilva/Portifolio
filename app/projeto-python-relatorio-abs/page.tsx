import PythonAbsReportView from "@/components/python-abs-report-view";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "PROJETO PYTHON | Relatório ABS (Automação Segura)",
  description:
    "Orquestrador Python de relatório automático: processo isolado, pacote de código verificado por SHA-256, lista fechada de chamadas externas e envio pelo Gmail."
};

export default function ProjetoPythonRelatorioAbsPage() {
  return <PythonAbsReportView />;
}
