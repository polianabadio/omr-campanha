const { Client, LocalAuth } = require("whatsapp-web.js");
const qrcode = require("qrcode-terminal");
const { manipularMensagem } = require("./manipular-mensagem");

function iniciarWhatsapp() {
  const client = new Client({
    authStrategy: new LocalAuth({
      clientId: "omr-campanha",
    }),
    puppeteer: {
      headless: false,
      args: [
        "--no-sandbox",
        "--disable-setuid-sandbox",
        "--disable-dev-shm-usage",
      ],
    },
  });

  client.on("qr", (qr) => {
    console.log("Escaneie o QR Code abaixo para conectar o WhatsApp:");
    qrcode.generate(qr, { small: true });
  });

  client.on("ready", () => {
    console.log("WhatsApp conectado.");
  });

  client.on("authenticated", () => {
    console.log("WhatsApp autenticado.");
  });

  client.on("auth_failure", (mensagem) => {
    console.error("Falha na autenticação do WhatsApp:", mensagem);
  });

  client.on("disconnected", (motivo) => {
    console.warn("WhatsApp desconectado:", motivo);
  });

  client.on("message", async (message) => {
    
    try {
      await manipularMensagem(message);
    } catch (erro) {
      console.error("Erro ao processar mensagem do WhatsApp:", erro);
    }
  });

  client.initialize();

  return client;
}

module.exports = {
  iniciarWhatsapp,
};