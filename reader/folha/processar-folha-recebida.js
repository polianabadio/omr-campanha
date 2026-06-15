const {
  extrairQrCodeDaImagemBuffer,
  qrCodeEhDaFolha,
  extrairNumeroFolhaDoQrCode,
} = require("./extrair-qr-code");

const {
  detectarMarcadoresFolha,
} = require("./detectar-marcadores-folha");

const {
  normalizarFolhaPorMarcadores,
} = require("./normalizar-folha-por-marcadores");

const {
  lerBolinhasFolhaNormalizada,
} = require("../bolinhas/ler-bolinhas-folha-normalizada");

const {
  salvarMidiaRecebida,
} = require("../arquivos/salvar-midia-recebida");

const {
  formatarResultadoBolinhas,
} = require("../bolinhas/formatar-resultado-bolinhas");

const {
  avaliarQualidadeLeituraBolinhas,
} = require("../bolinhas/avaliar-qualidade-leitura-bolinhas");

const {
  STATUS_PROCESSAMENTO_FOLHA,
} = require("./status-processamento-folha");

const AtualizarMapaFolhaComLeituraService = require("../mapas/atualizar-mapa-folha-com-leitura-service");

const {
  obterPipefyConfig,
} = require("../pipefy/pipefy-config");

const PipefyClient = require("../pipefy/pipefy-client");
const MapearContatoPipefyService = require("../pipefy/mapear-contato-pipefy-service");
const SincronizarContatosPipefyService = require("../pipefy/sincronizar-contatos-pipefy-service");

async function processarFolhaRecebida({
  bufferArquivo,
  media,
  remetente,
  mensagemId,
  timestamp,
  aoDetectarFolhaValida,
}) {
  let payloadQrCode = null;

  try {
    payloadQrCode = await extrairQrCodeDaImagemBuffer(bufferArquivo);
  } catch (erro) {
    console.warn("Imagem ignorada. Falha ao tentar ler QR Code:", {
      remetente,
      mimeType: media.mimetype,
      erro: erro.message,
    });

    return {
      status: STATUS_PROCESSAMENTO_FOLHA.QR_NAO_ENCONTRADO,
      erro: erro.message,
    };
  }

  if (!payloadQrCode) {
    console.log("Imagem ignorada. Nenhum QR Code encontrado:", {
      remetente,
      mimeType: media.mimetype,
    });

    return {
      status: STATUS_PROCESSAMENTO_FOLHA.QR_NAO_ENCONTRADO,
    };
  }

  if (!qrCodeEhDaFolha(payloadQrCode)) {
    console.log("Imagem ignorada. QR Code invalido:", {
      remetente,
      payloadQrCode,
    });

    return {
      status: STATUS_PROCESSAMENTO_FOLHA.QR_INVALIDO,
      payloadQrCode,
    };
  }

  const numeroFolha = extrairNumeroFolhaDoQrCode(payloadQrCode);

  let gradeMarcadores = null;

  try {
    gradeMarcadores = await detectarMarcadoresFolha(bufferArquivo);
  } catch (erro) {
    console.warn("Imagem com QR valido, mas nao foi possivel detectar os marcadores:", {
      numeroFolha,
      remetente,
      mimeType: media.mimetype,
      erro: erro.message,
    });

    return {
      status: STATUS_PROCESSAMENTO_FOLHA.MARCADORES_NAO_ENCONTRADOS,
      numeroFolha,
      payloadQrCode,
      erro: erro.message,
    };
  }

  if (aoDetectarFolhaValida) {
    await aoDetectarFolhaValida({
      numeroFolha,
      payloadQrCode,
    });
  }

  let bufferFolhaNormalizada = null;

  try {
    bufferFolhaNormalizada = await normalizarFolhaPorMarcadores({
      bufferImagem: bufferArquivo,
      gradeMarcadores,
    });
  } catch (erro) {
    console.warn("Imagem com QR valido, mas falhou ao normalizar folha:", {
      numeroFolha,
      remetente,
      mimeType: media.mimetype,
      erro: erro.message,
    });

    return {
      status: STATUS_PROCESSAMENTO_FOLHA.FALHA_NORMALIZACAO,
      numeroFolha,
      payloadQrCode,
      gradeMarcadores,
      erro: erro.message,
    };
  }

  console.log("Folha normalizada salva para conferencia:", {
    numeroFolha,
  });

  let resultadoBolinhas = [];

  try {
    resultadoBolinhas = await lerBolinhasFolhaNormalizada(bufferFolhaNormalizada);
  } catch (erro) {
    console.warn("Imagem com QR valido, mas falhou ao ler bolinhas:", {
      numeroFolha,
      remetente,
      mimeType: media.mimetype,
      erro: erro.message,
    });

    return {
      status: STATUS_PROCESSAMENTO_FOLHA.FALHA_LEITURA_BOLINHAS,
      numeroFolha,
      payloadQrCode,
      gradeMarcadores,
      erro: erro.message,
    };
  }

  const resultadoFormatado = formatarResultadoBolinhas(resultadoBolinhas);
  const qualidadeLeitura = avaliarQualidadeLeituraBolinhas(resultadoFormatado);

  if (!qualidadeLeitura.valida) {
    console.warn("Leitura das bolinhas marcada como invalida/duvidosa:", {
      numeroFolha,
      remetente,
      qualidadeLeitura,
    });

    return {
      status: STATUS_PROCESSAMENTO_FOLHA.LEITURA_DUVIDOSA,
      numeroFolha,
      payloadQrCode,
      gradeMarcadores,
      resultadoBolinhas: resultadoFormatado,
      qualidadeLeitura,
    };
  }

  let atualizacaoMapa = null;

  try {
    const atualizarMapaFolhaComLeituraService =
      new AtualizarMapaFolhaComLeituraService();

    atualizacaoMapa = atualizarMapaFolhaComLeituraService.executar({
      numeroFolha,
      resultadoBolinhas: resultadoFormatado,
    });
  } catch (erro) {
    console.warn("Leitura valida, mas falhou ao atualizar mapa da folha:", {
      numeroFolha,
      remetente,
      erro: erro.message,
    });

    return {
      status: STATUS_PROCESSAMENTO_FOLHA.FALHA_ATUALIZACAO_MAPA,
      numeroFolha,
      payloadQrCode,
      gradeMarcadores,
      resultadoBolinhas: resultadoFormatado,
      qualidadeLeitura,
      erro: erro.message,
    };
  }

  let resultadoPipefy = null;

  try {
    const pipefyConfig = obterPipefyConfig();

    const sincronizarContatosPipefyService =
      new SincronizarContatosPipefyService({
        pipefyClient: new PipefyClient({
          token: pipefyConfig.token,
        }),
        mapearContatoPipefyService: new MapearContatoPipefyService(),
        tableId: pipefyConfig.tableId,
        fieldIdTelefone: pipefyConfig.fieldIdTelefone,
        fieldIdTipoContato: pipefyConfig.fieldIdTipoContato,
      });

    resultadoPipefy = await sincronizarContatosPipefyService.executar({
      contatosAtualizados: atualizacaoMapa.contatosAtualizados,
    });
  } catch (erro) {
    console.warn("Mapa atualizado, mas falhou ao sincronizar com Pipefy:", {
      numeroFolha,
      remetente,
      erro: erro.message,
    });

    return {
      status: STATUS_PROCESSAMENTO_FOLHA.FALHA_SINCRONIZACAO_PIPEFY,
      numeroFolha,
      payloadQrCode,
      gradeMarcadores,
      resultadoBolinhas: resultadoFormatado,
      qualidadeLeitura,
      atualizacaoMapa,
      erro: erro.message,
    };
  }

  const caminhoArquivo = salvarMidiaRecebida({
    bufferArquivo,
    mimeType: media.mimetype,
    remetente,
    numeroFolha,
  });

  console.log("Imagem recebida com QR Code valido!");

  return {
    status: STATUS_PROCESSAMENTO_FOLHA.OK,
    numeroFolha,
    caminhoArquivo,
    payloadQrCode,
    gradeMarcadores,
    resultadoBolinhas: resultadoFormatado,
    qualidadeLeitura,
    atualizacaoMapa,
    resultadoPipefy,
  };
}

module.exports = {
  processarFolhaRecebida,
};