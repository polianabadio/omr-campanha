const fs = require("fs");
const path = require("path");
const { caminhos } = require("../config");

class EstruturaService {
  garantirEstrutura() {
    this.garantirDiretorio(caminhos.entrada);
    this.garantirDiretorio(path.dirname(caminhos.controle));
    this.garantirDiretorio(caminhos.saidaPdf);
    this.garantirDiretorio(caminhos.saidaMapas);

    this.garantirArquivoJson(caminhos.controle, []);
  }

  garantirDiretorio(caminho) {
    if (!fs.existsSync(caminho)) {
      fs.mkdirSync(caminho, { recursive: true });
    }
  }

  garantirArquivoJson(caminho, valorInicial) {
    if (!fs.existsSync(caminho)) {
      fs.writeFileSync(
        caminho,
        JSON.stringify(valorInicial, null, 2),
        "utf8"
      );
    }
  }
}

module.exports = EstruturaService;