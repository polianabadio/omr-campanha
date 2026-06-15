function obterPipefyConfig() {
  const obrigatorios = [
    "PIPEFY_TOKEN",
    "PIPEFY_TABLE_ID",
    "PIPEFY_FIELD_ID_TELEFONE",
    "PIPEFY_FIELD_ID_TIPO_CONTATO",
  ];

  for (const nome of obrigatorios) {
    if (!process.env[nome]) {
      throw new Error(`${nome} nao configurado no .env`);
    }
  }

  return {
    token: process.env.PIPEFY_TOKEN,
    tableId: process.env.PIPEFY_TABLE_ID,
    fieldIdTelefone: process.env.PIPEFY_FIELD_ID_TELEFONE,
    fieldIdTipoContato: process.env.PIPEFY_FIELD_ID_TIPO_CONTATO,
  };
}

module.exports = {
  obterPipefyConfig,
};