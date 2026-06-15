class PipefyClient {
  constructor({ token }) {
    this.token = token;
    this.endpoint = "https://api.pipefy.com/graphql";
  }

  async executar(query, variables = {}) {
    const resposta = await fetch(this.endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        query,
        variables,
      }),
    });

    const dados = await resposta.json();

    if (!resposta.ok || dados.errors) {
      throw new Error(JSON.stringify(dados.errors || dados));
    }

    return dados.data;
  }

  async buscarRegistroPorTelefone({
    tableId,
    fieldIdTelefone,
    telefone,
  }) {
    const query = `
      query BuscarRegistroPorTelefone($tableId: String!, $fieldIdTelefone: String!, $telefone: String!) {
        findRecords(
          tableId: $tableId,
          search: {
            fieldId: $fieldIdTelefone,
            fieldValue: $telefone
          }
        ) {
          edges {
            node {
              id
              title
            }
          }
        }
      }
    `;

    const dados = await this.executar(query, {
      tableId: String(tableId),
      fieldIdTelefone,
      telefone: String(telefone).trim(),
    });

    const registros = dados.findRecords?.edges?.map((edge) => edge.node) || [];

    if (registros.length === 0) {
      return null;
    }

    if (registros.length > 1) {
      throw new Error(`Mais de um registro encontrado para o telefone: ${telefone}`);
    }

    return registros[0];
  }

  async atualizarCampoRegistro({
    tableRecordId,
    fieldId,
    valor,
  }) {
    const mutation = `
      mutation AtualizarCampoRegistro($tableRecordId: ID!, $fieldId: ID!, $valor: [UndefinedInput]) {
        setTableRecordFieldValue(input: {
          table_record_id: $tableRecordId,
          field_id: $fieldId,
          value: $valor
        }) {
          table_record {
            id
          }
        }
      }
    `;

    return await this.executar(mutation, {
      tableRecordId: String(tableRecordId),
      fieldId,
      valor: [valor],
    });
  }
}

module.exports = PipefyClient;