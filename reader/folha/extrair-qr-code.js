const sharp = require("sharp");
const { readBarcodes } = require("zxing-wasm/reader");

async function extrairQrCodeDaImagemBuffer(bufferImagem) {
  const tentativas = await gerarTentativasImagem(bufferImagem);

  for (const tentativa of tentativas) {
    const resultado = await tentarLerQrCode(tentativa.buffer);

    if (resultado) {
      console.log("QR Code encontrado:", {
        tentativa: tentativa.nome,
        payload: resultado,
      });

      return resultado;
    }
  }

  return null;
}

async function extrairQrCodeDePdfBuffer(bufferPdf) {
  const bufferImagem = await sharp(bufferPdf, {
    density: 220,
    page: 0,
  })
    .png()
    .toBuffer();

  return extrairQrCodeDaImagemBuffer(bufferImagem);
}

async function gerarTentativasImagem(bufferImagem) {
  const metadata = await sharp(bufferImagem).metadata();

  const largura = metadata.width;
  const altura = metadata.height;

  if (!largura || !altura) {
    return [];
  }

  const regioes = montarRegioesDeBusca(largura, altura);

  const tentativas = [];

  for (const regiao of regioes) {
    const recorteBase = sharp(bufferImagem)
      .rotate()
      .extract({
        left: regiao.left,
        top: regiao.top,
        width: regiao.width,
        height: regiao.height,
      });

    tentativas.push({
      nome: `${regiao.nome}-normal`,
      buffer: await recorteBase
        .clone()
        .resize({ width: 1600, withoutEnlargement: false })
        .jpeg({ quality: 100 })
        .toBuffer(),
    });

    tentativas.push({
      nome: `${regiao.nome}-contraste`,
      buffer: await recorteBase
        .clone()
        .resize({ width: 2200, withoutEnlargement: false })
        .grayscale()
        .normalise()
        .sharpen()
        .jpeg({ quality: 100 })
        .toBuffer(),
    });

    tentativas.push({
      nome: `${regiao.nome}-threshold`,
      buffer: await recorteBase
        .clone()
        .resize({ width: 2200, withoutEnlargement: false })
        .grayscale()
        .normalise()
        .threshold(150)
        .jpeg({ quality: 100 })
        .toBuffer(),
    });
  }

  return tentativas;
}

function montarRegioesDeBusca(largura, altura) {
  return [
    {
      nome: "inteira",
      left: 0,
      top: 0,
      width: largura,
      height: altura,
    },
    {
      nome: "topo-direita-grande",
      left: Math.floor(largura * 0.55),
      top: 0,
      width: Math.floor(largura * 0.45),
      height: Math.floor(altura * 0.50),
    },
    {
      nome: "topo-direita-medio",
      left: Math.floor(largura * 0.65),
      top: 0,
      width: Math.floor(largura * 0.35),
      height: Math.floor(altura * 0.45),
    },
    {
      nome: "topo-direita-quadrado",
      left: Math.floor(largura * 0.70),
      top: 0,
      width: Math.floor(largura * 0.30),
      height: Math.floor(altura * 0.40),
    },
  ].filter((regiao) => {
    return (
      regiao.left >= 0 &&
      regiao.top >= 0 &&
      regiao.width > 0 &&
      regiao.height > 0 &&
      regiao.left + regiao.width <= largura &&
      regiao.top + regiao.height <= altura
    );
  });
}

async function tentarLerQrCode(bufferImagem) {
  try {
    const resultados = await readBarcodes(bufferImagem, {
      formats: ["QRCode"],
      tryHarder: true,
      tryRotate: true,
      tryInvert: true,
      maxNumberOfSymbols: 1,
    });

    if (!resultados || !resultados.length) {
      return null;
    }

    const primeiro = resultados[0];

    return primeiro.text || primeiro.bytes?.toString() || null;
  } catch (erro) {
    return null;
  }
}

function qrCodeEhDaFolha(payloadQrCode) {
  const numeroFolha = tentarExtrairNumeroFolha(payloadQrCode);

  if (!numeroFolha) {
    console.log("QR Code lido, mas invalido:", payloadQrCode);
    return false;
  }

  console.log("QR Code lido:", {
    payload: payloadQrCode,
    numeroFolha,
  });

  return true;
}

function extrairNumeroFolhaDoQrCode(payloadQrCode) {
  const numeroFolha = tentarExtrairNumeroFolha(payloadQrCode);

  if (!numeroFolha) {
    throw new Error(
      `QR Code invalido. Esperado numero da folha ou JSON com numeroFolha. Recebido: ${payloadQrCode}`
    );
  }

  return numeroFolha;
}

function tentarExtrairNumeroFolha(payloadQrCode) {
  if (!payloadQrCode) {
    return null;
  }

  const texto = String(payloadQrCode).trim();

  if (/^\d+$/.test(texto)) {
    return Number(texto);
  }

  try {
    const dados = JSON.parse(texto);

    if (!dados || dados.numeroFolha === undefined || dados.numeroFolha === null) {
      return null;
    }

    const numeroFolha = Number(dados.numeroFolha);

    if (!Number.isInteger(numeroFolha) || numeroFolha <= 0) {
      return null;
    }

    return numeroFolha;
  } catch {
    return null;
  }
}

module.exports = {
  extrairQrCodeDaImagemBuffer,
  extrairQrCodeDePdfBuffer,
  qrCodeEhDaFolha,
  extrairNumeroFolhaDoQrCode,
};
