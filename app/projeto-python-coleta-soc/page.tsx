import PythonSocColetaView from "@/components/python-soc-coleta-view";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "PROJETO PYTHON | Pipeline SOC (ETL Sheets)",
  description:
    "ETL em Python com gspread: leitura em lote da planilha diária de SOCs, janela móvel de 30 dias, fechamentos semanais, backup CSV e reescrita da Base do relatório semanal."
};

export default function ProjetoPythonColetaSocPage() {
  return <PythonSocColetaView />;
}
