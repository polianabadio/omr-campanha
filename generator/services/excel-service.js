const fs = require("fs");
const path = require("path");
const XLSX = require("xlsx");
const { caminhos } = require("../config");

class ExcelService {
  listarArquivosExcel() {
    return fs
      .readdirSync(caminhos.entrada)
      .filter((arquivo) => {
        const extensao = path.extname(arquivo).toLowerCase();

        return [".xlsx", ".xls"].includes(extensao) && !arquivo.startsWith("~$");
      });
  }

  lerContatosDoExcel(nomeArquivo) {
    const caminhoArquivo = path.join(caminhos.entrada, nomeArquivo);

    const workbook = XLSX.readFile(caminhoArquivo);
    const nomePrimeiraAba = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[nomePrimeiraAba];

    const linhas = XLSX.utils.sheet_to_json(worksheet, {
      defval: "",
    });

    return linhas
      .map((linha) => this.mapearContato(linha))
      .filter((contato) => contato.nome || contato.telefone);
  }

  mapearContato(linha) {
    return {
      nome:
        linha.Nome ||
        linha.nome ||
        linha.NOME ||
        linha["Nome completo"] ||
        linha["nome completo"] ||
        "",

      telefone:
        linha.Telefone ||
        linha.telefone ||
        linha.TELEFONE ||
        linha.Celular ||
        linha.celular ||
        linha.CELULAR ||
        linha.Whatsapp ||
        linha.whatsapp ||
        linha.WHATSAPP ||
        "",
    };
  }
}

module.exports = ExcelService;