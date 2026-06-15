const path = require("path");
const chokidar = require("chokidar");
const GerarFolhas = require("../generator/gerar-folhas");

const PASTA_ENTRADA = path.join(__dirname, "../data/entrada");

function iniciarWatcherEntradaXlsx() {
  const gerador = new GerarFolhas();

  let processando = false;
  const fila = [];

  const watcher = chokidar.watch(PASTA_ENTRADA, {
    persistent: true,
    ignoreInitial: false,
    awaitWriteFinish: {
      stabilityThreshold: 2000,
      pollInterval: 200,
    },
  });

  watcher.on("add", async (caminhoArquivo) => {
    const nomeArquivo = path.basename(caminhoArquivo);

    if (!ehArquivoExcelValido(nomeArquivo)) {
      return;
    }

    adicionarNaFila(nomeArquivo);
    await processarFila();
  });

  watcher.on("error", (erro) => {
    console.error("Erro no watcher de XLSX:", erro);
  });

  console.log("Watcher ativo em:", PASTA_ENTRADA);

  function adicionarNaFila(nomeArquivo) {
    if (fila.includes(nomeArquivo)) {
      return;
    }

    fila.push(nomeArquivo);
  }

  async function processarFila() {
    if (processando) {
      return;
    }

    processando = true;

    try {
      while (fila.length > 0) {
        const nomeArquivo = fila.shift();

        try {
          console.log(`XLSX detectado: ${nomeArquivo}`);
          await gerador.executarArquivo(nomeArquivo);
        } catch (erro) {
          console.error(`Erro ao processar ${nomeArquivo}:`, erro);
        }
      }
    } finally {
      processando = false;
    }
  }
}

function ehArquivoExcelValido(nomeArquivo) {
  const nome = nomeArquivo.toLowerCase();

  return nome.endsWith(".xlsx") && !nome.startsWith("~$");
}

module.exports = {
  iniciarWatcherEntradaXlsx,
};