const fs = require("fs");
const { caminhos } = require("../config");

class ControleService {
  carregar() {
    const conteudo = fs.readFileSync(caminhos.controle, "utf8").trim();

    if (!conteudo) {
      return [];
    }

    return JSON.parse(conteudo);
  }

  salvar(controle) {
    fs.writeFileSync(
      caminhos.controle,
      JSON.stringify(controle, null, 2),
      "utf8"
    );
  }

  arquivoJaProcessado(controle, nomeArquivo) {
    return controle.some((item) => item.arquivo === nomeArquivo);
  }

  obterProximoNumeroFolha(controle) {
    const totalFolhasGeradas = controle.reduce((total, item) => {
      return total + (item.folhasGeradas?.length || 0);
    }, 0);

    return totalFolhasGeradas + 1;
  }

  registrarProcessamento(controle, registro) {
    controle.push({
      arquivo: registro.arquivo,
      quantidadeContatos: registro.quantidadeContatos,
      quantidadeFolhas: registro.quantidadeFolhas,
      folhasGeradas: registro.folhasGeradas,
      processadoEm: new Date().toISOString(),
    });

    this.salvar(controle);
  }
}

module.exports = ControleService;