function tipoDeArquivoSuportado(mimeType) {
  return mimeType?.startsWith("image/");
}

function obterExtensao(mimeType) {
  const extensoes = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
  };

  return extensoes[mimeType] || ".bin";
}

module.exports = {
  tipoDeArquivoSuportado,
  obterExtensao,
};
