const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const test = require("node:test");

const {
  detectarMarcadoresFolha,
} = require("../reader/folha/detectar-marcadores-folha");
const {
  normalizarFolhaPorMarcadores,
} = require("../reader/folha/normalizar-folha-por-marcadores");
const {
  lerBolinhasFolhaNormalizada,
} = require("../reader/bolinhas/ler-bolinhas-folha-normalizada");
const {
  formatarResultadoBolinhas,
} = require("../reader/bolinhas/formatar-resultado-bolinhas");
const {
  avaliarQualidadeLeituraBolinhas,
} = require("../reader/bolinhas/avaliar-qualidade-leitura-bolinhas");

const DIR_IMAGENS = path.join(__dirname, "..", "data", "recebidos", "whatsapp");

async function processarImagem(nomeArquivo) {
  const bufferArquivo = fs.readFileSync(path.join(DIR_IMAGENS, nomeArquivo));
  const gradeMarcadores = await detectarMarcadoresFolha(bufferArquivo);
  const bufferFolhaNormalizada = await normalizarFolhaPorMarcadores({
    bufferImagem: bufferArquivo,
    gradeMarcadores,
  });
  const resultado = await lerBolinhasFolhaNormalizada(bufferFolhaNormalizada);

  return formatarResultadoBolinhas(resultado);
}

test("le fotos verticais validas da folha 72 sem deslocar as linhas", async () => {
  const esperado = [
    "apoiador",
    "apoiador",
    "apoiador",
    "apoiador",
    "apoiador",
    "apoiador",
    "apoiador",
    "indeciso",
    "indeciso",
    "indeciso",
    "indeciso",
    "indeciso",
    "indeciso",
    "nao_apoia",
    "apoiador",
    "indeciso",
    "nao_apoia",
  ];

  for (const nomeArquivo of ["folha-72.jpg", "folha-72(1).jpg"]) {
    const resultado = await processarImagem(nomeArquivo);
    const respostas = resultado.map((linha) => linha.resposta);
    const qualidade = avaliarQualidadeLeituraBolinhas(resultado);

    assert.deepEqual(respostas, esperado, nomeArquivo);
    assert.equal(qualidade.valida, true, nomeArquivo);
  }
});

test("marca foto com leitura muito duvidosa como invalida", async () => {
  const resultado = await processarImagem("folha-1(4).jpg");
  const qualidade = avaliarQualidadeLeituraBolinhas(resultado);

  assert.equal(qualidade.valida, false);
  assert.ok(qualidade.motivos.includes("muitas_linhas_duvidosas"));
});
