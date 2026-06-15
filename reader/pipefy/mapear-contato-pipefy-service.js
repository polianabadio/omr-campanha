class MapearContatoPipefyService {
  constructor() {
    this.valoresPipefyPorTipoContato = {
      apoiador: "Apoiador(a) 2026",
      indeciso: "Indeciso(a) 2026",
      naoApoia: "Não apoia 2026",
    };
  }

  executar(contato) {
    if (!contato.telefone) {
      return {
        valido: false,
        motivo: "telefone_ausente",
        contato,
      };
    }

    if (!contato.tipoContato) {
      return {
        valido: false,
        motivo: "tipo_contato_ausente",
        contato,
      };
    }

    const valorPipefy = this.valoresPipefyPorTipoContato[contato.tipoContato];

    if (!valorPipefy) {
      return {
        valido: false,
        motivo: "tipo_contato_desconhecido",
        contato,
      };
    }

    return {
      valido: true,
      telefone: String(contato.telefone).trim(),
      valorPipefy,
      contato,
    };
  }
}

module.exports = MapearContatoPipefyService;