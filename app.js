require("dotenv").config();
const { iniciarWatcherEntradaXlsx } = require("./watchers/entrada-xlsx-watcher");
const { iniciarWhatsapp } = require("./reader/whatsapp/iniciarwhatsapp");

async function main() {
  console.log("Iniciando OMR Campanha...");

  iniciarWatcherEntradaXlsx();
  iniciarWhatsapp();

  console.log("Serviços iniciados.");
}

main().catch((erro) => {
  console.error("Erro fatal:", erro);
  process.exit(1);
});