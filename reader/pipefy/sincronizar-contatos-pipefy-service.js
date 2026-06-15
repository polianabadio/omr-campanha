class SincronizarContatosPipefyService {
  constructor({
    pipefyClient,
    mapearContatoPipefyService,
    tableId,
    fieldIdTelefone,
    fieldIdTipoContato,
  }) {
    this.pipefyClient = pipefyClient;
    this.mapearContatoPipefyService = mapearContatoPipefyService;
    this.tableId = tableId;
    this.fieldIdTelefone = fieldIdTelefone;
    this.fieldIdTipoContato = fieldIdTipoContato;
  }

  async executar({ contatosAtualizados }) {
    const sincronizados = [];
    const ignorados = [];
    const falhas = [];

    for (const contato of contatosAtualizados) {
      const mapeamento = this.mapearContatoPipefyService.executar(contato);

      if (!mapeamento.valido) {
        ignorados.push(mapeamento);
        continue;
      }

      try {
        const registro = await this.pipefyClient.buscarRegistroPorTelefone({
          tableId: this.tableId,
          fieldIdTelefone: this.fieldIdTelefone,
          telefone: mapeamento.telefone,
        });

        if (!registro) {
          ignorados.push({
            valido: false,
            motivo: "registro_nao_encontrado_por_telefone",
            contato,
          });

          continue;
        }

        await this.pipefyClient.atualizarCampoRegistro({
          tableRecordId: registro.id,
          fieldId: this.fieldIdTipoContato,
          valor: mapeamento.valorPipefy,
        });

        sincronizados.push({
          linha: contato.linha,
          nome: contato.nome,
          telefone: contato.telefone,
          tableRecordId: registro.id,
          tipoContato: contato.tipoContato,
          valorPipefy: mapeamento.valorPipefy,
        });
      } catch (erro) {
        falhas.push({
          linha: contato.linha,
          nome: contato.nome,
          telefone: contato.telefone,
          tipoContato: contato.tipoContato,
          erro: erro.message,
        });
      }
    }

    return {
      sincronizados,
      ignorados,
      falhas,
    };
  }
}

module.exports = SincronizarContatosPipefyService;