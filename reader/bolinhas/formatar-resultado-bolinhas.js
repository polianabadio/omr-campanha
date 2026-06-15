function formatarResultadoBolinhas(resultadoBolinhas) {
  return resultadoBolinhas.map((item) => {
    return {
      linha: item.linha,
      status: item.resposta.status,
      resposta: item.resposta.valor,
      confianca: calcularConfiancaLinha(item),
      marcacoes: {
        apoiador: item.marcacoes.apoiador.percentualPreenchido,
        indeciso: item.marcacoes.indeciso.percentualPreenchido,
        nao_apoia: item.marcacoes.nao_apoia.percentualPreenchido,
      },
    };
  });
}

function calcularConfiancaLinha(item) {
  const valores = Object.values(item.marcacoes)
    .map((marcacao) => marcacao.percentualPreenchido)
    .sort((a, b) => b - a);

  const maior = valores[0] || 0;
  const segundoMaior = valores[1] || 0;

  return Number((maior - segundoMaior).toFixed(3));
}

module.exports = {
  formatarResultadoBolinhas,
};
