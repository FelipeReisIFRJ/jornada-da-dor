/*
  Configuração da Jornada da Dor.

  LOG_URL: endereço que recebe as respostas para a análise de itens do piloto.
    - Deixe vazio ('') para não enviar nada: o jogo funciona só no navegador da pessoa.
    - Para coletar respostas numa planilha Google, siga a seção "Coleta de respostas" do LEIAME.md
      e cole aqui o endereço do Apps Script (termina em /exec).
  Quando LOG_URL está preenchido, o jogo pede consentimento antes de enviar qualquer dado,
  e só envia se a pessoa aceitar. Ajuste o texto ao TCLE aprovado pelo seu CEP.
*/
window.JORNADA_CONFIG = {
  LOG_URL: '',
  NOTA_CORTE_CASTELO: 3,
  // Casa de Revisão: espera (em minutos) antes de cada revisão de um equívoco. Errar volta ao primeiro intervalo.
  REVISAO_INTERVALOS_MIN: [10, 1440, 4320, 10080],
  CONSENTIMENTO: {
    titulo: 'Participação no estudo piloto',
    texto: 'Este jogo faz parte de um estudo piloto. Se você aceitar, suas respostas serão enviadas de forma anônima (sem nome, e-mail ou dado que identifique você) para analisarmos a qualidade das questões. Você pode jogar normalmente mesmo sem aceitar.',
    aceitar: 'Aceito participar',
    recusar: 'Só quero jogar'
  }
};
