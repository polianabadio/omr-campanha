const fs = require("fs");
const path = require("path");
const { obterExtensao } = require("./tipo-arquivo");

const PASTA_RECEBIDOS_WHATSAPP = path.join(
  __dirname,
  "../../data/recebidos/whatsapp"
);

function salvarMidiaRecebida({
  bufferArquivo,
  mimeType,
  remetente,
  numeroFolha,
}) {
  fs.mkdirSync(PASTA_RECEBIDOS_WHATSAPP, { recursive: true });

  const extensao = obterExtensao(mimeType);

  const nomeBase = numeroFolha
    ? `folha-${normalizarNomeArquivo(numeroFolha)}`
    : `${Date.now()}_${normalizarNomeArquivo(remetente)}`;

  const nomeArquivo = obterNomeArquivoDisponivel({
    pastaDestino: PASTA_RECEBIDOS_WHATSAPP,
    nomeBase,
    extensao,
  });

  const caminhoArquivo = path.join(PASTA_RECEBIDOS_WHATSAPP, nomeArquivo);

  fs.writeFileSync(caminhoArquivo, bufferArquivo);

  return caminhoArquivo;
}

function obterNomeArquivoDisponivel({
  pastaDestino,
  nomeBase,
  extensao,
}) {
  let nomeArquivo = `${nomeBase}${extensao}`;
  let caminhoArquivo = path.join(pastaDestino, nomeArquivo);

  if (!fs.existsSync(caminhoArquivo)) {
    return nomeArquivo;
  }

  let contador = 1;

  while (true) {
    nomeArquivo = `${nomeBase}(${contador})${extensao}`;
    caminhoArquivo = path.join(pastaDestino, nomeArquivo);

    if (!fs.existsSync(caminhoArquivo)) {
      return nomeArquivo;
    }

    contador++;
  }
}

function normalizarNomeArquivo(valor) {
  return String(valor)
    .replace(/[^a-zA-Z0-9_-]/g, "_")
    .slice(0, 80);
}

module.exports = {
  salvarMidiaRecebida,
};