const LIMITE_CONFIANCA_BAIXA = 0.12;
const MAXIMO_LINHAS_PROBLEMATICAS = 4;

function avaliarQualidadeLeituraBolinhas(resultadoFormatado) {
  const resumo = resultadoFormatado.reduce(
    (acc, item) => {
      const confianca = Number(item.confianca || 0);
      const baixaConfianca =
        item.status === "ok" && confianca < LIMITE_CONFIANCA_BAIXA;

      if (item.status === "sem_marcacao") {
        acc.semMarcacao++;
      }

      if (item.status === "multipla_marcacao") {
        acc.multiplaMarcacao++;
      }

      if (baixaConfianca) {
        acc.baixaConfianca++;
      }

      if (
        item.status === "multipla_marcacao" ||
        baixaConfianca
      ) {
        acc.linhasProblematicas++;
      }

      return acc;
    },
    {
      semMarcacao: 0,
      multiplaMarcacao: 0,
      baixaConfianca: 0,
      linhasProblematicas: 0,
    }
  );

  const motivos = [];

  if (resumo.linhasProblematicas > MAXIMO_LINHAS_PROBLEMATICAS) {
    motivos.push("muitas_linhas_duvidosas");
  }

  return {
    valida: motivos.length === 0,
    motivos,
    resumo,
  };
}

module.exports = {
  avaliarQualidadeLeituraBolinhas,
};
