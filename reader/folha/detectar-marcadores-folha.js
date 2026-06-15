const sharp = require("sharp");

const LARGURA_NORMALIZADA = 1800;

async function detectarMarcadoresFolha(bufferImagem) {
  const tentativas = [0, 90, 180, 270];

  let melhorResultado = null;

  for (const rotacao of tentativas) {
    const imagem = await prepararImagem(bufferImagem, rotacao);

    const candidatos = encontrarComponentesPretosQuadrados(imagem);
    const resultado = encontrarMelhorRetanguloDeMarcadores({
      candidatos,
      largura: imagem.info.width,
      altura: imagem.info.height,
      rotacao,
    });

    if (!resultado) {
      continue;
    }

    if (!melhorResultado || resultado.confianca > melhorResultado.confianca) {
      melhorResultado = resultado;
    }
  }

  if (!melhorResultado) {
    throw new Error("Não foi possível detectar os 4 marcadores da folha.");
  }

  return melhorResultado;
}

async function prepararImagem(bufferImagem, rotacao) {
  const pipeline = sharp(bufferImagem, {
    limitInputPixels: false,
  })
    .rotate()
    .rotate(rotacao)
    .resize({
      width: LARGURA_NORMALIZADA,
      withoutEnlargement: false,
    })
    .grayscale()
    .raw();

  const { data, info } = await pipeline.toBuffer({
    resolveWithObject: true,
  });

  return {
    data,
    info,
  };
}

function encontrarComponentesPretosQuadrados({ data, info }) {
  const largura = info.width;
  const altura = info.height;

  const visitado = new Uint8Array(largura * altura);
  const candidatos = [];

  for (let y = 0; y < altura; y++) {
    for (let x = 0; x < largura; x++) {
      const indice = y * largura + x;

      if (visitado[indice]) {
        continue;
      }

      visitado[indice] = 1;

      if (!pixelEhPreto(data[indice])) {
        continue;
      }

      const componente = explorarComponente({
        data,
        visitado,
        largura,
        altura,
        xInicial: x,
        yInicial: y,
      });

      if (componenteEhCandidatoMarcador(componente, largura, altura)) {
        candidatos.push(componente);
      }
    }
  }

  return candidatos;
}

function explorarComponente({
  data,
  visitado,
  largura,
  altura,
  xInicial,
  yInicial,
}) {
  const fila = [{ x: xInicial, y: yInicial }];

  let minX = xInicial;
  let maxX = xInicial;
  let minY = yInicial;
  let maxY = yInicial;
  let area = 0;

  while (fila.length > 0) {
    const ponto = fila.pop();

    const { x, y } = ponto;
    const indice = y * largura + x;

    if (!pixelEhPreto(data[indice])) {
      continue;
    }

    area++;

    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;

    const vizinhos = [
      { x: x + 1, y },
      { x: x - 1, y },
      { x, y: y + 1 },
      { x, y: y - 1 },
    ];

    for (const vizinho of vizinhos) {
      if (
        vizinho.x < 0 ||
        vizinho.x >= largura ||
        vizinho.y < 0 ||
        vizinho.y >= altura
      ) {
        continue;
      }

      const indiceVizinho = vizinho.y * largura + vizinho.x;

      if (visitado[indiceVizinho]) {
        continue;
      }

      visitado[indiceVizinho] = 1;

      if (pixelEhPreto(data[indiceVizinho])) {
        fila.push(vizinho);
      }
    }
  }

  const larguraComponente = maxX - minX + 1;
  const alturaComponente = maxY - minY + 1;

  return {
    x: minX,
    y: minY,
    largura: larguraComponente,
    altura: alturaComponente,
    area,
    centroX: minX + larguraComponente / 2,
    centroY: minY + alturaComponente / 2,
  };
}

function componenteEhCandidatoMarcador(componente, larguraImagem, alturaImagem) {
  const {
    largura,
    altura,
    area,
    centroY,
  } = componente;

  const menorLado = Math.min(largura, altura);
  const maiorLado = Math.max(largura, altura);

  const proporcao = maiorLado / menorLado;
  const areaCaixa = largura * altura;
  const preenchimento = area / areaCaixa;

  const tamanhoMinimo = larguraImagem * 0.008;
  const tamanhoMaximo = larguraImagem * 0.035;

  if (menorLado < tamanhoMinimo) {
    return false;
  }

  if (maiorLado > tamanhoMaximo) {
    return false;
  }

  if (proporcao > 1.45) {
    return false;
  }

  if (preenchimento < 0.65) {
    return false;
  }

  // Ignora QR Code, logo e textos do cabeçalho.
  // Os marcadores da tabela começam mais abaixo.
  if (centroY < alturaImagem * 0.22) {
    return false;
  }

  return true;
}

function encontrarMelhorRetanguloDeMarcadores({
  candidatos,
  largura,
  altura,
  rotacao,
}) {
  if (candidatos.length < 4) {
    return null;
  }

  let melhor = null;

  for (const superiorEsquerdo of candidatos) {
    for (const superiorDireito of candidatos) {
      for (const inferiorEsquerdo of candidatos) {
        for (const inferiorDireito of candidatos) {
          const pontos = [
            superiorEsquerdo,
            superiorDireito,
            inferiorEsquerdo,
            inferiorDireito,
          ];

          if (new Set(pontos).size !== 4) {
            continue;
          }

          const retangulo = avaliarRetangulo({
            superiorEsquerdo,
            superiorDireito,
            inferiorEsquerdo,
            inferiorDireito,
            larguraImagem: largura,
            alturaImagem: altura,
            rotacao,
          });

          if (!retangulo) {
            continue;
          }

          if (!melhor || retangulo.confianca > melhor.confianca) {
            melhor = retangulo;
          }
        }
      }
    }
  }

  return melhor;
}

function avaliarRetangulo({
  superiorEsquerdo,
  superiorDireito,
  inferiorEsquerdo,
  inferiorDireito,
  larguraImagem,
  alturaImagem,
  rotacao,
}) {
  if (!(superiorEsquerdo.centroX < superiorDireito.centroX)) {
    return null;
  }

  if (!(inferiorEsquerdo.centroX < inferiorDireito.centroX)) {
    return null;
  }

  if (!(superiorEsquerdo.centroY < inferiorEsquerdo.centroY)) {
    return null;
  }

  if (!(superiorDireito.centroY < inferiorDireito.centroY)) {
    return null;
  }

  const larguraTopo = distancia(superiorEsquerdo, superiorDireito);
  const larguraBase = distancia(inferiorEsquerdo, inferiorDireito);
  const alturaEsquerda = distancia(superiorEsquerdo, inferiorEsquerdo);
  const alturaDireita = distancia(superiorDireito, inferiorDireito);

  const larguraMedia = (larguraTopo + larguraBase) / 2;
  const alturaMedia = (alturaEsquerda + alturaDireita) / 2;

  if (larguraMedia < larguraImagem * 0.65) {
    return null;
  }

  if (alturaMedia < alturaImagem * 0.35) {
    return null;
  }

  const diferencaLargura = Math.abs(larguraTopo - larguraBase) / larguraMedia;
  const diferencaAltura = Math.abs(alturaEsquerda - alturaDireita) / alturaMedia;

  if (diferencaLargura > 0.35) {
    return null;
  }

  if (diferencaAltura > 0.35) {
    return null;
  }

  const areaRetangulo = larguraMedia * alturaMedia;
  const areaImagem = larguraImagem * alturaImagem;

  const proporcaoArea = areaRetangulo / areaImagem;

  const confianca =
    proporcaoArea -
    diferencaLargura * 0.4 -
    diferencaAltura * 0.4;

  return {
    rotacaoAplicada: rotacao,
    confianca: Number(confianca.toFixed(4)),
    marcadores: {
      superiorEsquerdo: pontoMarcador(superiorEsquerdo),
      superiorDireito: pontoMarcador(superiorDireito),
      inferiorEsquerdo: pontoMarcador(inferiorEsquerdo),
      inferiorDireito: pontoMarcador(inferiorDireito),
    },
    tabela: {
      xMin: Math.min(superiorEsquerdo.centroX, inferiorEsquerdo.centroX),
      xMax: Math.max(superiorDireito.centroX, inferiorDireito.centroX),
      yMin: Math.min(superiorEsquerdo.centroY, superiorDireito.centroY),
      yMax: Math.max(inferiorEsquerdo.centroY, inferiorDireito.centroY),
    },
  };
}

function pontoMarcador(componente) {
  return {
    x: Math.round(componente.centroX),
    y: Math.round(componente.centroY),
    largura: componente.largura,
    altura: componente.altura,
    area: componente.area,
  };
}

function distancia(a, b) {
  const dx = a.centroX - b.centroX;
  const dy = a.centroY - b.centroY;

  return Math.sqrt(dx * dx + dy * dy);
}

function pixelEhPreto(valorCinza) {
  return valorCinza < 70;
}

module.exports = {
  detectarMarcadoresFolha,
};
