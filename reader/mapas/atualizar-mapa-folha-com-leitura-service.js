const fs = require("fs");
const path = require("path");
const { caminhos } = require("../../generator/config");

class AtualizarMapaFolhaComLeituraService {
  constructor() {
    this.opcoesMapa = {
      apoiador: "apoiador",
      indeciso: "indeciso",
      nao_apoia: "naoApoia",
    };
  }

  executar({
    numeroFolha,
    resultadoBolinhas,
  }) {
    const caminhoMapa = this.obterCaminhoMapa(numeroFolha);
    const mapa = this.carregarMapa(caminhoMapa);

    const resultado = this.aplicarLeituraNoMapa({
      mapa,
      resultadoBolinhas,
    });

    this.salvarMapa(caminhoMapa, resultado.mapa);

    return {
      caminhoMapa,
      folhaId: resultado.mapa.folhaId,
      contatosAtualizados: resultado.contatosAtualizados,
      linhasIgnoradas: resultado.linhasIgnoradas,
    };
  }

  obterCaminhoMapa(numeroFolha) {
    const nomeMapa = `FOLHA-2026-${String(numeroFolha).padStart(6, "0")}.json`;

    return path.join(caminhos.saidaMapas, nomeMapa);
  }

  carregarMapa(caminhoMapa) {
    if (!fs.existsSync(caminhoMapa)) {
      throw new Error(`Mapa da folha nao encontrado: ${caminhoMapa}`);
    }

    return JSON.parse(fs.readFileSync(caminhoMapa, "utf8"));
  }

  salvarMapa(caminhoMapa, mapa) {
    fs.writeFileSync(
      caminhoMapa,
      JSON.stringify(mapa, null, 2),
      "utf8"
    );
  }

  aplicarLeituraNoMapa({
    mapa,
    resultadoBolinhas,
  }) {
    const leiturasPorLinha = new Map(
      resultadoBolinhas.map((item) => [item.linha, item])
    );

    const contatosAtualizados = [];
    const linhasIgnoradas = [];

    const linhas = mapa.linhas.map((linhaMapa) => {
      const leitura = leiturasPorLinha.get(linhaMapa.linha);

      if (!leitura) {
        linhasIgnoradas.push({
          linha: linhaMapa.linha,
          motivo: "leitura_nao_encontrada",
        });

        return linhaMapa;
      }

      if (leitura.status !== "ok") {
        linhasIgnoradas.push({
          linha: linhaMapa.linha,
          motivo: leitura.status,
          resposta: leitura.resposta,
        });

        return {
          ...linhaMapa,
          leituraAutomatica: this.montarRegistroLeitura({
            leitura,
            aplicada: false,
          }),
        };
      }

      const tipoContato = this.normalizarResposta(leitura.resposta);

      if (!tipoContato) {
        linhasIgnoradas.push({
          linha: linhaMapa.linha,
          motivo: "resposta_desconhecida",
          resposta: leitura.resposta,
        });

        return linhaMapa;
      }

      const linhaAtualizada = {
        ...linhaMapa,
        tipoContato,
        opcoes: this.marcarOpcao(tipoContato),
        leituraAutomatica: this.montarRegistroLeitura({
          leitura,
          aplicada: true,
        }),
        atualizadoEm: new Date().toISOString(),
      };

      contatosAtualizados.push({
        linha: linhaAtualizada.linha,
        nome: linhaAtualizada.nome,
        telefone: linhaAtualizada.telefone,
        tipoContato,
      });

      return linhaAtualizada;
    });

    return {
      mapa: {
        ...mapa,
        linhas,
        atualizadoEm: new Date().toISOString(),
      },
      contatosAtualizados,
      linhasIgnoradas,
    };
  }

  normalizarResposta(resposta) {
    return this.opcoesMapa[resposta] || null;
  }

  marcarOpcao(tipoContato) {
    return {
      apoiador: tipoContato === "apoiador",
      indeciso: tipoContato === "indeciso",
      naoApoia: tipoContato === "naoApoia",
    };
  }

  montarRegistroLeitura({
    leitura,
    aplicada,
  }) {
    return {
      aplicada,
      status: leitura.status,
      resposta: leitura.resposta,
      confianca: leitura.confianca,
      marcacoes: leitura.marcacoes,
      lidoEm: new Date().toISOString(),
    };
  }
}

module.exports = AtualizarMapaFolhaComLeituraService;