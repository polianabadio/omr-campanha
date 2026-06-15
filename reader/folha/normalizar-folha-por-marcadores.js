const sharp = require("sharp");

const LARGURA_NORMALIZADA = 1800;
const ALTURA_NORMALIZADA = 900;

async function normalizarFolhaPorMarcadores({
  bufferImagem,
  gradeMarcadores,
}) {
  const imagem = await sharp(bufferImagem, {
    limitInputPixels: false,
  })
    .rotate()
    .rotate(gradeMarcadores.rotacaoAplicada)
    .resize({
      width: LARGURA_NORMALIZADA,
      withoutEnlargement: false,
    })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const { data, info } = imagem;

  const origem = {
    superiorEsquerdo: gradeMarcadores.marcadores.superiorEsquerdo,
    superiorDireito: gradeMarcadores.marcadores.superiorDireito,
    inferiorDireito: gradeMarcadores.marcadores.inferiorDireito,
    inferiorEsquerdo: gradeMarcadores.marcadores.inferiorEsquerdo,
  };

  const destino = {
    superiorEsquerdo: { x: 0, y: 0 },
    superiorDireito: { x: LARGURA_NORMALIZADA - 1, y: 0 },
    inferiorDireito: { x: LARGURA_NORMALIZADA - 1, y: ALTURA_NORMALIZADA - 1 },
    inferiorEsquerdo: { x: 0, y: ALTURA_NORMALIZADA - 1 },
  };

  const homografia = calcularHomografiaDestinoParaOrigem({
    origem,
    destino,
  });

  const bufferCorrigido = aplicarHomografia({
    pixelsOrigem: data,
    larguraOrigem: info.width,
    alturaOrigem: info.height,
    canais: info.channels,
    larguraDestino: LARGURA_NORMALIZADA,
    alturaDestino: ALTURA_NORMALIZADA,
    homografia,
  });

  return await sharp(bufferCorrigido, {
    raw: {
      width: LARGURA_NORMALIZADA,
      height: ALTURA_NORMALIZADA,
      channels: info.channels,
    },
  })
    .png()
    .toBuffer();
}

function aplicarHomografia({
  pixelsOrigem,
  larguraOrigem,
  alturaOrigem,
  canais,
  larguraDestino,
  alturaDestino,
  homografia,
}) {
  const pixelsDestino = Buffer.alloc(larguraDestino * alturaDestino * canais, 255);

  for (let yDestino = 0; yDestino < alturaDestino; yDestino++) {
    for (let xDestino = 0; xDestino < larguraDestino; xDestino++) {
      const pontoOrigem = transformarPonto({
        x: xDestino,
        y: yDestino,
        h: homografia,
      });

      const cor = obterPixelBilinear({
        pixels: pixelsOrigem,
        largura: larguraOrigem,
        altura: alturaOrigem,
        canais,
        x: pontoOrigem.x,
        y: pontoOrigem.y,
      });

      const indiceDestino = (yDestino * larguraDestino + xDestino) * canais;

      for (let c = 0; c < canais; c++) {
        pixelsDestino[indiceDestino + c] = cor[c];
      }
    }
  }

  return pixelsDestino;
}

function transformarPonto({ x, y, h }) {
  const denominador = h[6] * x + h[7] * y + 1;

  return {
    x: (h[0] * x + h[1] * y + h[2]) / denominador,
    y: (h[3] * x + h[4] * y + h[5]) / denominador,
  };
}

function obterPixelBilinear({
  pixels,
  largura,
  altura,
  canais,
  x,
  y,
}) {
  if (x < 0 || y < 0 || x >= largura - 1 || y >= altura - 1) {
    return Array(canais).fill(255);
  }

  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const x1 = x0 + 1;
  const y1 = y0 + 1;

  const dx = x - x0;
  const dy = y - y0;

  const cor = [];

  for (let c = 0; c < canais; c++) {
    const p00 = pixels[(y0 * largura + x0) * canais + c];
    const p10 = pixels[(y0 * largura + x1) * canais + c];
    const p01 = pixels[(y1 * largura + x0) * canais + c];
    const p11 = pixels[(y1 * largura + x1) * canais + c];

    const valor =
      p00 * (1 - dx) * (1 - dy) +
      p10 * dx * (1 - dy) +
      p01 * (1 - dx) * dy +
      p11 * dx * dy;

    cor.push(Math.round(valor));
  }

  return cor;
}

function calcularHomografiaDestinoParaOrigem({ origem, destino }) {
  const pares = [
    [destino.superiorEsquerdo, origem.superiorEsquerdo],
    [destino.superiorDireito, origem.superiorDireito],
    [destino.inferiorDireito, origem.inferiorDireito],
    [destino.inferiorEsquerdo, origem.inferiorEsquerdo],
  ];

  const matriz = [];
  const vetor = [];

  for (const [d, o] of pares) {
    const x = d.x;
    const y = d.y;
    const u = o.x;
    const v = o.y;

    matriz.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
    vetor.push(u);

    matriz.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
    vetor.push(v);
  }

  const solucao = resolverSistemaLinear(matriz, vetor);

  return [
    solucao[0],
    solucao[1],
    solucao[2],
    solucao[3],
    solucao[4],
    solucao[5],
    solucao[6],
    solucao[7],
  ];
}

function resolverSistemaLinear(a, b) {
  const n = b.length;

  for (let i = 0; i < n; i++) {
    let maiorLinha = i;

    for (let k = i + 1; k < n; k++) {
      if (Math.abs(a[k][i]) > Math.abs(a[maiorLinha][i])) {
        maiorLinha = k;
      }
    }

    [a[i], a[maiorLinha]] = [a[maiorLinha], a[i]];
    [b[i], b[maiorLinha]] = [b[maiorLinha], b[i]];

    const pivo = a[i][i];

    if (Math.abs(pivo) < 1e-12) {
      throw new Error("Não foi possível calcular homografia da folha.");
    }

    for (let j = i; j < n; j++) {
      a[i][j] /= pivo;
    }

    b[i] /= pivo;

    for (let k = 0; k < n; k++) {
      if (k === i) {
        continue;
      }

      const fator = a[k][i];

      for (let j = i; j < n; j++) {
        a[k][j] -= fator * a[i][j];
      }

      b[k] -= fator * b[i];
    }
  }

  return b;
}

module.exports = {
  normalizarFolhaPorMarcadores,
};
