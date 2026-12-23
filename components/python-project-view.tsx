"use client";

// Caso 1 do Projeto Python: pipeline de coleta de TOs (Ordens de Transporte) e gravação no Google Sheets.
// Formato de apresentação gerencial: resumo executivo, passo a passo, decisões, código e execução em produção.
// Credenciais, IDs e endpoints do código de exemplo são fictícios.
import { ExecutiveSummary, PitchBox, StepList } from "@/components/case-presentation";
import type { CaseStep } from "@/components/case-presentation";
import { PyCaseTopBar, PyCodeTabs, PyHero, pyStyles } from "@/components/python-case-ui";

interface PythonProjectViewProps {
  onBackToCapa?: () => void;
}

const ACCENT = "#2563eb";

const sanitizedPythonCode = `# -*- coding: utf-8 -*-
"""
ROBÔ DE EXTRAÇÃO E INGESTÃO DE ORDENS DE TRANSPORTE (TOs)
Stack: Python 3.11 | Requests (SSO/CSRF) | Pandas | Google Sheets API v4
Objetivo: Coleta automatizada de dados em tempo real e atualização de matrizes logísticas.
Compliance: Todas as credenciais e endpoints proprietários foram descaracterizados.
"""

import os
import json
import hashlib
import time
import logging
import sys
from datetime import datetime, timezone, timedelta
import pandas as pd
from google.oauth2 import service_account
from googleapiclient.discovery import build

# ======================================================================================
# CONFIGURAÇÕES E PARÂMETROS OPERACIONAIS (SANITIZADOS / VIA ENV)
# ======================================================================================
# Identificador da estação / hub de triagem (ex: Hub Regional)
TARGET_STATION = int(os.getenv("TARGET_STATION_ID", "10401"))

# Credenciais de serviço (recomenda-se carregar de cofre de segredos / variáveis de ambiente)
AUTH_USER = os.getenv("OPS_BOT_USER", "svc_ops_collector")
AUTH_PASS = os.getenv("OPS_BOT_PASS", "SuaSenhaSeguraAqui")

# Planilha de destino e aba de trabalho
SPREADSHEET_ID = os.getenv("TARGET_SPREADSHEET_ID", "1aBcDeFgHiJkLmNoPqRsTuVwXyZ_EXEMPLO")
SHEET_NAME = "tos_packed"

# Configuração de Fuso Horário Brasil (UTC-3)
BRT = timezone(timedelta(hours=-3))
SCOPES = ["https://www.googleapis.com/auth/spreadsheets"]

# Service Account do Google Cloud (GCP)
# Carregada a partir de arquivo local ou variável de ambiente em produção
SA_INFO = {
    "type": "service_account",
    "project_id": os.getenv("GCP_PROJECT_ID", "logistics-ops-bi"),
    "private_key_id": os.getenv("GCP_PRIVATE_KEY_ID", "mock-private-key-id"),
    "private_key": os.getenv(
        "GCP_PRIVATE_KEY",
        "-----BEGIN PRIVATE KEY-----\\n[CHAVE_PRIVADA_MOCK_PROTEGIDA]\\n-----END PRIVATE KEY-----\\n"
    ),
    "client_email": os.getenv("GCP_CLIENT_EMAIL", "bot-ingestao@logistics-ops-bi.iam.gserviceaccount.com"),
    "client_id": os.getenv("GCP_CLIENT_ID", "000000000000000000000"),
    "auth_uri": "https://accounts.google.com/o/oauth2/auth",
    "token_uri": "https://oauth2.googleapis.com/token",
}

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [LOGISTICS BOT - INGESTION] %(message)s",
    datefmt="%H:%M:%S",
    force=True,
    stream=sys.stdout
)
log = logging.getLogger("ops_bot")


def main():
    import requests
    inicio_total = time.time()
    session = requests.Session()

    # ----------------------------------------------------------------------------------
    # 1. AUTENTICAÇÃO SSO & GERENCIAMENTO DE SESSÃO COM CSRF
    # ----------------------------------------------------------------------------------
    log.info("🔐 [1/3] Realizando autenticação SSO na plataforma operacional...")
    csrf_token = hashlib.md5(str(time.time()).encode()).hexdigest()
    session.cookies.set("csrftoken", csrf_token, domain=".empresa-logistica.internal")

    headers_auth = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/124.0.0.0 Safari/537.36",
        "Origin": "https://auth.empresa-logistica.internal",
        "Referer": "https://auth.empresa-logistica.internal/login",
        "Content-Type": "application/json",
        "X-CSRFToken": csrf_token,
    }

    # A API de login espera a senha já em hash; o hash não é uma camada de segurança.
    payload = {
        "username": AUTH_USER,
        "password": hashlib.md5(AUTH_PASS.encode()).hexdigest(),
    }

    login_endpoint = "https://auth.empresa-logistica.internal/api/auth/login"
    resp = session.post(
        login_endpoint,
        params={"next": "https://portal.empresa-logistica.internal/api/session/callback"},
        json=payload,
        headers=headers_auth,
        timeout=20
    )
    dados_sso = resp.json().get("data", {})
    token = (
        dados_sso.get("code")
        or dados_sso.get("auth_code")
        or dados_sso.get("nonce")
        or dados_sso.get("token")
    )
    redirect_url = dados_sso.get("redirect_url")
    callback_url = (
        redirect_url
        if redirect_url
        else f"https://portal.empresa-logistica.internal/api/session/callback?code={token}"
    )

    session.get(callback_url, timeout=20, allow_redirects=True)
    log.info("🔓 Login efetuado com sucesso!")

    # ----------------------------------------------------------------------------------
    # 2. COLETA DE TRANSPORT ORDERS (TOs) EM LOTES PAGINADOS
    # Status 1: Packing (Em embalagem) | Status 2: Packed (Embalado/Concluído)
    # ----------------------------------------------------------------------------------
    log.info("📦 [2/3] Coletando TOs da estação %s em lotes de 500...", TARGET_STATION)
    headers_ops = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/124.0.0.0 Safari/537.36",
        "Referer": "https://portal.empresa-logistica.internal/",
        "app": "Ops Portal",
        "station-id": str(TARGET_STATION),
    }

    url_search = "https://portal.empresa-logistica.internal/api/outbound/transfer-orders/search"
    todos_itens = []

    for status in [1, 2]:
        pageno = 1
        status_itens = []
        while True:
            params = {
                "pageno": pageno,
                "count": 500,
                "status": status,
                "station_id": TARGET_STATION,
            }
            r = session.get(url_search, params=params, headers=headers_ops, timeout=25)
            r_data = r.json().get("data", {})
            itens = r_data.get("list", [])
            total = r_data.get("total", 0)
            status_itens.extend(itens)
            log.info("   ∟ Status %s: página %s (%s de %s registros)...", status, pageno, len(status_itens), total)

            # Condição de encerramento da paginação
            if len(itens) < 500 or len(status_itens) >= total:
                break
            pageno += 1
            time.sleep(0.3)  # Rate limiting para evitar sobrecarga no servidor

        todos_itens.extend(status_itens)

    log.info("✅ Coleta concluída: %s registros capturados.", len(todos_itens))

    # Formatação das colunas com tratamento de Timestamp UTC-3
    def fmt_time(ts, is_complete=False):
        if ts and isinstance(ts, (int, float)) and ts > 0:
            return datetime.fromtimestamp(ts, tz=BRT).strftime("%Y-%m-%d %H:%M:%S")
        if is_complete:
            return "1899-12-30 00:00:00"  # Padrão para datas zeradas em planilhas
        return ""

    ts_coleta = datetime.now(BRT).strftime("%Y-%m-%d %H:%M:%S")
    linhas = []
    for it in todos_itens:
        linhas.append({
            "TO Number": it.get("to_number", ""),
            "TO Status": it.get("status", ""),
            "Receiver Name": it.get("receiver", ""),
            "TO Order Quantity": it.get("quantity", ""),
            "Operator": it.get("operator", ""),
            "Create Time": fmt_time(it.get("ctime")),
            "Complete Time": fmt_time(it.get("complete_time"), is_complete=True),
            "Staging Area ID": it.get("staging_area_id", "-") if it.get("staging_area_id") else "-",
            "dest_station_name": it.get("dest_station_name", ""),
            "Pack_name": it.get("pack_name", ""),
            "collected_at": ts_coleta,
        })

    # Tratamento e Deduplicação com Pandas
    df = pd.DataFrame(linhas)
    if not df.empty:
        df = df.drop_duplicates(subset=["TO Number"], keep="first")

    matriz_final = [df.columns.tolist()] + df.astype(str).values.tolist()

    # ----------------------------------------------------------------------------------
    # 3. GRAVAÇÃO DE ALTA VELOCIDADE VIA GOOGLE SHEETS API V4 (COLUNAS A:K)
    # ----------------------------------------------------------------------------------
    log.info("📊 [3/3] Gravando %s TOs na aba '%s' da planilha...", len(df), SHEET_NAME)
    creds = service_account.Credentials.from_service_account_info(SA_INFO, scopes=SCOPES)
    sheets_service = build("sheets", "v4", credentials=creds, cache_discovery=False)

    # Limpeza seletiva: limpa apenas as 11 colunas de dados (A:K),
    # preservando intactas todas as fórmulas de L em diante.
    sheets_service.spreadsheets().values().clear(
        spreadsheetId=SPREADSHEET_ID,
        range=f"'{SHEET_NAME}'!A:K"
    ).execute()

    # Gravação em lote único (Batch Write)
    sheets_service.spreadsheets().values().update(
        spreadsheetId=SPREADSHEET_ID,
        range=f"'{SHEET_NAME}'!A1",
        valueInputOption="RAW",
        body={"values": matriz_final}
    ).execute()

    tempo_total = time.time() - inicio_total
    log.info("=" * 65)
    log.info(">>> 🚀 CICLO FINALIZADO COM SUCESSO EM %.1f SEGUNDOS (%s TOs) <<<", tempo_total, len(df))
    log.info("=" * 65)


if __name__ == "__main__":
    main()
`;

const etapas: CaseStep[] = [
  {
    title: "Agendamento",
    detail: <>O motor de agendamento do ambiente corporativo de notebooks dispara o script em intervalos regulares, numa VM dedicada.</>,
    tools: ["Schedule", "VM dedicada"]
  },
  {
    title: "Login na plataforma",
    detail: <>Abre uma sessão, gera o token CSRF e autentica com um usuário de serviço. As credenciais vêm de variáveis de ambiente.</>,
    tools: ["requests.Session", "CSRF", "os.getenv"]
  },
  {
    title: "Coleta paginada",
    detail: (
      <>
        Busca as TOs nos status Packing (em embalagem) e Packed (embaladas), em páginas de 500, até o fim da fila, com pausa de 0,3 s entre
        chamadas.
      </>
    ),
    tools: ["Paginação", "Rate limiting"]
  },
  {
    title: "Tratamento",
    detail: <>Converte os horários para o fuso de Brasília, monta 11 colunas padronizadas e remove TOs duplicadas.</>,
    tools: ["Pandas", "drop_duplicates", "UTC-3"]
  },
  {
    title: "Gravação na planilha",
    detail: <>Limpa só as colunas A:K e grava tudo numa única chamada. As fórmulas de L em diante continuam intactas.</>,
    tools: ["Google Sheets API v4", "Service Account", "Gravação em lote"]
  },
  {
    title: "Registro da execução",
    detail: <>Cada ciclo registra em log o tempo total e a quantidade de TOs gravadas.</>,
    tools: ["logging"]
  }
];

const decisoes = [
  {
    title: "Fórmulas da planilha preservadas",
    text: "A supervisão já usava fórmulas de produtividade e SLA a partir da coluna L. O pipeline só limpa e grava A:K."
  },
  {
    title: "Coleta sem sobrecarregar o sistema",
    text: "Páginas de 500 registros, parada pelo total informado pela API e pausa curta entre chamadas."
  },
  {
    title: "Uma linha por TO",
    text: "drop_duplicates pelo número da TO evita contagem dupla quando a mesma TO aparece em duas páginas."
  },
  {
    title: "Segredos fora do código",
    text: "Usuário, senha e chave da Service Account vêm do ambiente de execução; o código publicado usa apenas valores fictícios."
  }
];

const producao = [
  { title: "Infraestrutura", text: "VM dedicada no ambiente corporativo de notebooks, sem depender do computador de ninguém." },
  { title: "Agendamento", text: "Execução em intervalos regulares, cobrindo os turnos T1, T2 e T3." },
  { title: "Segurança", text: "Roda na rede privada da empresa, com credenciais injetadas pelo ambiente." },
  { title: "Monitoramento", text: "Log por execução no fuso de Brasília, com tempo de ciclo e quantidade de TOs." }
];

export default function PythonProjectView({ onBackToCapa }: PythonProjectViewProps = {}) {
  return (
    <div style={pyStyles.page}>
      <PyCaseTopBar onBack={onBackToCapa} />

      <PyHero
        accent={ACCENT}
        description={
          <>
            Pipeline em Python que faz login na plataforma operacional, coleta as Ordens de Transporte (TOs) em embalagem e embaladas e atualiza a
            planilha de acompanhamento do turno em segundos, sem exportação manual.
          </>
        }
        highlights={[
          { label: "Ciclo completo", value: "< 15 segundos", note: "Coleta, tratamento e gravação" },
          { label: "Coleta", value: "Lotes de 500", note: "Paginação até o fim da fila" },
          { label: "Planilha", value: "Só colunas A:K", note: "Fórmulas de L em diante preservadas" },
          { label: "Economia", value: "+15h / semana", note: "Sem exportação manual" }
        ]}
        kicker="Caso 1 · Python · RPA e ingestão de dados"
        title="Pipeline de TOs: da plataforma operacional à planilha, sem exportação manual"
      />

      <section className="card" style={pyStyles.card} aria-labelledby="tos-resumo">
        <h2 id="tos-resumo" style={pyStyles.h2}>
          1. Resumo executivo
        </h2>
        <ExecutiveSummary
          accent={ACCENT}
          items={[
            {
              label: "Problema",
              text: "A supervisão dependia de exportações manuais da plataforma, com até 40 minutos de atraso nos dados de embalagem e risco para as janelas de CPT."
            },
            {
              label: "Solução",
              text: "Um pipeline Python agendado que faz login, coleta as TOs em embalagem e embaladas e grava na planilha sem tocar nas fórmulas."
            },
            {
              label: "Resultado",
              text: "Dados de embalagem atualizados em ciclos de menos de 15 segundos e cerca de 15 horas por semana livres de trabalho manual."
            },
            { label: "Ferramentas", text: "Python 3.11, Requests, Pandas e Google Sheets API v4, agendado em VM do ambiente de notebooks." }
          ]}
        />
      </section>

      <section className="card" style={pyStyles.card} aria-labelledby="tos-passos">
        <h2 id="tos-passos" style={pyStyles.h2}>
          2. Passo a passo de um ciclo
        </h2>
        <p style={pyStyles.lead}>Do disparo agendado à planilha atualizada.</p>
        <StepList accent={ACCENT} steps={etapas} />
        <PitchBox>
          &quot;Substituí a exportação manual por um pipeline agendado que coleta as TOs, trata os dados e atualiza a planilha em menos de 15
          segundos, sem quebrar as fórmulas que a supervisão já usava.&quot;
        </PitchBox>
      </section>

      <section className="card" style={pyStyles.card} aria-labelledby="tos-decisoes">
        <h2 id="tos-decisoes" style={pyStyles.h2}>
          3. Decisões técnicas
        </h2>
        <div style={pyStyles.grid(260)}>
          {decisoes.map((d) => (
            <div key={d.title} style={pyStyles.box}>
              <h3 style={pyStyles.boxTitle}>{d.title}</h3>
              <p style={pyStyles.boxText}>{d.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="card" style={pyStyles.card} aria-labelledby="tos-codigo">
        <h2 id="tos-codigo" style={pyStyles.h2}>
          4. Código (anonimizado)
        </h2>
        <p style={pyStyles.lead}>Credenciais, IDs e endpoints são fictícios. Em produção, os segredos vêm do ambiente de execução.</p>
        <PyCodeTabs files={[{ id: "bot", label: "bot_ingestion_tos.py", code: sanitizedPythonCode }]} />
      </section>

      <section className="card" style={pyStyles.card} aria-labelledby="tos-producao">
        <h2 id="tos-producao" style={pyStyles.h2}>
          5. Execução em produção
        </h2>
        <p style={pyStyles.lead}>O pipeline roda fora da máquina local, com agendamento, segredos protegidos e log de cada ciclo.</p>
        <div style={pyStyles.grid(220)}>
          {producao.map((p) => (
            <div key={p.title} style={{ ...pyStyles.box, borderTop: `3px solid ${ACCENT}` }}>
              <h3 style={pyStyles.boxTitle}>{p.title}</h3>
              <p style={pyStyles.boxText}>{p.text}</p>
            </div>
          ))}
        </div>
        <div
          style={{
            marginTop: "18px",
            background: "#eff6ff",
            border: "1px solid #bfdbfe",
            padding: "14px 18px",
            borderRadius: "8px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "10px"
          }}
        >
          <p style={{ fontSize: "13px", color: "#1e3a8a", margin: 0, lineHeight: 1.6 }}>
            Após sair da máquina local para a VM, a disponibilidade do pipeline chegou a <strong>99,8%</strong>.
          </p>
          <span style={{ fontSize: "12px", fontWeight: 700, color: "#166534", background: "#dcfce7", padding: "4px 10px", borderRadius: "6px" }}>
            ✓ Status: ativo em produção
          </span>
        </div>
      </section>
    </div>
  );
}
