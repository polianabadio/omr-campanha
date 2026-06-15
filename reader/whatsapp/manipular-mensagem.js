const {
  processarArquivoRecebido,
} = require("../recebimento/processar-arquivo-recebido");

const {
  STATUS_PROCESSAMENTO_FOLHA,
} = require("../folha/status-processamento-folha");

async function manipularMensagem(message) {
  if (!message.hasMedia) {
    return;
  }

  const media = await message.downloadMedia();

  if (!media) {
    console.warn("Mensagem possui mídia, mas não foi possível baixar.");
    return;
  }

  const resultado = await processarArquivoRecebido({
    media,
    remetente: message.from,
    mensagemId: message.id?._serialized,
    timestamp: message.timestamp,

    aoDetectarFolhaValida: async ({ numeroFolha }) => {
      await message.reply(
        `Aguarde, atualização em andamento...`
      );
    },
  });

  if (!resultado) {
    return;
  }

  if (resultado.status === STATUS_PROCESSAMENTO_FOLHA.OK) {
    await message.reply(
      `Contatos atualizados com sucesso!`
    );

    return;
  }

  if (resultado.status === STATUS_PROCESSAMENTO_FOLHA.FALHA_ATUALIZACAO_MAPA | resultado.status === STATUS_PROCESSAMENTO_FOLHA.FALHA_SINCRONIZACAO_PIPEFY) {
    await message.reply(
      "Falha na atualização dos contatos. Tente novamente!",
      "1. Tire foto da folha inteira, com o celular deitado e incluia QR ",
      "2. Evite sombra, foto tremida ou folha cortada."    );

    return;
  }

  if (resultado.status === STATUS_PROCESSAMENTO_FOLHA.MARCADORES_NAO_ENCONTRADOS |
      resultado.status === STATUS_PROCESSAMENTO_FOLHA.QR_INVALIDO |
      resultado.status === STATUS_PROCESSAMENTO_FOLHA.FALHA_NORMALIZACAO |
      resultado.status === STATUS_PROCESSAMENTO_FOLHA.FALHA_LEITURA_BOLINHAS |
      resultado.status === STATUS_PROCESSAMENTO_FOLHA.LEITURA_DUVIDOSA
  ) {
    await message.reply(
      [
        "Foto inválida.",
        "1. Tire foto da folha inteira, com o celular deitado e incluia QR ",
        "2. Evite sombra, foto tremida ou folha cortada."
      ].join("\n")
    );

    return;
  }
}

module.exports = {
  manipularMensagem,
};