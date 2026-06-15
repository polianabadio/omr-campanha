const path = require("path");

const DATA_DIR = path.join(__dirname, "../data");

module.exports = {
  QUANTIDADE_CONTATOS_POR_FOLHA: 17,

  caminhos: {
    entrada: path.join(DATA_DIR, "entrada"),
    controle: path.join(DATA_DIR, "controle/processados.json"),
    saidaPdf: path.join(DATA_DIR, "folhas/pdf"),
    saidaMapas: path.join(DATA_DIR, "mapas"),
  },
};