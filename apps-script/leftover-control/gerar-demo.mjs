// Gera a demonstração estática do Leftover Control (Monitoramento) para o portfólio:
//   node apps-script/leftover-control/gerar-demo.mjs
//
// Junta Index.html e Código.js num único HTML em public/demos/leftover/index.html.
// Um substituto de google.script.run chama as funções de Código.js no próprio navegador
// (com o mesmo JSON de ida e volta do Apps Script), então a tela e as regras são as mesmas
// do Web App. Rode de novo sempre que Index.html ou Código.js mudarem.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const pasta = dirname(fileURLToPath(import.meta.url));
const destino = join(pasta, "..", "..", "public", "demos", "leftover", "index.html");

const html = readFileSync(join(pasta, "Index.html"), "utf8");
const codigo = readFileSync(join(pasta, "Código.js"), "utf8");

if (/<\/script/i.test(codigo)) throw new Error("Código.js não pode conter </script> para ser embutido no HTML.");
if (!html.includes("</head>")) throw new Error("Index.html sem </head>: não sei onde embutir o substituto.");

const substituto = `
<!-- Gerado por apps-script/leftover-control/gerar-demo.mjs. Não edite: altere Index.html ou Código.js e gere de novo. -->
<script>
${codigo}

// ===== Substituto de google.script.run (só na demonstração) =====
(function () {
  const API = { getDashboardData: getDashboardData };
  function executor(sucesso, falha) {
    const alvo = {
      withSuccessHandler: fn => executor(fn, falha),
      withFailureHandler: fn => executor(sucesso, fn)
    };
    Object.keys(API).forEach(nome => {
      alvo[nome] = function () {
        const args = Array.prototype.slice.call(arguments);
        // Atraso curto para a tela mostrar o carregamento, como numa chamada real.
        setTimeout(() => {
          let res;
          try { res = JSON.parse(JSON.stringify(API[nome].apply(null, args))); }
          catch (e) { if (falha) falha(e); return; }
          if (sucesso) sucesso(res);
        }, 250 + Math.round(Math.random() * 350));
      };
    });
    return alvo;
  }
  window.google = { script: { run: executor(null, null) } };
})();
</script>
`;

mkdirSync(dirname(destino), { recursive: true });
// Função na troca: assim um "$" do código não vira padrão especial do replace.
writeFileSync(destino, html.replace("</head>", () => substituto + "</head>"), "utf8");
console.log("Demonstração gerada em " + destino);
