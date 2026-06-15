const fs = require("fs");
const path = require("path");
const { caminhos } = require("../config");

class MapaFolhaService {
  gerarMapa({
    nomeArquivo,
    numeroFolha,
    assessor,
    nomePdf,
    contatos,
  }) {
    return {
      folhaId: numeroFolha,
      arquivoOrigem: nomeArquivo,
      arquivoPdf: nomePdf,
      assessor,
      quantidadeContatos: contatos.length,
      geradoEm: new Date().toISOString(),

      leituraAutomatica: {
        tipo: "OMR",
        opcoes: [
          "apoiador",
          "indeciso",
          "naoApoia"
        ]
      },

      linhas: contatos.map((contato, index) => ({
        linha: index + 1,
        nome: contato.nome,
        telefone: contato.telefone,

        opcoes: {
          apoiador: null,
          indeciso: null,
          naoApoia: null
        }
      })),
    };
  }

  salvarMapa({ nomeMapa, mapa }) {
    const caminhoMapa = path.join(caminhos.saidaMapas, nomeMapa);

    fs.writeFileSync(
      caminhoMapa,
      JSON.stringify(mapa, null, 2),
      "utf8"
    );

    return caminhoMapa;
  }
}

module.exports = MapaFolhaService;
