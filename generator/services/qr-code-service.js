const QRCode = require("qrcode");

class QrCodeService {
  async gerarDataUrl({ nomeArquivo, numeroFolha, contatos }) {
    const payload = {
      numeroFolha
    };

    return QRCode.toDataURL(JSON.stringify(payload), {
      errorCorrectionLevel: "M",
      margin: 1,
      width: 300,
    });
  }
}

module.exports = QrCodeService;
