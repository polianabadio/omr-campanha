const fs = require("fs");
const path = require("path");

const CAMINHO_HTML = path.join(
  __dirname,
  "../templates/folhaLigacao/folhaLigacao.html"
);

const CAMINHO_CSS = path.join(
  __dirname,
  "../templates/folhaLigacao/folhaLigacao.css"
);

const CAMINHO_LOGO = path.join(
  __dirname,
  "../assets/logo.png"
);

function renderizarFolhaHtml({

  assessor,

  arquivoOrigem,

  qrCodeDataUrl,

  logoDataUrl,

  contatos,

  paginaAtual,

  totalPaginas,

}) {

  const templateHtml = fs.readFileSync(CAMINHO_HTML, "utf8");

  const css = fs.readFileSync(CAMINHO_CSS, "utf8");



  const logoFinalDataUrl = logoDataUrl || carregarImagemComoDataUrl(CAMINHO_LOGO);



  const linhas = contatos.map((contato, index) => {

    return `

      <tr>

        <td>${index + 1}</td>

        <td class="nome">${escapeHtml(contato.nome)}</td>

        <td class="telefone">${escapeHtml(contato.telefone)}</td>

        <td><span class="bubble"></span></td>

        <td><span class="bubble"></span></td>

        <td><span class="bubble"></span></td>

        <td class="observacoes"></td>

      </tr>

    `;

  }).join("");



  return templateHtml

    .replace("/* {{css}} */", css)

    .replaceAll("{{assessor}}", escapeHtml(assessor))

    .replaceAll("{{arquivoOrigem}}", escapeHtml(arquivoOrigem))

    .replaceAll("{{qrCodeDataUrl}}", qrCodeDataUrl)

    .replaceAll("{{logoDataUrl}}", logoFinalDataUrl)

    .replaceAll("{{paginaAtual}}", String(paginaAtual ?? ""))

    .replaceAll("{{totalPaginas}}", String(totalPaginas ?? ""))

    .replaceAll("{{linhas}}", linhas);

}

function carregarImagemComoDataUrl(caminhoImagem) {
  if (!fs.existsSync(caminhoImagem)) {
    console.warn(`Logo não encontrada em: ${caminhoImagem}`);
    return "";
  }

  const extensao = path.extname(caminhoImagem).toLowerCase();

  const mimeTypes = {
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".svg": "image/svg+xml",
  };

  const mimeType = mimeTypes[extensao];

  if (!mimeType) {
    throw new Error(`Formato de imagem não suportado para logo: ${extensao}`);
  }

  const base64 = fs.readFileSync(caminhoImagem).toString("base64");

  return `data:${mimeType};base64,${base64}`;
}

function escapeHtml(valor) {
  return String(valor ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

module.exports = {
  renderizarFolhaHtml,
};