"""Gera data.js a partir da planilha Banco_dor_jogo.xlsx.

Uso (na pasta do site):
    pip install openpyxl
    python ferramentas/gerar_dados.py Banco_dor_jogo.xlsx

Lê as abas Questoes, Equivocos e Castelos. Os nomes dos reinos e das fases
continuam vindo do data.js atual (não estão na planilha).
"""
import json, re, sys, datetime
from pathlib import Path
import openpyxl

ROOT = Path(__file__).resolve().parent.parent
xlsx = sys.argv[1] if len(sys.argv) > 1 else 'Banco_dor_jogo.xlsx'
wb = openpyxl.load_workbook(xlsx, data_only=True, read_only=True)

old = (ROOT / 'data.js').read_text(encoding='utf-8')
m = re.search(r'window\.GAME_DATA=(\{.*?\});\nwindow\.MAP_LAYOUT=(\{.*?\});', old, re.S)
G, LAYOUT = json.loads(m.group(1)), m.group(2)
LOS = {p['lo'] for w in G['W'] for p in w['ph']}
s = lambda v: '' if v is None else str(v).strip()
L = 'ABCDE'
problemas = []

def rows(name):
    it = wb[name].iter_rows(values_only=True); head = [s(h) for h in next(it)]
    for r in it:
        if any(v is not None for v in r): yield dict(zip(head, r))

Q = []
for r in rows('Questoes'):
    qid, lo, key = s(r['ID']), s(r['Obj.']), s(r['Gabarito']).upper()
    if lo not in LOS: continue
    wmap = {}
    for l in L:
        if l == key: continue
        tag, ret = s(r['Equívoco ' + l]), s(r['Retorno ' + l])
        if not tag or not ret: problemas.append(f'Questão {qid}: falta equívoco ou retorno da alternativa {l}')
        wmap[l] = [tag, ret]
    if key not in L: problemas.append(f'Questão {qid}: gabarito inválido "{key}"')
    Q.append({'i': qid, 'lo': lo, 'c': s(r['Caso clínico']), 's': s(r['Enunciado']), 'o': [s(r[l]) for l in L], 'k': key,
              'x': s(r[[k for k in r if k.startswith('Explicação')][0]]), 'w': wmap, 'r': s(r['Referência']), 'd': s(r['Dificuldade'])})

RD = {}
_it = wb['Equivocos'].iter_rows(values_only=True); next(_it)
for vals in _it:
    vals = list(vals) + [None] * 9
    tag = s(vals[0])
    if not tag: continue
    RD[tag] = {'d': s(vals[1]), 'm': s(vals[3]), 'a': s(vals[4]), 'q': s(vals[5]), 'p': s(vals[6]), 'pa': s(vals[7])}

CAS = {}
for r in rows('Castelos'):
    cid = s(r['Castelo'])
    c = CAS.setdefault(cid, {'id': cid, 'world': s(r['Mundo']), 'boss': s(r['Chefe']), 'myth': s(r['Mito']), 'pop': s(r['População']), 'patient': s(r['Paciente']), 'stages': []})
    key = s(r['Gabarito']).upper(); rets = {}
    for line in s(r[[k for k in r if k.startswith('Retornos')][0]]).splitlines():
        mm = re.match(r'\s*([A-E])\s*[:\-–]\s*(.*)', line)
        if mm: rets[mm.group(1)] = mm.group(2).strip()
    w = {l: [s(r['Equívoco ' + l]), rets.get(l, '')] for l in L if l != key}
    for l, v in w.items():
        if not v[0] or not v[1]: problemas.append(f'Castelo {cid} etapa {s(r["Etapa"])}: falta equívoco ou retorno da alternativa {l}')
    c['stages'].append({'title': s(r['Título da etapa']), 'lo': s(r['Obj.']), 'text': s(r['O que acontece']), 'stem': s(r['Enunciado']),
                        'opts': {l: s(r[l]) for l in L}, 'key': key, 'exp': s(r['Explicação']), 'w': w})

for q in Q:
    for tag, _ in q['w'].values():
        if tag and tag not in RD: problemas.append(f'Questão {q["i"]}: equívoco "{tag}" não existe na aba Equivocos')
for w in G['W']:
    for p in w['ph']:
        n = sum(1 for q in Q if q['lo'] == p['lo'])
        if n < 2: problemas.append(f'Fase {p["lo"]}: só {n} questão(ões); são necessárias pelo menos 2')
    if not any(c['world'] == w['id'] for c in CAS.values()): problemas.append(f'Reino {w["id"]}: sem castelo')

if problemas:
    print('Corrija antes de publicar:'); print('\n'.join(' - ' + p for p in problemas)); sys.exit(1)
G.update(Q=Q, RD=RD, CAS=list(CAS.values()), version='piloto-' + datetime.date.today().isoformat())
(ROOT / 'data.js').write_text('/* © 2026 Prof. Felipe Reis, PhD - Pesquisa em Dor (www.pesquisaemdor.com.br). Conteúdo sob CC BY-NC-SA 4.0 (ver LICENSE-CONTEUDO.md). */\n/* Dados do jogo Jornada da Dor — gerado por ferramentas/gerar_dados.py a partir da planilha. */\nwindow.GAME_DATA=' +
    json.dumps(G, ensure_ascii=False, separators=(',', ':')) + ';\nwindow.MAP_LAYOUT=' + LAYOUT + ';\n', encoding='utf-8')
print(f'data.js atualizado: {len(Q)} questões, {len(RD)} equívocos, {len(CAS)} castelos.')
