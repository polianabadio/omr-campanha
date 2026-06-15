const { processarFolhaRecebida } = require("../folha/processar-folha-recebida");
const { tipoDeArquivoSuportado } = require("../arquivos/tipo-arquivo");

async function processarArquivoRecebido({
  media,
  remetente,
  mensagemId,
  timestamp,
  aoDetectarFolhaValida,
}) {
  console.log("Entrou em processarArquivoRecebido:", {
    mimetype: media.mimetype,
    remetente,
    mensagemId,
  });

  if (!tipoDeArquivoSuportado(media.mimetype)) {
    console.log("Mídia ignorada. Tipo não suportado");

    return {
      status: "arquivo_ignorado",
    };
  }

  const bufferArquivo = Buffer.from(media.data, "base64");

  if (media.mimetype.startsWith("image/")) {
    return await processarFolhaRecebida({
      bufferArquivo,
      media,
      remetente,
      mensagemId,
      timestamp,
      aoDetectarFolhaValida,
    });
  }

  return {
    status: "arquivo_ignorado",
  };
}

module.exports = {
  processarArquivoRecebido,
};