const sharp = require("sharp");

const CONFIG_BOLINHAS = {
  larguraImagem: 1800,
  alturaImagem: 900,

  quantidadeLinhas: 17,

  // Ajustados para a área normalizada entre os marcadores
  yPrimeiraLinha: 64,
  alturaLinha: 50,

  raioLeitura: 7,
  raioFundoInterno: 11,
  raioFundoExterno: 18,
  margemBuscaX: 18,
  margemBuscaY: 16,
  passoBusca: 2,

  percentualMinimoPreenchido: 0.18,
  percentualMinimoAzul: 0.05,
  percentualMinimoAzulConfiavel: 0.12,
  contrasteLocalMinimo: 0.16,
  contrasteMinimoEscuro: 0.22,
  diferencaMinimaEntreOpcoes: 0.1,

  colunas: [
    {
      nome: "apoiador",
      x: 835,
    },
    {
      nome: "indeciso",
      x: 974,
    },
    {
      nome: "nao_apoia",
      x: 1113,
    },
  ],
};

async function lerBolinhasFolhaNormalizada(bufferFolhaNormalizada) {
  const imagem = await sharp(bufferFolhaNormalizada, {
    limitInputPixels: false,
  })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const { data, info } = imagem;

  const resultados = [];
  const centrosPorTabela = detectarCentrosLinhasTabela({
    pixels: data,
    largura: info.width,
    altura: info.height,
    canais: info.channels,
  });
  const centrosPorMarcacoesAzuis = detectarCentrosLinhasPorMarcacoesAzuis({
    pixels: data,
    largura: info.width,
    altura: info.height,
    canais: info.channels,
  });

  const centrosLinhas = escolherCentrosLinhas({
    centrosPorTabela,
    centrosPorMarcacoesAzuis,
  });

  for (let indiceLinha = 0; indiceLinha < CONFIG_BOLINHAS.quantidadeLinhas; indiceLinha++) {
    const linha = indiceLinha + 1;

    const yCentro = centrosLinhas[indiceLinha] ??
      CONFIG_BOLINHAS.yPrimeiraLinha +
      indiceLinha * CONFIG_BOLINHAS.alturaLinha;

    const marcacoes = {};

    for (const coluna of CONFIG_BOLINHAS.colunas) {
      marcacoes[coluna.nome] = lerBolinhaComBuscaLocal({
        pixels: data,
        largura: info.width,
        altura: info.height,
        canais: info.channels,
        xCentro: coluna.x,
        yCentro,
        raio: CONFIG_BOLINHAS.raioLeitura,
      });
    }

    resultados.push({
      linha,
      marcacoes,
      resposta: interpretarResposta(marcacoes),
    });
  }

  return resultados;
}

function escolherCentrosLinhas({
  centrosPorTabela,
  centrosPorMarcacoesAzuis,
}) {
  if (
    centrosPorMarcacoesAzuis &&
    centrosPorMarcacoesAzuis.length === CONFIG_BOLINHAS.quantidadeLinhas
  ) {
    return centrosPorMarcacoesAzuis;
  }

  if (centrosPorTabela.length > 0) {
    return centrosPorTabela;
  }

  return centrosPorMarcacoesAzuis ?? [];
}

function detectarCentrosLinhasPorMarcacoesAzuis({
  pixels,
  largura,
  altura,
  canais,
}) {
  const grupos = [];
  let grupoAtual = null;

  for (let y = 20; y < altura - 20; y++) {
    let azuis = 0;

    for (let x = 720; x <= 1180; x += 2) {
      const indice = (y * largura + x) * canais;
      const r = pixels[indice];
      const g = pixels[indice + 1];
      const b = pixels[indice + 2];

      if (pixelEhTintaAzul({ r, g, b })) {
        azuis++;
      }
    }

    if (azuis < 3) {
      grupoAtual = null;
      continue;
    }

    if (!grupoAtual) {
      grupoAtual = {
        somaY: 0,
        peso: 0,
        yInicial: y,
        yFinal: y,
      };
      grupos.push(grupoAtual);
    }

    grupoAtual.somaY += y * azuis;
    grupoAtual.peso += azuis;
    grupoAtual.yFinal = y;
  }

  const centrosAzuis = grupos
    .filter((grupo) => {
      const alturaGrupo = grupo.yFinal - grupo.yInicial + 1;

      return grupo.peso >= 18 && alturaGrupo >= 4 && alturaGrupo <= 36;
    })
    .map((grupo) => grupo.somaY / grupo.peso)
    .sort((a, b) => a - b);

  if (centrosAzuis.length < 8) {
    return null;
  }

  const distancias = [];

  for (let indice = 1; indice < centrosAzuis.length; indice++) {
    const distancia = centrosAzuis[indice] - centrosAzuis[indice - 1];

    if (distancia >= 30 && distancia <= 65) {
      distancias.push(distancia);
    }
  }

  if (distancias.length < 6) {
    return null;
  }

  const alturaLinha = mediana(distancias);
  const deslocamentos = centrosAzuis.map((centro, indice) => {
    return centro - indice * alturaLinha;
  });
  const yPrimeiraLinha = mediana(deslocamentos);

  if (
    yPrimeiraLinha < 35 ||
    yPrimeiraLinha > 130 ||
    alturaLinha < 38 ||
    alturaLinha > 58
  ) {
    return null;
  }

  return Array.from(
    { length: CONFIG_BOLINHAS.quantidadeLinhas },
    (_, indice) => yPrimeiraLinha + indice * alturaLinha
  );
}

function detectarCentrosLinhasTabela({
  pixels,
  largura,
  altura,
  canais,
}) {
  const linhasHorizontais = detectarLinhasHorizontais({
    pixels,
    largura,
    altura,
    canais,
  });

  const sequencia = encontrarSequenciaLinhasTabela(linhasHorizontais);

  if (!sequencia) {
    return [];
  }

  return sequencia.slice(0, -1).map((linha, indice) => {
    return (linha + sequencia[indice + 1]) / 2;
  });
}

function detectarLinhasHorizontais({
  pixels,
  largura,
  altura,
  canais,
}) {
  const grupos = [];
  let grupoAtual = null;

  for (let y = 15; y < altura - 15; y++) {
    let total = 0;
    let escuros = 0;

    for (let x = 180; x < largura - 180; x += 3) {
      const indice = (y * largura + x) * canais;
      const r = pixels[indice];
      const g = pixels[indice + 1];
      const b = pixels[indice + 2];

      total++;

      if (pixelEhLinhaTabela({ r, g, b })) {
        escuros++;
      }
    }

    const densidade = total === 0 ? 0 : escuros / total;

    if (densidade < 0.055) {
      grupoAtual = null;
      continue;
    }

    if (!grupoAtual) {
      grupoAtual = {
        somaY: 0,
        peso: 0,
        maiorDensidade: 0,
      };
      grupos.push(grupoAtual);
    }

    grupoAtual.somaY += y * densidade;
    grupoAtual.peso += densidade;
    grupoAtual.maiorDensidade = Math.max(grupoAtual.maiorDensidade, densidade);
  }

  return grupos
    .filter((grupo) => grupo.peso > 0 && grupo.maiorDensidade >= 0.075)
    .map((grupo) => grupo.somaY / grupo.peso)
    .sort((a, b) => a - b);
}

function encontrarSequenciaLinhasTabela(linhasHorizontais) {
  let melhor = null;

  for (const linhaInicial of linhasHorizontais) {
    if (linhaInicial < 15 || linhaInicial > 130) {
      continue;
    }

    for (let alturaLinha = 42; alturaLinha <= 56; alturaLinha += 0.5) {
      const sequencia = [];
      let pontuacao = 0;

      for (let indice = 0; indice <= CONFIG_BOLINHAS.quantidadeLinhas; indice++) {
        const esperado = linhaInicial + indice * alturaLinha;
        const linhaEncontrada = encontrarLinhaMaisProxima({
          linhasHorizontais,
          y: esperado,
          tolerancia: 8,
        });

        if (linhaEncontrada === null) {
          sequencia.push(esperado);
          continue;
        }

        sequencia.push(linhaEncontrada);
        pontuacao += 1 - Math.min(1, Math.abs(linhaEncontrada - esperado) / 8);
      }

      if (!melhor || pontuacao > melhor.pontuacao) {
        melhor = {
          pontuacao,
          sequencia,
        };
      }
    }
  }

  if (!melhor || melhor.pontuacao < 8) {
    return null;
  }

  return melhor.sequencia;
}

function encontrarLinhaMaisProxima({
  linhasHorizontais,
  y,
  tolerancia,
}) {
  let melhor = null;
  let menorDistancia = Infinity;

  for (const linha of linhasHorizontais) {
    const distancia = Math.abs(linha - y);

    if (distancia > tolerancia || distancia >= menorDistancia) {
      continue;
    }

    melhor = linha;
    menorDistancia = distancia;
  }

  return melhor;
}

function mediana(valores) {
  const ordenados = [...valores].sort((a, b) => a - b);
  const meio = Math.floor(ordenados.length / 2);

  if (ordenados.length % 2 === 1) {
    return ordenados[meio];
  }

  return (ordenados[meio - 1] + ordenados[meio]) / 2;
}

function lerBolinhaComBuscaLocal({
  pixels,
  largura,
  altura,
  canais,
  xCentro,
  yCentro,
  raio,
}) {
  const leituraCentral = lerBolinha({
    pixels,
    largura,
    altura,
    canais,
    xCentro,
    yCentro,
    raio,
  });

  let melhorLeituraAzul = leituraCentral;

  for (
    let y = yCentro - CONFIG_BOLINHAS.margemBuscaY;
    y <= yCentro + CONFIG_BOLINHAS.margemBuscaY;
    y += CONFIG_BOLINHAS.passoBusca
  ) {
    for (
      let x = xCentro - CONFIG_BOLINHAS.margemBuscaX;
      x <= xCentro + CONFIG_BOLINHAS.margemBuscaX;
      x += CONFIG_BOLINHAS.passoBusca
    ) {
      const leitura = lerBolinha({
        pixels,
        largura,
        altura,
        canais,
        xCentro: x,
        yCentro: y,
        raio,
      });

      if (leitura.percentualAzul > melhorLeituraAzul.percentualAzul) {
        melhorLeituraAzul = leitura;
      }
    }
  }

  const percentualPreenchido = Math.max(
    melhorLeituraAzul.percentualAzul,
    leituraCentral.percentualEscuroLocal
  );

  return {
    marcada:
      melhorLeituraAzul.percentualAzul >= CONFIG_BOLINHAS.percentualMinimoAzul ||
      percentualPreenchido >= CONFIG_BOLINHAS.percentualMinimoPreenchido,
    percentualPreenchido: Number(percentualPreenchido.toFixed(3)),
    percentualAzul: melhorLeituraAzul.percentualAzul,
    percentualEscuro: leituraCentral.percentualEscuroLocal,
    percentualEscuroGlobal: leituraCentral.percentualEscuroGlobal,
    contrasteLocal: leituraCentral.contrasteLocal,
  };
}

function lerBolinha({
  pixels,
  largura,
  altura,
  canais,
  xCentro,
  yCentro,
  raio,
}) {
  let totalPixels = 0;
  let pixelsEscuros = 0;
  let pixelsAzuis = 0;
  let somaLuminosidadeCentro = 0;
  let totalPixelsFundo = 0;
  let somaLuminosidadeFundo = 0;
  const luminosidadesCentro = [];

  const raioFundoInterno = CONFIG_BOLINHAS.raioFundoInterno;
  const raioFundoExterno = CONFIG_BOLINHAS.raioFundoExterno;

  const xInicial = Math.max(0, Math.floor(xCentro - raioFundoExterno));
  const xFinal = Math.min(largura - 1, Math.ceil(xCentro + raioFundoExterno));
  const yInicial = Math.max(0, Math.floor(yCentro - raioFundoExterno));
  const yFinal = Math.min(altura - 1, Math.ceil(yCentro + raioFundoExterno));

  for (let y = yInicial; y <= yFinal; y++) {
    for (let x = xInicial; x <= xFinal; x++) {
      const dx = x - xCentro;
      const dy = y - yCentro;
      const distanciaQuadrada = dx * dx + dy * dy;

      const indice = (y * largura + x) * canais;
      const r = pixels[indice];
      const g = pixels[indice + 1];
      const b = pixels[indice + 2];
      const luminosidade = calcularLuminosidade({ r, g, b });

      if (
        distanciaQuadrada > raioFundoInterno * raioFundoInterno &&
        distanciaQuadrada <= raioFundoExterno * raioFundoExterno &&
        !pixelEhLinhaTabela({ r, g, b }) &&
        !pixelEhTintaAzul({ r, g, b })
      ) {
        totalPixelsFundo++;
        somaLuminosidadeFundo += luminosidade;
        continue;
      }

      if (distanciaQuadrada > raio * raio) {
        continue;
      }

      totalPixels++;
      somaLuminosidadeCentro += luminosidade;
      luminosidadesCentro.push(luminosidade);

      if (pixelEhTintaEscura({ r, g, b })) {
        pixelsEscuros++;
      }

      if (pixelEhTintaAzul({ r, g, b })) {
        pixelsAzuis++;
      }
    }
  }

  const percentualEscuro =
    totalPixels === 0 ? 0 : pixelsEscuros / totalPixels;

  const percentualAzul =
    totalPixels === 0 ? 0 : pixelsAzuis / totalPixels;

  const luminosidadeCentro =
    totalPixels === 0 ? 255 : somaLuminosidadeCentro / totalPixels;
  const luminosidadeFundo =
    totalPixelsFundo === 0 ? 255 : somaLuminosidadeFundo / totalPixelsFundo;
  const limiteEscuroLocal = Math.min(120, luminosidadeFundo - 42);
  const pixelsEscurosLocais = luminosidadesCentro.filter((luminosidade) => {
    return luminosidade <= limiteEscuroLocal;
  }).length;
  const percentualEscuroLocal =
    totalPixels === 0 ? 0 : pixelsEscurosLocais / totalPixels;
  const contrasteLocal = Math.max(
    0,
    (luminosidadeFundo - luminosidadeCentro) / 255
  );
  const percentualEscuroAjustado =
    contrasteLocal >= CONFIG_BOLINHAS.contrasteLocalMinimo
      ? Math.max(percentualEscuroLocal, percentualEscuro)
      : percentualEscuroLocal;

  return {
    marcada:
      percentualAzul >= CONFIG_BOLINHAS.percentualMinimoAzul ||
      percentualEscuroAjustado >= CONFIG_BOLINHAS.percentualMinimoPreenchido,
    percentualPreenchido: Number(Math.max(percentualAzul, percentualEscuroAjustado).toFixed(3)),
    percentualAzul: Number(percentualAzul.toFixed(3)),
    percentualEscuro: Number(percentualEscuroAjustado.toFixed(3)),
    percentualEscuroLocal: Number(percentualEscuroAjustado.toFixed(3)),
    percentualEscuroGlobal: Number(percentualEscuro.toFixed(3)),
    contrasteLocal: Number(contrasteLocal.toFixed(3)),
  };
}

function interpretarResposta(marcacoes) {
  const existeMarcacaoAzul = Object.values(marcacoes).some((leitura) => {
    return leitura.percentualAzul >= CONFIG_BOLINHAS.percentualMinimoAzulConfiavel;
  });

  const menorPercentualEscuro = Math.min(
    ...Object.values(marcacoes).map((leitura) => leitura.percentualEscuro)
  );

  const percentualMinimo = existeMarcacaoAzul
    ? CONFIG_BOLINHAS.percentualMinimoAzul
    : CONFIG_BOLINHAS.contrasteMinimoEscuro;

  const opcoesOrdenadas = Object.entries(marcacoes)
    .map(([nome, leitura]) => ({
      nome,
      percentualPreenchido: existeMarcacaoAzul
        ? leitura.percentualAzul
        : Math.max(0, leitura.percentualEscuro - menorPercentualEscuro),
    }))
    .sort((a, b) => b.percentualPreenchido - a.percentualPreenchido);

  const melhorOpcao = opcoesOrdenadas[0];
  const segundaOpcao = opcoesOrdenadas[1];

  if (
    !melhorOpcao ||
    melhorOpcao.percentualPreenchido < percentualMinimo
  ) {
    return {
      status: "sem_marcacao",
      valor: null,
    };
  }

  if (
    segundaOpcao &&
    segundaOpcao.percentualPreenchido >= percentualMinimo &&
    melhorOpcao.percentualPreenchido - segundaOpcao.percentualPreenchido <
      CONFIG_BOLINHAS.diferencaMinimaEntreOpcoes
  ) {
    return {
      status: "multipla_marcacao",
      valor: opcoesOrdenadas
        .filter((opcao) => opcao.percentualPreenchido >= percentualMinimo)
        .map((opcao) => opcao.nome),
    };
  }

  return {
    status: "ok",
    valor: melhorOpcao.nome,
  };
}

function pixelEhTintaAzul({ r, g, b }) {
  return b > r + 25 && b > g + 10 && r < 190 && g < 200;
}

function pixelEhTintaEscura({ r, g, b }) {
  const luminosidade = calcularLuminosidade({ r, g, b });

  return luminosidade < 95;
}

function pixelEhLinhaTabela({ r, g, b }) {
  const luminosidade = calcularLuminosidade({ r, g, b });

  return luminosidade < 150 && Math.max(r, g, b) - Math.min(r, g, b) < 45;
}

function calcularLuminosidade({ r, g, b }) {
  return r * 0.299 + g * 0.587 + b * 0.114;
}

module.exports = {
  lerBolinhasFolhaNormalizada,
};
