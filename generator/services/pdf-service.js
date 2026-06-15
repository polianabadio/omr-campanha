const path = require("path");
const { caminhos } = require("../config");

class PdfService {
  async gerarPdf(browser, { html, nomePdf }) {
    const caminhoPdf = path.join(caminhos.saidaPdf, nomePdf);

    const page = await browser.newPage();

    await page.setContent(html, {
      waitUntil: "networkidle0",
    });

    await page.pdf({
      path: caminhoPdf,
      format: "A4",
      landscape: true,
      printBackground: true,
      margin: {
        top: "10mm",
        right: "10mm",
        bottom: "10mm",
        left: "10mm",
      },
    });

    await page.close();

    return caminhoPdf;
  }
}

module.exports = PdfService;