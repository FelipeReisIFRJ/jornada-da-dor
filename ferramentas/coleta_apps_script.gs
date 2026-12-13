/**
 * Recebe as respostas do jogo Jornada da Dor e grava na aba "respostas".
 * Como instalar: veja a seção "Coleta de respostas" do LEIAME.md.
 */
var COLS = ['pid', 'ts', 'versao', 'ev', 'tipo', 'reino', 'fase', 'questao', 'etapa', 'resposta', 'gabarito', 'acerto', 'equivoco', 'pontos', 'aprovado'];

function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sh = ss.getSheetByName('respostas') || ss.insertSheet('respostas');
    if (sh.getLastRow() === 0) sh.appendRow(['recebido_em'].concat(COLS));
    var d = JSON.parse(e.postData.contents);
    sh.appendRow([new Date()].concat(COLS.map(function (c) { return d[c] === undefined ? '' : d[c]; })));
  } finally {
    lock.releaseLock();
  }
  return ContentService.createTextOutput('ok');
}
