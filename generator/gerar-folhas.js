const puppeteer = require("puppeteer");

const EstruturaService = require("./services/estrutura-service");
const ControleService = require("./services/controle-service");
const ExcelService = require("./services/excel-service");
const FolhaService = require("./services/folha-service");
const QrCodeService = require("./services/qr-code-service");
const PdfService = require("./services/pdf-service");
const MapaFolhaService = require("./services/mapa-folha-service");

const { renderizarFolhaHtml } = require("./services/template-service");

class GerarFolhas {
  constructor() {
    this.estruturaService = new EstruturaService();
    this.controleService = new ControleService();
    this.excelService = new ExcelService();
    this.folhaService = new FolhaService();
    this.qrCodeService = new QrCodeService();
    this.pdfService = new PdfService();
    this.mapaFolhaService = new MapaFolhaService();

    this.estruturaService.garantirEstrutura();
  }

  async processarArquivo(browser, controle, nomeArquivo) {
    const contatos = this.excelService.lerContatosDoExcel(nomeArquivo);

    if (!contatos.length) {
      console.log(`Ignorado ${nomeArquivo}: nenhum contato encontrado.`);
      return;
    }

    console.log(`Processando ${nomeArquivo}: ${contatos.length} contatos`);

    const assessor = this.folhaService.obterAssessor(nomeArquivo);
    const folhas = this.folhaService.dividirEmFolhas(contatos);
    const folhasGeradas = [];

    let numeroFolha = this.controleService.obterProximoNumeroFolha(controle);

    const totalPaginas = folhas.length;

    for (let indiceFolha = 0; indiceFolha < folhas.length; indiceFolha++) {
      const contatosDaFolha = folhas[indiceFolha];

      const paginaAtual = indiceFolha + 1;

      const resultado = await this.gerarFolha(browser, {
        nomeArquivo,
        numeroFolha,
        assessor,
        contatos: contatosDaFolha,
        paginaAtual,
        totalPaginas,
  });

  folhasGeradas.push(resultado);

  console.log(`PDF gerado: ${resultado.caminhoPdf}`);
  console.log(`Mapa gerado: ${resultado.caminhoMapa}`);

  numeroFolha++;
}

    this.controleService.registrarProcessamento(controle, {
      arquivo: nomeArquivo,
      quantidadeContatos: contatos.length,
      quantidadeFolhas: folhas.length,
      folhasGeradas,
    });

    console.log(`Finalizado ${nomeArquivo}: ${folhas.length} folhas`);
  }

  async gerarFolha(browser, {
  nomeArquivo,
  numeroFolha,
  assessor,
  contatos,
  paginaAtual,
  totalPaginas,
}) {
  const nomePdf = this.folhaService.montarNomePdf(numeroFolha);
  const nomeMapa = this.folhaService.montarNomeMapa(numeroFolha);

  const qrCodeDataUrl = await this.qrCodeService.gerarDataUrl({
    numeroFolha,
  });

  const html = renderizarFolhaHtml({
    assessor,
    arquivoOrigem: nomeArquivo,
    qrCodeDataUrl,
    contatos,
    paginaAtual,
    totalPaginas,
  });

  const caminhoPdf = await this.pdfService.gerarPdf(browser, {
    html,
    nomePdf,
  });

  const mapa = this.mapaFolhaService.gerarMapa({
    nomeArquivo,
    numeroFolha,
    assessor,
    nomePdf,
    contatos,
    paginaAtual,
    totalPaginas,
  });

  const caminhoMapa = this.mapaFolhaService.salvarMapa({
    nomeMapa,
    mapa,
  });

  return {
    numero: numeroFolha,
    paginaAtual,
    totalPaginas,
    arquivoPdf: nomePdf,
    caminhoPdf,
    arquivoMapa: nomeMapa,
    caminhoMapa,
  };
}

  async executar() {
    const controle = this.controleService.carregar();
    const arquivosExcel = this.excelService.listarArquivosExcel();

    if (!arquivosExcel.length) {
      console.log("Nenhum arquivo Excel encontrado em data/entrada.");
      return;
    }

    const arquivosPendentes = arquivosExcel.filter(
      (arquivo) => !this.controleService.arquivoJaProcessado(controle, arquivo)
    );

    if (!arquivosPendentes.length) {
      console.log("Nenhum arquivo pendente para processar.");
      return;
    }

    const browser = await puppeteer.launch({
      headless: "new",
    });

    try {
      for (const nomeArquivo of arquivosPendentes) {
        await this.processarArquivo(browser, controle, nomeArquivo);
      }
    } finally {
      await browser.close();
    }

    console.log("Processamento concluído.");
  }

  async executarArquivo(nomeArquivo) {
  const controle = this.controleService.carregar();

  if (this.controleService.arquivoJaProcessado(controle, nomeArquivo)) {
    console.log(`Arquivo já processado: ${nomeArquivo}`);
    return null;
  }

  const arquivosExcel = this.excelService.listarArquivosExcel();

  if (!arquivosExcel.includes(nomeArquivo)) {
    console.log(`Arquivo não encontrado em data/entrada: ${nomeArquivo}`);
    return null;
  }

  const browser = await puppeteer.launch({
    headless: "new",
  });

  try {
    return await this.processarArquivo(browser, controle, nomeArquivo);
  } finally {
    await browser.close();
  }
}
}

async function main() {
  const gerador = new GerarFolhas();
  await gerador.executar();
}

if (require.main === module) {
  main().catch((erro) => {
    console.error("Erro:", erro);
    process.exit(1);
  });
}

module.exports = GerarFolhas;
