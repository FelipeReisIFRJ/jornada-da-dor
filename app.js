/* Jornada da Dor — lógica do jogo (sem dependências). */
(function () {
  'use strict';
  var D = window.GAME_DATA, LAY = window.MAP_LAYOUT, CFG = window.JORNADA_CONFIG || {};
  var CUT = CFG.NOTA_CORTE_CASTELO || 3;
  var ORDER = ['1', '2', '3A', '3B', '4'];
  var KEY = 'jornada-dor-v3', LOGKEY = 'jornada-dor-log', PIDKEY = 'jornada-dor-pid', CONSKEY = 'jornada-dor-consent', INTROKEY = 'jornada-dor-intro';
  var QBY = {}, LO = {}, CAS = {}, WBY = {};
  D.Q.forEach(function (q) { QBY[q.i] = q; (LO[q.lo] = LO[q.lo] || []).push(q.i); });
  D.CAS.forEach(function (c) { CAS[c.world] = c; });
  D.W.forEach(function (w) { WBY[w.id] = w; });
  var TOTAL = D.W.reduce(function (n, w) { return n + w.ph.length; }, 0);

  /* ---------- armazenamento ---------- */
  function store(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function read(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function fresh() { return { v: 3, view: 'geral', w: '1', unlocked: ['1'], P: {}, beaten: {}, tags: {}, pts: 0, bonus: {}, fixed: {}, open: null }; }
  function load() { var s = null; try { s = JSON.parse(read(KEY) || 'null'); } catch (e) {} return s && s.v === 3 ? Object.assign({ pts: 0, bonus: {}, fixed: {} }, s, { open: null }) : fresh(); }
  var S = load();
  var TITLE = true;
  function save() { var c = Object.assign({}, S, { open: null }); store(KEY, JSON.stringify(c)); }
  function set(p, keepScroll) { Object.assign(S, p); save(); render(keepScroll); }

  /* ---------- registro anônimo ---------- */
  function pid() { var p = read(PIDKEY); if (!p) { p = 'p-' + Math.random().toString(36).slice(2, 10); store(PIDKEY, p); } return p; }
  function log(ev) {
    var row = Object.assign({ pid: pid(), ts: new Date().toISOString(), versao: D.version }, ev);
    var L = []; try { L = JSON.parse(read(LOGKEY) || '[]'); } catch (e) {}
    L.push(row); if (L.length > 5000) L = L.slice(-5000); store(LOGKEY, JSON.stringify(L));
    if (CFG.LOG_URL && read(CONSKEY) === 'sim') {
      try { navigator.sendBeacon(CFG.LOG_URL, new Blob([JSON.stringify(row)], { type: 'text/plain' })); } catch (e) {}
    }
  }

  /* ---------- utilidades ---------- */
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function lp(lo) { return S.P[lo] || { st: 0, err: 0, since: 0, seen: [], miss: [], stations: 0, done: false }; }
  function setP(lo, p) { var P = Object.assign({}, S.P); P[lo] = p; return P; }
  function nextQ(lo, seen, avoid) {
    var pool = LO[lo], c = pool.filter(function (i) { return seen.indexOf(i) < 0 && i !== avoid; }), s2 = seen;
    if (!c.length) { s2 = []; c = pool.filter(function (i) { return i !== avoid; }); }
    return { id: c[0], seen: s2.concat([c[0]]) };
  }
  function addTag(tag) { var t = Object.assign({}, S.tags[S.w] || {}); t[tag] = (t[tag] || 0) + 1; var T = Object.assign({}, S.tags); T[S.w] = t; var F = Object.assign({}, S.fixed || {}); delete F[tag]; S.fixed = F; return T; }

  /* ---------- fase bônus (revisão antes do castelo) ---------- */
  var BONUS_N = 5, PQ = 10, PC = 25, KEYMIN = Math.min(CFG.ACERTOS_CHAVE || 4, 5);
  var LOSET = {}; D.W.forEach(function (w) { w.ph.forEach(function (p) { LOSET[p.lo] = w.id; }); });
  function mult(w) { return S.bonus && S.bonus[w] && S.bonus[w].perfect ? 2 : 1; }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function bonusTags(w) {
    var upto = ORDER.slice(0, ORDER.indexOf(w) + 1), cnt = {}, F = S.fixed || {};
    upto.forEach(function (id) { var t = S.tags[id] || {}; Object.keys(t).forEach(function (k) { if (!F[k]) cnt[k] = (cnt[k] || 0) + t[k]; }); });
    return Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a]; });
  }
  function tagQuestion(tag, upto, avoid) {
    var pool = D.Q.filter(function (q) { return avoid.indexOf(q.i) < 0 && Object.keys(q.w).some(function (l) { return q.w[l][0] === tag; }); });
    var pl = pool.filter(function (q) { return upto.indexOf(LOSET[q.lo]) >= 0; });
    return pl.length ? pl[Math.floor(Math.random() * pl.length)].i : null;
  }
  function openBonus(w) {
    var upto = ORDER.slice(0, ORDER.indexOf(w) + 1), used = [], items = [], prev = ((S.bonus || {})[w] || {}).used || [];
    bonusTags(w).forEach(function (t) { if (items.length >= BONUS_N) return; var id = tagQuestion(t, upto, used.concat(prev)) || tagQuestion(t, upto, used); if (id) { used.push(id); items.push({ tag: t, qid: id }); } });
    var nT = items.length, mine = D.Q.filter(function (q) { return LOSET[q.lo] === w && used.indexOf(q.i) < 0; });
    var fresh = shuffle(mine.filter(function (q) { return prev.indexOf(q.i) < 0; })), old = shuffle(mine.filter(function (q) { return prev.indexOf(q.i) >= 0; }));
    var pool = old.concat(fresh);
    while (items.length < BONUS_N && pool.length) items.push({ tag: null, qid: pool.pop().i });
    var tries = (((S.bonus || {})[w] || {}).tries || 0) + 1;
    log({ ev: 'bonus_inicio', reino: w, pontos: nT, etapa: tries });
    set({ open: { kind: 'bn', w: w, items: items, i: 0, picked: null, ok: 0, nT: nT, tries: tries } }, true);
  }
  function bonusPick(l) {
    var o = S.open, it = o.items[o.i], q = QBY[it.qid], ok = l === q.k, F = Object.assign({}, S.fixed || {});
    if (ok && it.tag) F[it.tag] = true;
    log({ ev: 'resposta', tipo: 'bonus', reino: o.w, fase: q.lo, questao: q.i, resposta: l, gabarito: q.k, acerto: ok ? 1 : 0, equivoco: ok ? (it.tag || '') : q.w[l][0] });
    var T = ok ? S.tags : addTag(q.w[l][0]); if (!ok) F = Object.assign({}, S.fixed);
    set({ fixed: F, tags: T, pts: (S.pts || 0) + (ok ? PQ : 0), open: Object.assign({}, o, { picked: l, ok: o.ok + (ok ? 1 : 0), miss: ok ? (o.miss || []) : (o.miss || []).concat([q.w[l][0]]) }) }, true);
  }
  function bonusNext() {
    var o = S.open;
    if (o.i + 1 < o.items.length) { set({ open: Object.assign({}, o, { i: o.i + 1, picked: null }) }, true); return; }
    var B = Object.assign({}, S.bonus || {}), old = B[o.w] || {}, got = o.ok >= KEYMIN;
    var used = (old.used || []).concat(o.items.map(function (x) { return x.qid; }));
    B[o.w] = { done: got, perfect: got && o.ok === o.items.length, ok: o.ok, n: o.items.length, tries: o.tries, best: Math.max(old.best || 0, o.ok), used: used };
    log({ ev: 'bonus_fim', reino: o.w, pontos: o.ok, etapa: o.tries, aprovado: got ? 1 : 0 });
    set({ bonus: B, open: { kind: 'bnend', w: o.w, ok: o.ok, n: o.items.length, got: got, miss: o.miss || [] } }, true);
  }
  function doneCount() { var n = 0; D.W.forEach(function (x) { x.ph.forEach(function (p) { if (lp(p.lo).done) n++; }); }); return n; }
  function curIndex(w) { var n = w.ph.length; if (S.beaten[w.id]) return n + 2; var i = w.ph.findIndex(function (p) { return !lp(p.lo).done; }); if (i >= 0) return i; return (S.bonus && S.bonus[w.id] && S.bonus[w.id].done) ? n + 1 : n; }
  function isMob() { return window.innerWidth < 760; }

  /* ---------- ações do jogo ---------- */
  function openPhase(lo) { var p = lp(lo), n = nextQ(lo, p.seen, null); set({ P: setP(lo, Object.assign({}, p, { seen: n.seen })), open: { kind: 'q', lo: lo, qid: n.id, picked: null } }, true); }
  function pick(l) {
    var o = S.open; if (!o || o.picked) return;
    if (o.kind === 'bn') { bonusPick(l); return; }
    if (o.kind === 'q') {
      var q = QBY[o.qid], ok = l === q.k, p = lp(o.lo);
      var np = ok ? Object.assign({}, p, { st: p.st + 1 }) : Object.assign({}, p, { st: 0, err: p.err + 1, since: p.since + 1, miss: p.miss.concat([q.w[l][0]]) });
      if (ok && np.st >= 2) np.done = true;
      log({ ev: 'resposta', tipo: 'questao', reino: S.w, fase: o.lo, questao: q.i, resposta: l, gabarito: q.k, acerto: ok ? 1 : 0, equivoco: ok ? '' : q.w[l][0] });
      if (np.done && !p.done) log({ ev: 'fase_dominada', reino: S.w, fase: o.lo });
      set({ P: setP(o.lo, np), pts: (S.pts || 0) + (ok ? PQ : 0), tags: ok ? S.tags : addTag(q.w[l][0]), open: Object.assign({}, o, { picked: l }) }, true);
    } else if (o.kind === 'c') {
      var c = CAS[S.w], st = c.stages[o.stage], ok2 = l === st.key;
      log({ ev: 'resposta', tipo: 'castelo', reino: S.w, fase: st.lo, questao: c.id, etapa: o.stage + 1, resposta: l, gabarito: st.key, acerto: ok2 ? 1 : 0, equivoco: ok2 ? '' : st.w[l][0] });
      set({ tags: ok2 ? S.tags : addTag(st.w[l][0]), open: Object.assign({}, o, { picked: l, score: o.score + (ok2 ? 1 : 0) }) }, true);
    }
  }
  function next() {
    var o = S.open;
    if (o.kind === 'bn') { bonusNext(); return; }
    if (o.kind === 'q') {
      var p = lp(o.lo);
      if (p.done) { set({ open: null }); return; }
      if (o.picked !== QBY[o.qid].k && p.since >= 2) { log({ ev: 'estacao', reino: S.w, fase: o.lo }); set({ P: setP(o.lo, Object.assign({}, p, { stations: p.stations + 1 })), open: { kind: 's', lo: o.lo, last: o.qid } }, true); return; }
      var n = nextQ(o.lo, p.seen, o.qid);
      set({ P: setP(o.lo, Object.assign({}, p, { seen: n.seen })), open: { kind: 'q', lo: o.lo, qid: n.id, picked: null } }, true);
    } else if (o.kind === 'c') {
      if (o.stage < 3) { set({ open: Object.assign({}, o, { stage: o.stage + 1, picked: null }) }, true); return; }
      log({ ev: 'castelo_resultado', reino: S.w, pontos: o.score, aprovado: o.score >= CUT ? 1 : 0 });
      set({ open: { kind: 'r', score: o.score } }, true);
    }
  }
  function afterStation() { var o = S.open, p = lp(o.lo), n = nextQ(o.lo, p.seen, o.last); set({ P: setP(o.lo, Object.assign({}, p, { since: 0, miss: [], seen: n.seen })), open: { kind: 'q', lo: o.lo, qid: n.id, picked: null } }, true); }
  function resultAction() {
    var o = S.open;
    if (o.score >= CUT) {
      var i = ORDER.indexOf(S.w), nx = ORDER[i + 1], B = Object.assign({}, S.beaten); B[S.w] = true; S.pts = (S.pts || 0) + o.score * PC * mult(S.w);
      set({ beaten: B, unlocked: nx && S.unlocked.indexOf(nx) < 0 ? S.unlocked.concat([nx]) : S.unlocked, open: { kind: 'rep', pass: true } }, true);
    } else set({ open: { kind: 'rep', pass: false } }, true);
  }
  function reportAction() {
    var o = S.open, i = ORDER.indexOf(S.w), nx = ORDER[i + 1];
    if (o.pass && nx) { set({ view: 'geral', open: null }); setTimeout(function () { set({ w: nx }, true); focusIsland(nx); }, 650); }
    else if (o.pass || o.retry === false) set({ open: null });
    else set({ open: { kind: 'c', stage: 0, score: 0, picked: null } }, true);
  }

  /* ---------- relatório ---------- */
  function reading(t) { return D.RD[t] || { d: t, m: '', a: '', q: '' }; }
  function report(wid) {
    var t = S.tags[wid] || {};
    var items = Object.keys(t).filter(function (k) { return t[k] >= 2; }).sort(function (a, b) { return t[b] - t[a]; }).map(function (k) { return Object.assign({ n: t[k] }, reading(k)); });
    var st = WBY[wid].ph.filter(function (p) { return lp(p.lo).stations > 0; }).map(function (p) { return p.lo + ' ' + p.name; });
    return { items: items, st: st };
  }
  function readingHTML(r, extra) {
    return '<div class="read"><p class="rd-t">' + esc(r.d) + (extra || '') + '</p>' +
      '<p class="rd-m"><span class="ico" aria-hidden="true">📖</span><span><b>Leitura:</b> ' + esc(r.m) + (r.a ? ' <i>(' + esc(r.a) + ')</i>' : '') + (r.q ? ' — ' + esc(r.q) : '') + '</span></p>' +
      (r.p ? '<p class="rd-p"><b>Também:</b> ' + esc(r.p) + (r.pa ? ' <i>(' + esc(r.pa) + ')</i>' : '') + '</p>' : '') + '</div>';
  }



  /* ---------- como jogar ---------- */
  var INTRO = [
    { t: 'Uma jornada pelos conteúdos de dor', x: 'Cinco reinos percorrem os grandes temas: natureza da dor, avaliação, manejo e condições clínicas. Não é prova: seus erros mostram o que vale estudar.', v: 'map' },
    { t: 'Domine cada fase', x: 'Cada fase é um objetivo de aprendizagem. Acerte 2 questões seguidas para dominá-la e seguir pela trilha.', v: 'trail' },
    { t: 'Errar faz parte do caminho', x: 'Cada erro vem com uma explicação. Depois de 2 erros na mesma fase, você passa pela estação de estudo. Seus equívocos voltam antes de cada castelo, na busca pela chave.', v: 'study' },
    { t: 'Vença o castelo e siga viagem', x: 'Cada reino termina num caso clínico em 4 etapas. Acerte ' + CUT + ' para liberar o próximo reino. Para entrar, encontre antes a chave do castelo: acerte ' + KEYMIN + ' de 5 questões de revisão (pode tentar quantas vezes precisar). Acertando todas, a chave vira dourada e dobra os pontos.', v: 'castle' }
  ];
  function introVisual(v) {
    if (v === 'map') return '<img src="img/mapa.jpg" alt="Mapa com os cinco reinos-ilha ligados por pontes">';
    if (v === 'trail') return '<div class="iv-trail" aria-hidden="true"><span class="n dn">1.1</span><i></i><span class="n now">1.2</span><i></i><span class="n lk">1.3</span></div>';
    if (v === 'study') return '<div class="iv-study" aria-hidden="true"><img src="img/neurinho_heroi.svg" alt=""><svg viewBox="0 0 64 48" width="96"><path d="M32 8 C24 2 10 2 4 6 V44 C10 40 24 40 32 46 C40 40 54 40 60 44 V6 C54 2 40 2 32 8 Z" fill="#FFFDF7" stroke="#0B1424" stroke-width="3" stroke-linejoin="round"/><path d="M32 8 V46" stroke="#0B1424" stroke-width="3"/><path d="M10 14 h16 M10 21 h16 M10 28 h12 M38 14 h16 M38 21 h16 M38 28 h12" stroke="#C9973B" stroke-width="2.5" stroke-linecap="round"/></svg></div>';
    return '<img src="img/reino_1.jpg" alt="Castelo no alto do Arquipélago Sinapse" style="object-position:78% 22%">';
  }
  function introHTML(o) {
    var c = INTRO[o.step], last = o.step === INTRO.length - 1;
    var dots = INTRO.map(function (_, i) { return '<span class="idot' + (i === o.step ? ' on' : '') + '"></span>'; }).join('');
    var endLabel = o.fromMenu ? 'Entendi' : (hasProgress() ? 'Ir para o mapa' : 'Começar no Reino 1');
    return '<div class="intro"><div class="mhead"><p class="kick">Como jogar · ' + (o.step + 1) + ' de ' + INTRO.length + '</p>' +
      (last ? '<span class="skipbtn" aria-hidden="true"></span>' : '<button class="skipbtn" data-act="introend">Pular</button>') + '</div>' +
      '<div class="ivis">' + introVisual(c.v) + '</div>' +
      '<h2 id="mTitle" tabindex="-1">' + esc(c.t) + '</h2><p class="lead">' + esc(c.x) + '</p>' +
      '<div class="idots" role="img" aria-label="Cartão ' + (o.step + 1) + ' de ' + INTRO.length + '">' + dots + '</div>' +
      '<div class="inav">' + (o.step > 0 ? '<button class="btn ghost dark" data-act="introprev">Voltar</button>' : '<span></span>') +
      (last ? '<button class="btn dark" data-act="introend">' + endLabel + '</button>' : '<button class="btn dark" data-act="intronext">Próximo</button>') + '</div></div>';
  }
  function introStep(d) { var o = S.open; if (!o || o.kind !== 'intro') return; var n = o.step + d; if (n < 0 || n >= INTRO.length) return; set({ open: Object.assign({}, o, { step: n }) }, true); }
  function introEnd() { store(INTROKEY, 'visto'); log({ ev: 'como_jogar', etapa: (S.open && S.open.step || 0) + 1 }); set({ open: null }, true); }
  function maybeIntro() { return read(INTROKEY) ? null : { kind: 'intro', step: 0 }; }

  /* ---------- tela inicial ---------- */
  function hasProgress() { return doneCount() > 0 || S.unlocked.length > 1; }
  function renderTitle() {
    var mob = isMob();
    var sparks = ''; for (var i = 0; i < 14; i++) sparks += '<i class="spark" style="left:' + (5 + (i * 37) % 90) + '%;top:' + (8 + (i * 53) % 80) + '%;animation-delay:' + (i * 0.37 % 3).toFixed(2) + 's"></i>';
    return '<section class="title" aria-labelledby="ttl">' +
      '<div class="tbg" style="background-image:url(' + (mob ? 'img/mapa_celular.jpg' : 'img/mapa.jpg') + ')"></div><div class="tshade"></div>' + sparks +
      '<div class="tcenter">' +
        '<div class="emblem"><div class="burst"></div><div class="ring"></div><img class="hero" src="img/neurinho_heroi.svg" alt="Neurinho, o guia da jornada, acenando"></div>' +
        '<h1 id="ttl" class="logo"><span class="l1">Jornada</span><span class="l2">da Dor</span></h1>' +
        '<p class="ribbon"><span>Formação em dor para fisioterapia</span></p>' +
        '<button class="startbtn" data-act="start">' + (hasProgress() ? '▶ Continuar jornada' : '▶ Iniciar') + '</button>' +
        '<div class="tlinks"><button class="linkbtn" data-act="credits">Créditos</button><span aria-hidden="true">·</span><button class="linkbtn" data-act="license">Licença</button></div>' +
      '</div>' +
      '<div class="tfoot"><p class="tcred">Prof. Felipe Reis, PhD · Pesquisa em Dor</p><p class="tver">Versão piloto · www.pesquisaemdor.com.br · uso livre, sem fins comerciais</p></div></section>';
  }

  /* ---------- mapa geral ---------- */
  function pct(v, t) { return (v / t * 100).toFixed(3) + '%'; }
  function renderMap() {
    var mob = isMob(), L = mob ? LAY.mob : LAY.desk, W = L.W, H = L.H, h = [];
    var labelDy = mob ? 26 : 64, cliff = mob ? 80 : 60;
    D.W.forEach(function (x) {
      var v = L.isl[x.id], lk = S.unlocked.indexOf(x.id) < 0, bt = !!S.beaten[x.id];
      var nd = x.ph.filter(function (p) { return lp(p.lo).done; }).length;
      var aria = 'Reino ' + x.id + ', ' + x.name + (lk ? ', bloqueado' : bt ? ', concluído' : ', ' + nd + ' de ' + x.ph.length + ' fases');
      if (lk) h.push('<div class="fog" style="left:' + pct(v.cx - v.rx * 1.15, W) + ';top:' + pct(v.cy - v.ry * 1.3, H) + ';width:' + pct(v.rx * 2.3, W) + ';height:' + pct(v.ry * 2.4 + cliff, H) + '"><span class="lock" aria-hidden="true"></span></div>');
      h.push('<button class="hit" data-act="enter" data-a="' + x.id + '"' + (lk ? ' disabled' : '') + ' aria-label="' + esc(aria) + '" style="left:' + pct(v.cx - v.rx, W) + ';top:' + pct(v.cy - v.ry, H) + ';width:' + pct(v.rx * 2, W) + ';height:' + pct(v.ry * 2 + cliff, H) + '"></button>');
      v.dots.forEach(function (dp, i) {
        if (lk) return; var isC = i === x.ph.length, dn = isC ? bt : lp(x.ph[i].lo).done;
        h.push('<span class="dot' + (isC ? ' c' : '') + (dn ? ' dn' : '') + '" style="left:' + pct(dp[0], W) + ';top:' + pct(dp[1], H) + '"></span>');
      });
      var status = lk ? 'Bloqueado: vença o castelo anterior' : (bt ? 'Concluído · ' + x.boss + ' derrotado' : nd + ' de ' + x.ph.length + ' fases · castelo: ' + x.boss);
      h.push('<button class="lbl ' + (lk ? 'lk' : bt ? 'bt' : 'on') + '" data-act="enter" data-a="' + x.id + '"' + (lk ? ' disabled tabindex="-1"' : ' tabindex="-1"') + ' aria-hidden="true" style="left:' + pct(v.cx, W) + ';top:' + pct(v.cy + v.ry + labelDy, H) + '">' +
        '<span class="lrow"><span class="badge" style="background:' + (lk ? '#4A5568' : x.dk) + '">Reino ' + x.id + '</span><span class="lname">' + esc(x.name) + '</span></span>' +
        '<span class="lsub">' + esc(x.sub) + '</span><span class="lst">' + esc(status) + '</span>' + '</button>');
    });
    var F = L.fin, all = ORDER.every(function (k) { return S.beaten[k]; });
    h.push('<div class="lbl fin' + (all ? ' lit' : '') + '" style="left:' + pct(F[0], W) + ';top:' + pct(F[1] + F[3] + (mob ? 30 : 48), H) + '"><span class="lname">Torre do Guardião</span><span class="lsub">' + (all ? 'Acesa! Você é Guardião da Dor.' : 'Acende quando os 5 reinos forem concluídos') + '</span></div>');
    if (all) h.push('<div class="glowfin" style="left:' + pct(F[0], W) + ';top:' + pct(F[1] - 40, H) + '"></div>');
    var w = WBY[S.w], v = L.isl[S.w], nd2 = S.beaten[S.w] ? w.ph.length : w.ph.filter(function (p) { return lp(p.lo).done; }).length, at = v.dots[Math.min(nd2, w.ph.length)];
    h.push('<img class="avatar" src="img/neurinho.svg" alt="Neurinho, seu guia, no Reino ' + S.w + '" style="left:' + pct(at[0], W) + ';top:' + pct(at[1], H) + '">');
    var legend = '<div class="legend"><p class="lg-t">Seu percurso</p><p>Siga a estrada de reino em reino. Cada reino termina num castelo; vencê-lo dissipa a névoa do próximo. Toque num reino liberado para entrar.</p>' +
      '<p class="lg-k"><span><i class="k dn"></i>dominada</span><span><i class="k"></i>a fazer</span><span><i class="k nv"></i>sob névoa</span></p></div>';
    return '<section class="mapwrap ' + (mob ? 'mob' : 'desk') + '"><h1 class="sr">Mapa geral da Jornada da Dor</h1>' + (mob ? legend : '') +
      '<div class="map" style="aspect-ratio:' + W + '/' + H + '"><img class="mapimg" src="' + (mob ? 'img/mapa_celular.jpg' : 'img/mapa.jpg') + '" alt="" width="' + W + '" height="' + H + '">' + h.join('') + (mob ? '' : legend) + '</div></section>';
  }

  function fitLabels() {
    var map = document.querySelector('.map'); if (!map) return; var mr = map.getBoundingClientRect(), pad = 8;
    Array.prototype.forEach.call(map.querySelectorAll('.lbl, .legend'), function (el) {
      if (getComputedStyle(el).position !== 'absolute') return;
      el.style.marginTop = '0px'; el.style.marginLeft = '0px';
      var r = el.getBoundingClientRect(), dy = 0, dx = 0;
      if (r.bottom > mr.bottom - pad) dy = mr.bottom - pad - r.bottom;
      if (r.top + dy < mr.top + pad) dy = mr.top + pad - r.top;
      if (r.right > mr.right - pad) dx = mr.right - pad - r.right;
      if (r.left + dx < mr.left + pad) dx = mr.left + pad - r.left;
      el.style.marginTop = dy + 'px'; el.style.marginLeft = dx + 'px';
    });
    var lg = map.querySelector('.legend');
    if (lg && getComputedStyle(lg).position === 'absolute') {
      lg.style.visibility = '';
      var g = lg.getBoundingClientRect(), hit = Array.prototype.some.call(map.querySelectorAll('.lbl'), function (el) { var r = el.getBoundingClientRect(); return !(r.right < g.left || r.left > g.right || r.bottom < g.top || r.top > g.bottom); });
      if (hit) lg.style.visibility = 'hidden';
    }
  }
  function focusIsland(id) {
    if (!isMob()) return; var b = document.querySelector('.hit[data-a="' + id + '"]');
    if (b) b.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  /* ---------- reino ---------- */
  function renderWorld() {
    var w = WBY[S.w], n = w.ph.length, cur = curIndex(w), c = CAS[w.id], rows = [];
    var B = (S.bonus || {})[w.id], m2 = mult(w.id);
    var STAR = '<svg aria-hidden="true" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="7.5" cy="12" r="4"/><circle cx="7.5" cy="12" r="1.4" fill="currentColor"/><path d="M11.5 12H21M17.5 12v3.5M20.5 12v2.5"/></svg>';
    var CAST = '<svg aria-hidden="true" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 21V9h3V6h2v3h2V4h2v5h2V6h2v3h3v12z"/><path d="M10 21v-4a2 2 0 0 1 4 0v4"/></svg>';
    for (var i = 0; i <= n + 1; i++) {
      var isB = i === n, isC = i === n + 1, done = i < cur, now = i === cur, locked = i > cur;
      var p = (isB || isC) ? null : lp(w.ph[i].lo);
      var name = isC ? 'Castelo · ' + w.boss : isB ? 'Em busca da chave do Castelo' : w.ph[i].name;
      var dis = locked || done;
      var stt = done ? (isC ? 'derrotado' : isB ? (B && B.perfect ? 'chave dourada conquistada · castelo vale pontos em dobro' : 'chave conquistada' + (B ? ' · ' + B.ok + ' de ' + B.n : '')) : 'dominada') : locked ? (isC && cur === n ? 'trancado: falta a chave' : 'bloqueada') : 'disponível';
      var sub = now && p && p.st > 0 ? 'acertos seguidos: ' + p.st + '/2'
        : now && isB ? (B && B.tries ? 'A chave ainda não saiu (melhor: ' + B.best + ' de 5). Acerte ' + KEYMIN + ' de 5 para pegá-la. Tente de novo.' : '5 questões sobre seus equívocos. Acerte ' + KEYMIN + ' de 5 para pegar a chave; acerte todas e ganhe a chave dourada (pontos em dobro).')
        : now && isC ? 'Chave na mão · caso clínico em 4 etapas · mito: ' + c.myth + (m2 > 1 ? ' · pontos em dobro' : '') : stt;
      var act = isC ? 'castle' : isB ? 'bonus' : 'phase';
      rows.push('<li class="nrow ' + (i % 2 ? 'r' : 'l') + (now ? ' now' : '') + (done ? ' done' : '') + (locked ? ' lk' : '') + (isB ? ' bonus' : '') + '">' +
        '<button class="node' + (isC ? ' castle' : '') + (isB ? ' bn' : '') + '" data-act="' + act + '" data-a="' + (isC || isB ? '' : w.ph[i].lo) + '"' + (dis ? ' disabled' : '') + ' aria-label="' + esc((isC ? 'Castelo ' + w.boss : isB ? 'Em busca da chave do Castelo' : 'Fase ' + w.ph[i].lo + ' ' + name) + ', ' + stt) + '" style="--wc:' + w.dk + '">' +
        (isC ? CAST : isB ? STAR : esc(w.ph[i].lo)) + (isC && m2 > 1 ? '<span class="x2">×2</span>' : '') + '</button>' +
        '<span class="ntext"><span class="nname">' + esc(name) + '</span><span class="nst">' + esc(sub) + '</span></span>' +
        (now ? '<img class="navatar" src="img/neurinho.svg" alt="" aria-hidden="true">' : '') + '</li>');
    }
    var nd = w.ph.filter(function (p) { return lp(p.lo).done; }).length;
    return '<section class="world" style="--wc:' + w.dk + '"><div class="wside"><div class="wbanner"><img src="img/reino_' + w.id + '.jpg" alt="Ilha do Reino ' + w.id + ', ' + esc(w.name) + '"></div>' +
      '<div class="wcard"><span class="badge" style="background:' + w.dk + '">Reino ' + w.id + '</span><h1 class="wname">' + esc(w.name) + '</h1><p class="wsub">' + esc(w.sub) + '</p>' +
      '<p class="wprog"><b>' + nd + ' de ' + n + '</b> fases dominadas' + (S.beaten[w.id] ? ' · castelo vencido' : '') + '</p>' +
      '<p class="whelp">Toque na fase onde o Neurinho está. Para dominar uma fase, acerte 2 questões seguidas. Depois de 2 erros, você passa pela estação de estudo.</p>' +
      '<button class="btn ghost dark" data-act="geral">← Voltar ao mapa geral</button></div></div>' +
      '<ol class="trail" aria-label="Fases do reino">' + rows.join('') + '</ol></section>';
  }

  /* ---------- janelas ---------- */
  function opts(list, key, picked) {
    return '<div class="opts" role="group" aria-label="Alternativas">' + list.map(function (t, j) {
      var id = 'ABCDE'[j], sel = picked === id, isK = picked && id === key;
      return '<button class="opt' + (isK ? ' ok' : sel ? ' no' : '') + '" data-act="pick" data-a="' + id + '"' + (picked ? ' aria-disabled="true"' : '') + '><b>' + id + '</b><span>' + esc(t) + '</span></button>';
    }).join('') + '</div>';
  }
  function feedback(key, picked, wmap, exp, status, nextLabel, ref) {
    if (!picked) return '';
    var ok = picked === key, h = '<div class="fb ' + (ok ? 'fok' : 'fno') + '" id="fb" tabindex="-1" role="status"><p class="fbt">' + (ok ? 'Acertou!' : 'Ainda não.') + '</p>';
    if (!ok) h += '<p><b>Por que a ' + picked + ' está errada:</b> ' + esc(wmap[picked][1]) + '</p><p class="small"><b>Equívoco:</b> ' + esc(reading(wmap[picked][0]).d) + '</p>';
    h += '<p><b>' + (ok ? 'Por quê:' : 'A resposta certa é a ' + key + ':') + '</b> ' + esc(exp) + '</p>';
    if (ref) h += '<p class="small ref"><b>Referência:</b> ' + esc(ref) + '</p>';
    return h + '<p class="small strong">' + esc(status) + '</p><button class="btn dark" data-act="next">' + esc(nextLabel) + '</button></div>';
  }
  function modalHTML() {
    var o = S.open, w = WBY[S.w];
    if (o.kind === 'q') {
      var q = QBY[o.qid], p = lp(o.lo), ph = w.ph.find(function (x) { return x.lo === o.lo; }), ok = o.picked === q.k;
      var status = ok ? (p.done ? 'Fase dominada: 2 acertos seguidos.' : 'Acertos seguidos: ' + p.st + ' de 2.') : (p.since >= 2 ? 'Segundo erro nesta fase: a próxima parada é a estação de estudo.' : 'Acertos seguidos voltaram a zero.');
      var nl = ok ? (p.done ? 'Seguir no mapa' : 'Próxima questão') : (p.since >= 2 ? 'Ir à estação de estudo' : 'Tentar outra questão');
      return head('Fase ' + o.lo + ' · questão ' + q.i, ph.name) + (q.c ? '<p class="case">' + esc(q.c) + '</p>' : '') + '<p class="stem" data-q="' + esc(q.i) + '">' + esc(q.s) + '</p>' + opts(q.o, q.k, o.picked) + feedback(q.k, o.picked, q.w, q.x, status, nl, q.r);
    }
    if (o.kind === 's') {
      var ps = lp(o.lo), uniq = ps.miss.filter(function (t, i) { return ps.miss.indexOf(t) === i; });
      return head('Estação de estudo · fase ' + o.lo, 'Biblioteca do Neurinho') + '<div class="guide"><img src="img/neurinho.svg" alt="" width="56" height="56"><p>Você errou 2 vezes nesta fase. Antes da próxima questão, veja os equívocos que apareceram nas suas respostas e o que ler sobre cada um.</p></div>' +
        uniq.map(function (t) { return readingHTML(reading(t)); }).join('') + '<button class="btn dark" data-act="station">Li — quero uma questão nova</button>';
    }
    if (o.kind === 'c') {
      var c = CAS[S.w], st = c.stages[o.stage];
      var list = ['A', 'B', 'C', 'D', 'E'].map(function (l) { return st.opts[l]; });
      return head('Caso progressivo · etapa ' + (o.stage + 1) + ' de 4 · mito: ' + c.myth + (mult(S.w) > 1 ? ' · pontos ×2' : ''), 'Castelo · ' + c.boss + ' · ' + st.title) +
        '<p class="case">' + esc(c.patient) + '\n\n' + esc(st.text) + '</p><p class="stem">' + esc(st.stem) + '</p>' + opts(list, st.key, o.picked) +
        feedback(st.key, o.picked, st.w, st.exp, 'Etapas certas: ' + o.score + ' de ' + (o.stage + 1) + '.' + (mult(S.w) > 1 ? ' Pontos em dobro ativos.' : ''), o.stage < 3 ? 'Próxima etapa' : 'Ver resultado');
    }
    if (o.kind === 'r') {
      var c2 = CAS[S.w], pass = o.score >= CUT;
      return head('Resultado do castelo', pass ? c2.boss + ' derrotado!' : c2.boss + ' resistiu desta vez') +
        '<p class="lead">Você acertou ' + o.score + ' de 4 etapas. ' + (pass ? 'O mito "' + esc(c2.myth) + '" caiu. Você ganha ' + (o.score * PC * mult(S.w)) + ' pontos' + (mult(S.w) > 1 ? ' (em dobro, pela chave dourada)' : '') + '.' : 'Para vencer o castelo são necessárias ' + CUT + ' de 4.') + '</p>' +
        '<button class="btn dark" data-act="result">' + (pass ? 'Ver meu relatório do reino' : 'Ver meu relatório e tentar de novo') + '</button>';
    }
    if (o.kind === 'rep') {
      var r = report(S.w), nx = ORDER[ORDER.indexOf(S.w) + 1];
      var btn = o.pass ? (nx ? 'Ver o mapa e seguir para o Reino ' + nx : 'Ver o mapa') : (o.retry === false ? 'Voltar' : 'Tentar o castelo de novo');
      return head('Relatório do Reino ' + S.w + ' · ' + w.name, o.pass ? 'Reino ' + S.w + ' concluído' : 'Suas lacunas neste reino') +
        '<p class="lead">' + (r.items.length ? 'Equívocos em que você caiu 2 vezes ou mais, com a leitura de cada um:' : 'Nenhum equívoco se repetiu neste reino até agora.') + '</p>' +
        r.items.map(function (it) { return readingHTML(it, ' · ' + it.n + ' vezes'); }).join('') +
        (r.st.length ? '<p class="small"><b>Fases que precisaram de estação de estudo:</b> ' + esc(r.st.join('; ')) + '</p>' : '') +
        '<div class="row"><button class="btn dark" data-act="repaction">' + esc(btn) + '</button>' + (o.retry === false ? '<button class="btn ghost dark" data-act="allreport">Ver todos os reinos</button>' : '') + '</div>';
    }
    if (o.kind === 'all') {
      var any = false, h = head('Relatório geral', 'Minhas lacunas em todos os reinos');
      ORDER.forEach(function (id) { var r2 = report(id); if (!r2.items.length) return; any = true; h += '<h3 class="rh">Reino ' + id + ' · ' + esc(WBY[id].name) + '</h3>' + r2.items.map(function (it) { return readingHTML(it, ' · ' + it.n + ' vezes'); }).join(''); });
      return h + (any ? '' : '<p class="lead">Nenhum equívoco se repetiu até agora. As leituras aparecem aqui quando você erra o mesmo tipo de raciocínio 2 vezes ou mais.</p>') + '<button class="btn dark" data-act="close">Fechar</button>';
    }
    if (o.kind === 'menu') {
      return head('Opções', 'Jornada da Dor') + '<div class="menu">' +
        '<button class="btn ghost dark" data-act="home">Tela inicial</button>' +
        '<button class="btn ghost dark" data-act="intro">Como jogar</button>' +
        '<button class="btn ghost dark" data-act="about">Sobre o jogo</button>' +
        '<button class="btn ghost dark" data-act="credits">Créditos</button>' +
        '<button class="btn ghost dark" data-act="license">Licença</button>' +
        '<button class="btn ghost dark" data-act="export">Baixar minhas respostas (CSV)</button>' +
        (CFG.LOG_URL ? '<button class="btn ghost dark" data-act="consent">Participação no estudo: ' + (read(CONSKEY) === 'sim' ? 'aceita' : 'não aceita') + '</button>' : '') +
        '<button class="btn ghost dark danger" data-act="askreset">Recomeçar do zero</button>' +
        '<button class="btn dark" data-act="close">Fechar</button></div>';
    }
    if (o.kind === 'askreset') {
      return head('Recomeçar', 'Apagar todo o progresso?') + '<p class="lead">Isso apaga as fases dominadas, os castelos vencidos e o relatório de lacunas deste navegador. Não dá para desfazer.</p>' +
        '<div class="row"><button class="btn dark danger-fill" data-act="reset">Apagar e recomeçar</button><button class="btn ghost dark" data-act="close">Cancelar</button></div>';
    }
    if (o.kind === 'intro') return introHTML(o);
    if (o.kind === 'bn') {
      var it = o.items[o.i], rq = QBY[it.qid], rok = o.picked === rq.k;
      var rst = !o.picked ? '' : (rok ? (it.tag ? 'Equívoco superado: ' + reading(it.tag).d + '. ' : '') + '+' + PQ + ' pontos. ' : 'Este equívoco volta na próxima busca pela chave. ') + 'Acertos: ' + o.ok + ' de ' + (o.i + 1) + '.';
      return head('Em busca da chave do Castelo · Reino ' + o.w + ' · ' + (o.i + 1) + ' de ' + o.items.length, o.i === 0 && !o.picked ? 'A chave do castelo está por aqui' : 'Questão de revisão') +
        (o.i === 0 && !o.picked ? '<p class="bnote">' + (o.tries > 1 ? '<b>Tentativa ' + o.tries + '.</b> ' : '') + (o.nT ? 'Responda às ' + o.items.length + ' questões sobre os equívocos em que você caiu até aqui.' : 'Você não acumulou equívocos: estas ' + o.items.length + ' questões são do próprio reino.') + ' Acerte pelo menos ' + KEYMIN + ' para pegar a chave do castelo; se não conseguir, pode tentar de novo. Acerte todas e ela vira a chave dourada: os pontos do castelo dobram. A aprovação no castelo não muda.</p>' : '') +
        (rq.c ? '<p class="case">' + esc(rq.c) + '</p>' : '') + '<p class="stem" data-q="' + esc(rq.i) + '">' + esc(rq.s) + '</p>' + opts(rq.o, rq.k, o.picked) +
        feedback(rq.k, o.picked, rq.w, rq.x, rst, o.i + 1 < o.items.length ? 'Próxima questão' : 'Pegar a chave', rq.r);
    }
    if (o.kind === 'bnend') {
      if (!o.got) return head('Em busca da chave do Castelo · Reino ' + o.w, 'A chave escapou desta vez') +
        '<div class="keywin miss">' + '<svg aria-hidden="true" width="110" height="110" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="3 3"><circle cx="7.5" cy="12" r="4"/><path d="M11.5 12H21M17.5 12v3.5M20.5 12v2.5"/></svg>' + '</div>' +
        '<p class="lead">Você acertou ' + o.ok + ' de ' + o.n + '. Para pegar a chave são necessários ' + KEYMIN + ' acertos. Antes de tentar de novo, veja os equívocos desta tentativa e o que ler sobre eles. Na próxima, sempre que possível, virão questões diferentes.</p>' +
        (o.miss || []).filter(function (t, i, a) { return a.indexOf(t) === i; }).map(function (t) { return readingHTML(reading(t)); }).join('') +
        '<div class="row"><button class="btn dark" data-act="bonus">Tentar de novo</button><button class="btn ghost dark" data-act="close">Agora não</button></div>';
      var perf = o.ok === o.n;
      return head('Em busca da chave do Castelo · Reino ' + o.w, perf ? 'Chave dourada conquistada!' : 'Chave do castelo conquistada!') +
        '<div class="keywin' + (perf ? ' gold' : '') + '">' + '<svg aria-hidden="true" width="110" height="110" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="7.5" cy="12" r="4"/><circle cx="7.5" cy="12" r="1.4" fill="currentColor"/><path d="M11.5 12H21M17.5 12v3.5M20.5 12v2.5"/></svg>' + '</div>' +
        '<p class="lead">Você acertou ' + o.ok + ' de ' + o.n + '. O castelo de ' + esc(CAS[o.w].boss) + ' está destrancado. ' + (perf ? 'Com a chave dourada, cada etapa certa no castelo vale ' + (PC * 2) + ' pontos em vez de ' + PC + '.' : 'O castelo vale os pontos normais (' + PC + ' por etapa). Os equívocos que você errou voltam na próxima busca pela chave.') + '</p>' +
        '<div class="row"><button class="btn dark" data-act="castle">Usar a chave e entrar no castelo</button><button class="btn ghost dark" data-act="close">Agora não</button></div>';
    }
    if (o.kind === 'license') {
      return head('Licença', 'Uso livre, sem fins comerciais') +
        '<p class="lead">A Jornada da Dor pode ser usada, copiada e adaptada gratuitamente para ensino, pesquisa e uso pessoal. Não pode ser usada para fins comerciais.</p>' +
        '<div class="lic"><p class="lic-t">Conteúdo</p><p>Questões, explicações, casos clínicos, leituras, textos e imagens.</p><p class="lic-n"><a href="https://creativecommons.org/licenses/by-nc-sa/4.0/deed.pt-br" target="_blank" rel="noopener">Creative Commons CC BY-NC-SA 4.0</a></p>' +
        '<ul><li><b>Atribuição:</b> dê o crédito ao Prof. Felipe Reis, PhD · Pesquisa em Dor.</li><li><b>Não comercial:</b> sem venda de cursos, apostilas ou aplicativos com este conteúdo.</li><li><b>Compartilha igual:</b> adaptações saem com a mesma licença.</li></ul></div>' +
        '<div class="lic"><p class="lic-t">Código</p><p>Programação do jogo (páginas, regras e ferramentas).</p><p class="lic-n"><a href="https://polyformproject.org/licenses/noncommercial/1.0.0" target="_blank" rel="noopener">PolyForm Noncommercial 1.0.0</a></p>' +
        '<ul><li>Uso livre para fins não comerciais, inclusive por instituições de ensino, pesquisa e saúde pública.</li><li>Quem redistribuir deve manter o aviso de direitos autorais e o link da licença.</li></ul></div>' +
        '<div class="legal"><p>© 2026 Prof. Felipe Reis, PhD · Pesquisa em Dor (<a href="https://www.pesquisaemdor.com.br" target="_blank" rel="noopener">www.pesquisaemdor.com.br</a>).</p><p>Elaborado com base no currículo de dor da IASP para fisioterapia; não afiliado nem endossado pela IASP.</p><p>Material educacional para formação profissional. Não substitui o julgamento clínico nem orientação individual a pacientes.</p><p class="small">Este resumo não substitui os textos legais, disponíveis nos links acima e no código-fonte: <a href="https://github.com/FelipeReisIFRJ/jornada-da-dor" target="_blank" rel="noopener">github.com/FelipeReisIFRJ/jornada-da-dor</a>.</p></div>' +
        '<div class="row"><button class="btn dark" data-act="close">Fechar</button><button class="btn ghost dark" data-act="credits">Créditos</button></div>';
    }
    if (o.kind === 'credits') {
      return head('Créditos', 'Jornada da Dor') +
        '<div class="credits"><p class="cr-r">Criação, conteúdo e coordenação</p><p class="cr-n">Prof. Felipe Reis, PhD</p><p class="cr-g">Pesquisa em Dor</p><p class="cr-s"><a href="https://www.pesquisaemdor.com.br" target="_blank" rel="noopener">www.pesquisaemdor.com.br</a></p></div>' +
        '<div class="legal"><p><b>Licenças.</b> Conteúdo (questões, casos, textos e imagens): <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/deed.pt-br" target="_blank" rel="noopener">CC BY-NC-SA 4.0</a>. Código: <a href="https://polyformproject.org/licenses/noncommercial/1.0.0" target="_blank" rel="noopener">PolyForm Noncommercial 1.0.0</a>. Uso livre, sem fins comerciais.</p>' +
        '<p>Elaborado com base no currículo de dor da IASP para fisioterapia; não afiliado nem endossado pela IASP.</p>' +
        '<p>Material educacional para formação profissional. Não substitui o julgamento clínico nem orientação individual a pacientes.</p></div>' + '<p class="small">© 2026 Prof. Felipe Reis, PhD · Pesquisa em Dor.</p>' +
        '<p class="small">Versão ' + esc(D.version) + ' · ' + D.Q.length + ' questões · ' + D.CAS.length + ' casos clínicos progressivos. Conteúdo em revisão clínica.</p>' +
        '<div class="row"><button class="btn dark" data-act="close">Fechar</button><button class="btn ghost dark" data-act="license">Licença</button></div>';
    }
    if (o.kind === 'about') {
      return head('Sobre', 'Jornada da Dor') + '<p class="lead">Jogo sério para formação de estudantes e fisioterapeutas nos conteúdos do currículo de dor para fisioterapia (domínios: natureza da dor, avaliação, manejo e condições clínicas).</p>' +
        '<p>Cada fase corresponde a um objetivo de aprendizagem. Você domina a fase com 2 acertos seguidos. Os erros não tiram pontos: eles identificam equívocos e indicam leituras. Ao fim de cada reino, um caso clínico em 4 etapas (o castelo) libera o próximo.</p>' +
        '<p class="small">Versão ' + esc(D.version) + ' · ' + D.Q.length + ' questões · conteúdo em revisão clínica. O progresso fica salvo apenas neste navegador.</p>' + '<div class="legal"><p><b>Licenças.</b> Conteúdo (questões, casos, textos e imagens): <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/deed.pt-br" target="_blank" rel="noopener">CC BY-NC-SA 4.0</a>. Código: <a href="https://polyformproject.org/licenses/noncommercial/1.0.0" target="_blank" rel="noopener">PolyForm Noncommercial 1.0.0</a>. Uso livre, sem fins comerciais.</p>' +
        '<p>Elaborado com base no currículo de dor da IASP para fisioterapia; não afiliado nem endossado pela IASP.</p>' +
        '<p>Material educacional para formação profissional. Não substitui o julgamento clínico nem orientação individual a pacientes.</p></div>' + '<div class="row"><button class="btn dark" data-act="close">Fechar</button><button class="btn ghost dark" data-act="credits">Créditos</button></div>';
    }
    if (o.kind === 'consent') {
      var C = CFG.CONSENTIMENTO || {};
      return head('Antes de começar', C.titulo || 'Participação') + '<p class="lead">' + esc(C.texto || '') + '</p>' +
        '<div class="row"><button class="btn dark" data-act="cyes">' + esc(C.aceitar || 'Aceito') + '</button><button class="btn ghost dark" data-act="cno">' + esc(C.recusar || 'Não aceito') + '</button></div>';
    }
    return '';
  }
  function head(kicker, title) { return '<div class="mhead"><p class="kick">' + esc(kicker) + '</p><button class="x" data-act="close" aria-label="Fechar e voltar">✕</button></div><h2 id="mTitle" tabindex="-1">' + esc(title) + '</h2>'; }

  /* ---------- exportação ---------- */
  function exportCSV() {
    var L = []; try { L = JSON.parse(read(LOGKEY) || '[]'); } catch (e) {}
    var cols = ['pid', 'ts', 'versao', 'ev', 'tipo', 'reino', 'fase', 'questao', 'etapa', 'resposta', 'gabarito', 'acerto', 'equivoco', 'pontos', 'aprovado'];
    var csv = cols.join(';') + '\n' + L.map(function (r) { return cols.map(function (c) { var v = r[c] == null ? '' : String(r[c]); return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(';'); }).join('\n');
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
    a.download = 'jornada-dor-respostas-' + pid() + '.csv'; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  /* ---------- desenho ---------- */
  var app = document.getElementById('app'), modal = document.getElementById('modal'), mbody = document.getElementById('mbody'), lastFocus = null, lastView = null, lastKind = null;
  function render(keepScroll) {
    document.getElementById('doneCount').textContent = doneCount();
    document.getElementById('ptsCount').textContent = (S.pts || 0).toLocaleString('pt-BR');
    document.getElementById('totalCount').textContent = TOTAL;
    var view = S.view === 'mundo' ? 'mundo' : 'geral';
    var y = window.scrollY;
    document.body.classList.toggle('on-title', TITLE);
    if (TITLE) { app.innerHTML = renderTitle(); lastView = 'title'; }
    else app.innerHTML = view === 'mundo' ? renderWorld() : renderMap();
    document.body.classList.toggle('on-map', view === 'geral' && !TITLE);
    if (TITLE) { /* nada */ } else
    if (keepScroll || view === lastView) window.scrollTo(0, y); else { window.scrollTo(0, 0); if (view === 'geral') setTimeout(function () { focusIsland(S.w); }, 60); }
    lastView = TITLE ? 'title' : view;
    if (!TITLE && view === 'geral') { requestAnimationFrame(fitLabels); }
    if (S.open) {
      var wasOpen = !modal.hidden, sameKind = lastKind === S.open.kind && S.open.picked;
      mbody.innerHTML = modalHTML(); modal.hidden = false; document.body.classList.add('noscroll');
      if (!wasOpen) lastFocus = document.activeElement;
      var f = sameKind ? document.getElementById('fb') : document.getElementById('mTitle');
      if (S.open.picked && document.getElementById('fb')) f = document.getElementById('fb');
      if (!sameKind) modal.querySelector('.sheet').scrollTop = 0;
      if (f) f.focus({ preventScroll: !S.open.picked });
      if (S.open.picked && f) f.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      lastKind = S.open.kind;
    } else {
      if (!modal.hidden) { modal.hidden = true; document.body.classList.remove('noscroll'); if (lastFocus && document.contains(lastFocus)) lastFocus.focus(); }
      lastKind = null;
    }
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
    var a = b.getAttribute('data-act'), arg = b.getAttribute('data-a');
    switch (a) {
      case 'geral': TITLE = false; set({ view: 'geral', open: null }); break;
      case 'start': TITLE = false; S.open = (CFG.LOG_URL && !read(CONSKEY)) ? { kind: 'consent' } : maybeIntro(); set({ view: S.view === 'mundo' ? 'mundo' : 'geral' }); log({ ev: 'iniciar' }); break;
      case 'credits': set({ open: { kind: 'credits' } }, true); break;
      case 'license': set({ open: { kind: 'license' } }, true); break;
      case 'home': TITLE = true; set({ open: null }); break;
      case 'enter': set({ view: 'mundo', w: arg, open: null }); break;
      case 'phase': openPhase(arg); break;
      case 'castle': set({ open: { kind: 'c', stage: 0, score: 0, picked: null } }, true); break;
      case 'pick': pick(arg); break;
      case 'next': next(); break;
      case 'station': afterStation(); break;
      case 'result': resultAction(); break;
      case 'repaction': reportAction(); break;
      case 'report': set({ open: { kind: 'rep', pass: false, retry: false } }, true); break;
      case 'allreport': set({ open: { kind: 'all' } }, true); break;
      case 'menu': set({ open: { kind: 'menu' } }, true); break;
      case 'about': set({ open: { kind: 'about' } }, true); break;
      case 'export': exportCSV(); break;
      case 'askreset': set({ open: { kind: 'askreset' } }, true); break;
      case 'reset': log({ ev: 'recomecar' }); S = fresh(); save(); render(); break;
      case 'consent': set({ open: { kind: 'consent' } }, true); break;
      case 'cyes': store(CONSKEY, 'sim'); log({ ev: 'consentimento', resposta: 'sim' }); set({ open: maybeIntro() }, true); break;
      case 'cno': store(CONSKEY, 'nao'); set({ open: maybeIntro() }, true); break;
      case 'intro': set({ open: { kind: 'intro', step: 0, fromMenu: true } }, true); break;
      case 'intronext': introStep(1); break;
      case 'introprev': introStep(-1); break;
      case 'introend': introEnd(); break;
      case 'close': set({ open: null }, true); break;
      case 'bonus': openBonus(S.w); break;
    }
  });
  document.addEventListener('keydown', function (e) {
    if (S.open && S.open.kind === 'intro') { if (e.key === 'ArrowRight') { introStep(1); return; } if (e.key === 'ArrowLeft') { introStep(-1); return; } if (e.key === 'Escape') { introEnd(); return; } }
    if (e.key === 'Escape' && S.open && S.open.kind !== 'consent') set({ open: null }, true);
    if (e.key === 'Tab' && !modal.hidden) {
      var f = modal.querySelectorAll('button:not([disabled]), [href], [tabindex="-1"]#fb');
      if (!f.length) return; var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
  modal.addEventListener('click', function (e) { if (e.target === modal && S.open && S.open.kind !== 'consent' && S.open.kind !== 'intro') set({ open: null }, true); });
  var tx = null, ty = null;
  modal.addEventListener('touchstart', function (e) { if (S.open && S.open.kind === 'intro') { tx = e.touches[0].clientX; ty = e.touches[0].clientY; } }, { passive: true });
  modal.addEventListener('touchend', function (e) { if (tx === null) return; var dx = e.changedTouches[0].clientX - tx, dy = e.changedTouches[0].clientY - ty; tx = null; if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) introStep(dx < 0 ? 1 : -1); }, { passive: true });
  var lastMob = isMob();
  window.addEventListener('resize', function () { if (isMob() !== lastMob) { lastMob = isMob(); render(true); } else fitLabels(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitLabels);
  window.addEventListener('load', fitLabels);

  log({ ev: 'sessao' });
  render();
})();
