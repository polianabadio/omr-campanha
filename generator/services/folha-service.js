const path = require("path");
const { QUANTIDADE_CONTATOS_POR_FOLHA } = require("../config");

class FolhaService {
  dividirEmFolhas(contatos) {
    const folhas = [];

    for (let i = 0; i < contatos.length; i += QUANTIDADE_CONTATOS_POR_FOLHA) {
      folhas.push(contatos.slice(i, i + QUANTIDADE_CONTATOS_POR_FOLHA));
    }

    return folhas;
  }

  obterAssessor(nomeArquivo) {
    return path.parse(nomeArquivo).name;
  }

  montarNomePdf(numeroFolha) {
    return `FOLHA-2026-${String(numeroFolha).padStart(6, "0")}.pdf`;
  }

  montarNomeMapa(numeroFolha) {
    return `FOLHA-2026-${String(numeroFolha).padStart(6, "0")}.json`;
  }
}

module.exports = FolhaService;