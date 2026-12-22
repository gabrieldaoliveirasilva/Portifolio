"use client";

// Caso 3 do Projeto Python: orquestrador seguro do relatório automático de absenteísmo (ABS).
// IDs de implantação, bucket, arquivo no Drive, hash e e-mails foram removidos; o log exibido é simulado.
import type { CSSProperties } from "react";
import { ExecutiveSummary, PitchBox, StepList } from "@/components/case-presentation";
import type { CaseStep } from "@/components/case-presentation";
import { PyCaseTopBar, PyCodeTabs, PyHero, PyTerminal, pyStyles } from "@/components/python-case-ui";

const ACCENT = "#7c3aed";

const etapas: CaseStep[] = [
  {
    title: "Restaurar a credencial",
    detail: "Baixa a credencial do armazenamento a cada ciclo e grava com permissão restrita, sem exibir o conteúdo.",
    tools: ["Armazenamento de objetos", "Permissões 0700/0600"]
  },
  {
    title: "Abrir um processo isolado",
    detail: "Roda o relatório num interpretador novo, sem os segredos do ambiente do notebook e com tempo limite de 600 s.",
    tools: ["subprocess", "python -B -I"]
  },
  {
    title: "Conferir as dependências",
    detail: "Bibliotecas em versões fixas, conferidas antes e depois da instalação.",
    tools: ["requests", "python-pptx", "matplotlib"]
  },
  {
    title: "Verificar o código",
    detail: "Baixa o pacote revisado do Drive e confere o hash do pacote e de cada arquivo antes de executar.",
    tools: ["SHA-256", "Manifesto"]
  },
  {
    title: "Gerar e enviar",
    detail: "O Apps Script devolve dados e destinatários; o relatório é montado em memória e enviado pelo Gmail.",
    tools: ["Apps Script API", "Gmail API"]
  },
  {
    title: "Encerrar com segurança",
    detail: "Desliga as autorizações de envio, limpa as credenciais da memória e apaga a pasta temporária, mesmo em caso de erro.",
    tools: ["try / finally"]
  }
];

type Controle = { camada: string; controle: string; protege: string };

const controles: Controle[] = [
  { camada: "Credencial", controle: "Recusa caminho em drive compartilhado; limite de 16 KB; JSON inválido não é exibido", protege: "Vazamento de token em pasta coletiva ou log" },
  { camada: "Credencial", controle: "Restauração obrigatória a cada ciclo, sem usar cópia local antiga", protege: "Execução com credencial revogada ou desatualizada" },
  { camada: "Processo", controle: "Subprocesso python -B -I com ambiente sem variáveis de token", protege: "Herança de segredos e de módulos do notebook" },
  { camada: "Dependências", controle: "Versões fixadas e conferidas após instalação; Python 3.10 ou superior", protege: "Atualização silenciosa de biblioteca" },
  { camada: "Código", controle: "SHA-256 do pacote + manifesto com hash por arquivo", protege: "Pacote alterado no Drive" },
  { camada: "Código", controle: "Bloqueio de caminho absoluto, '..', '\\' e ':'; até 100 arquivos e 32 MB", protege: "Zip-slip e pacote malicioso" },
  { camada: "Identidade", controle: "Conta autenticada precisa ser a do responsável configurado", protege: "Execução com conta errada" },
  { camada: "Rede", controle: "Lista fechada de método + URL; Apps Script só com 2 funções, devMode false e 1 parâmetro", protege: "Chamada externa fora do fluxo" },
  { camada: "Envio", controle: "Flags salvas como False no pacote; liberadas só neste processo e desligadas no finally", protege: "Envio acidental fora do ciclo" },
  { camada: "Envio", controle: "Modo verificação: só o responsável como destinatário, sem Cc/Bcc", protege: "E-mail de teste para a lista real" },
  { camada: "Falha", controle: "Mensagens sem detalhes de credencial; sem repetição automática", protege: "E-mail duplicado e exposição em log" }
];

const codigoIntegridade = String.raw`def extrair_codigo(conteudo: bytes, sha256_esperado: str):
    """Valida o ZIP inteiro e cada arquivo antes de gravar qualquer byte em disco."""
    if hashlib.sha256(conteudo).hexdigest() != sha256_esperado:
        raise ValueError("O pacote difere da versão revisada; conferir arquivo e hash.")

    with zipfile.ZipFile(io.BytesIO(conteudo)) as pacote:
        partes = pacote.infolist()
        nomes = [p.filename for p in partes]
        if (len(partes) > 100 or len(nomes) != len(set(nomes))
                or sum(p.file_size for p in partes) > 32 * 1024 * 1024):
            raise ValueError("Estrutura ou tamanho incompatível no pacote.")

        for nome in nomes:                                   # proteção contra zip-slip
            caminho = PurePosixPath(nome)
            if (not nome.startswith("projeto/") or "\\" in nome or caminho.is_absolute()
                    or ".." in caminho.parts or any(":" in p for p in caminho.parts)):
                raise ValueError("Caminho inválido no pacote.")

        manifesto = json.loads(pacote.read("projeto/manifesto.json"))
        hashes = manifesto.get("arquivos")
        if (manifesto.get("schemaVersion") != 1 or not isinstance(hashes, dict)
                or set(hashes) != set(nomes) - {"projeto/manifesto.json"}):
            raise ValueError("Manifesto incompatível com os arquivos do pacote.")

        arquivos = {n: pacote.read(n) for n in nomes}
        for nome, esperado in hashes.items():
            if hashlib.sha256(arquivos[nome]).hexdigest() != esperado:
                raise ValueError("Um componente do pacote divergiu do manifesto.")

    temporario = tempfile.TemporaryDirectory(prefix="relatorio_codigo_")
    raiz = Path(temporario.name).resolve()
    for nome, valor in arquivos.items():
        destino = raiz.joinpath(*PurePosixPath(nome).parts).resolve()
        if not destino.is_relative_to(raiz):
            raise ValueError("Caminho fora da pasta temporária.")
        destino.parent.mkdir(parents=True, exist_ok=True)
        destino.write_bytes(valor)
    return temporario, raiz / "projeto"
`;

const codigoAllowlist = String.raw`SCRIPT_URL = f"https://script.googleapis.com/v1/scripts/{quote(config.executable_id, safe='')}:run"
ENVIO_URL = "https://gmail.googleapis.com/gmail/v1/users/me/messages/send"
PERMITIDAS = {
    ("GET",  "https://gmail.googleapis.com/gmail/v1/users/me/profile"),
    ("GET",  "https://gmail.googleapis.com/gmail/v1/users/me/messages"),
    ("POST", ENVIO_URL),
    ("POST", SCRIPT_URL),
    ("GET",  f"https://www.googleapis.com/drive/v3/files/{TEMPLATE_ID}/export"),
}
FUNCOES_PERMITIDAS = {"obterSnapshotRelatorio", "obterDestinatarios"}


class ApiOperacional(GoogleApi):
    def _request(self, metodo, url, **kwargs):
        metadados = metodo == "GET" and re.fullmatch(
            r"https://gmail\.googleapis\.com/gmail/v1/users/me/messages/[A-Za-z0-9_-]{1,128}", url)
        if ((metodo, url) not in PERMITIDAS and not metadados) or \
                (kwargs.get("envio") and url != ENVIO_URL):
            raise RuntimeError("Operação externa fora do fluxo autorizado.")

        if url == SCRIPT_URL:
            payload = kwargs.get("payload") or {}
            parametros = payload.get("parameters") or []
            if (payload.get("function") not in FUNCOES_PERMITIDAS
                    or payload.get("devMode") is not False
                    or len(parametros) != 1 or not isinstance(parametros[0], dict)):
                raise RuntimeError("Função Apps Script fora do fluxo autorizado.")
        return super()._request(metodo, url, **kwargs)

    def enviar_mensagem(self, mensagem):
        if verificar_responsavel:                       # modo de verificação
            destinos = [e.lower() for _, e in getaddresses(mensagem.get_all("To", []))]
            copias = ("Cc", "Bcc", "Resent-To", "Resent-Cc", "Resent-Bcc")
            if destinos != [RESPONSAVEL] or any(mensagem.get_all(c) is not None for c in copias):
                raise RuntimeError("Verificação permite envio só ao responsável, sem cópias.")
        return super().enviar_mensagem(mensagem)
`;

const codigoOrquestrador = String.raw`def executar_ciclo():
    arquivo = str(restaurar_credenciais(os.environ.get("REL_CREDENTIALS_FILE")))

    ambiente = os.environ.copy()
    for nome in ("REL_GOOGLE_CLIENT_ID", "REL_GOOGLE_CLIENT_SECRET", "REL_GOOGLE_REFRESH_TOKEN"):
        ambiente.pop(nome, None)                       # segredo não é herdado

    try:
        resultado = subprocess.run(
            [sys.executable, "-B", "-I", "-c", CODIGO_OPERACIONAL,
             arquivo, TIPO_RELATORIO, DATA_REFERENCIA or "",
             "1" if VERIFICACAO_SOMENTE_RESPONSAVEL else "0"],
            env=ambiente, capture_output=True, text=True, timeout=600,
        )
    except subprocess.TimeoutExpired:
        raise RuntimeError("Tempo limite excedido. Conferir o Gmail antes de repetir; "
                           "não há repetição automática.") from None

    if resultado.stdout:
        print(resultado.stdout, end="")
    if resultado.returncode:
        print(resultado.stderr, end="")
        raise RuntimeError("O ciclo não concluiu; conferir a saída acima.")


# Dentro do processo isolado:
try:
    autorizacao.EXECUCAO_AUTORIZADA = True             # o pacote vem sempre com False
    autorizacao.ENVIO_AUTORIZADO = True
    pendencias = rotina.executar(referencia, tipo=tipo, enviar=True)
    if pendencias:
        raise RuntimeError("Ciclo com pendências; conferir saída e Gmail antes de repetir.")
finally:
    rotina.GoogleApi = cliente_original
    autorizacao.EXECUCAO_AUTORIZADA = False
    autorizacao.ENVIO_AUTORIZADO = False
    entrada.clear()                                    # credenciais fora da memória
    if temporario is not None:
        temporario.cleanup()                           # código extraído é apagado
`;

const logSimulado = [
  "Credenciais restauradas do armazenamento; arquivo local validado (conteúdo omitido).",
  "Iniciando relatório em processo novo, com envio real autorizado...",
  "Bibliotecas revisadas: OK; nenhuma instalação necessária.",
  "Relatório: ENVIO REAL; LISTAS ATIVAS ; 2026-12-15 · America/Sao_Paulo",
  "Código conferido pelo SHA-256; destinatários lidos da planilha; consulta aos enviados ativa.",
  "Ciclo concluído. Relatórios processados conforme o calendário; dados e anexos somente em memória."
];

// Neutraliza as regras globais de th (caixa alta, fundo) nesta tabela.
const thTabela: CSSProperties = {
  padding: "8px 12px",
  textAlign: "left",
  color: "#334155",
  fontWeight: 700,
  fontSize: "12px",
  textTransform: "none",
  background: "transparent"
};

export default function PythonAbsReportView({ onBackToCapa }: { onBackToCapa?: () => void } = {}) {
  return (
    <div style={pyStyles.page}>
      <PyCaseTopBar onBack={onBackToCapa} />

      <PyHero
        accent={ACCENT}
        description={
          <>
            Orquestrador Python que roda num notebook agendado e envia o relatório diário de absenteísmo (ABS) por e-mail aos gestores. O
            foco é segurança: credencial restaurada a cada ciclo, código verificado, processo isolado e chamadas externas limitadas a uma
            lista fechada.
          </>
        }
        highlights={[
          { label: "Isolamento", value: "python -B -I", note: "Processo novo, sem segredos no ambiente" },
          { label: "Integridade", value: "SHA-256 + manifesto", note: "Pacote e cada arquivo conferidos" },
          { label: "Rede", value: "Lista fechada", note: "Gmail, Apps Script e export do Drive" },
          { label: "Falha segura", value: "Sem repetição automática", note: "Tempo limite de 600 s" }
        ]}
        kicker="Caso 3 · Python · Automação segura"
        title="Relatório ABS: envio automático com defesa em camadas"
      />

      <section className="card" style={pyStyles.card} aria-labelledby="abs-resumo">
        <h2 id="abs-resumo" style={pyStyles.h2}>
          1. Resumo executivo
        </h2>
        <ExecutiveSummary
          accent={ACCENT}
          items={[
            {
              label: "Problema",
              text: "O relatório diário vai para listas de gestores que mudam com frequência, a partir de um notebook compartilhado: um erro vira e-mail errado para muita gente."
            },
            {
              label: "Solução",
              text: "Um orquestrador que só executa código revisado, num processo isolado, com credencial, rede e envio sob controle."
            },
            {
              label: "Resultado",
              text: "Envio automático diário com 11 controles de segurança ativos; qualquer falha para o ciclo antes do envio."
            },
            {
              label: "Ferramentas",
              text: "Python (subprocess, hashlib, zipfile), Apps Script, Gmail e Drive; slides e gráficos com python-pptx e matplotlib."
            }
          ]}
        />
      </section>

      <section className="card" style={pyStyles.card} aria-labelledby="abs-passos">
        <h2 id="abs-passos" style={pyStyles.h2}>
          2. Passo a passo de um ciclo
        </h2>
        <p style={pyStyles.lead}>Qualquer falha interrompe o ciclo antes do envio e não dispara nova tentativa sozinha.</p>
        <StepList accent={ACCENT} steps={etapas} />
        <PitchBox>
          &quot;Automatizei o envio diário do relatório de absenteísmo num ambiente compartilhado sem abrir mão de segurança: o código é
          verificado por hash, roda isolado, só fala com endpoints autorizados e nunca reenvia sozinho em caso de falha.&quot;
        </PitchBox>
      </section>

      <section className="card" style={pyStyles.card}>
        <h2 style={pyStyles.h2}>3. Controles de segurança</h2>
        <p style={pyStyles.lead}>Cada controle cobre um risco específico do ambiente compartilhado.</p>
        <div style={{ overflowX: "auto", border: "1px solid #e2e8f0", borderRadius: "8px" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "12.5px", minWidth: "760px" }}>
            <thead>
              <tr style={{ background: "#f1f5f9" }}>
                {["Camada", "Controle", "Protege contra", "Status"].map((h) => (
                  <th key={h} scope="col" style={thTabela}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {controles.map((c) => (
                <tr key={c.controle} style={{ borderTop: "1px solid #e2e8f0" }}>
                  <td style={{ padding: "8px 12px", fontWeight: 700, color: "#0f172a", whiteSpace: "nowrap" }}>{c.camada}</td>
                  <td style={{ padding: "8px 12px", color: "#334155" }}>{c.controle}</td>
                  <td style={{ padding: "8px 12px", color: "#475569" }}>{c.protege}</td>
                  <td style={{ padding: "8px 12px", whiteSpace: "nowrap" }}>
                    <span style={{ fontSize: "11px", fontWeight: 800, color: "#166534", background: "#f0fdf4", padding: "2px 8px", borderRadius: "999px" }}>
                      ✓ Ativo
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div style={{ marginTop: "18px" }}>
          <PyTerminal lines={logSimulado} title="Saída do notebook" />
        </div>
      </section>

      <section className="card" style={pyStyles.card}>
        <h2 style={pyStyles.h2}>4. Código (trechos anonimizados)</h2>
        <p style={pyStyles.lead}>
          IDs de implantação, bucket, arquivo no Drive, hash do pacote, nomes de função e e-mails foram substituídos por nomes genéricos.
        </p>
        <PyCodeTabs
          files={[
            { id: "integridade", label: "integridade.py", code: codigoIntegridade },
            { id: "allowlist", label: "api_operacional.py", code: codigoAllowlist },
            { id: "orquestrador", label: "orquestrador.py", code: codigoOrquestrador }
          ]}
        />
      </section>
    </div>
  );
}
