#!/usr/bin/env python3
"""Prepara imagem.html para https://viriato.com.pt/marketing-imobiliario/.

python3 publicar.py  ->  dist/marketing-imobiliario/ e dist/marketing-imobiliario.zip
A pasta vai para httpdocs/ (Plesk) e public_html/ (Hostinger): os dois servidores estão no ar, atualizar sempre ambos.
segredo.php (token do Notion e destinatários) só existe nos servidores: não o apagar ao atualizar.
"""
import hashlib, re, shutil
from pathlib import Path

RAIZ = Path(__file__).resolve().parent
PASTA = 'marketing-imobiliario'
URL = f'https://viriato.com.pt/{PASTA}/'
DEST = RAIZ / 'dist' / PASTA

def local(t):  # /assets, /styles.css… passam a viver dentro da pasta
    return re.sub(r'(?<=["\'(`, ])/(?=(?:assets|visita-t3)/|styles\.css|segmentos\.css|script\.js|segmentos\.js)', f'/{PASTA}/', t)

def troca(t, a, b):
    assert t.count(a) == 1, (t.count(a), a)
    return t.replace(a, b)

shutil.rmtree(RAIZ / 'dist', ignore_errors=True)
DEST.mkdir(parents=True)
html = local((RAIZ / 'imagem.html').read_text())
html = troca(html, '<meta name="robots" content="noindex, nofollow">', f'<link rel="canonical" href="{URL}">')
html = troca(html, f'content="/{PASTA}/assets/img/og.jpg"', f'content="{URL}assets/img/og.jpg">\n<meta property="og:url" content="{URL}"')
html = troca(html, '<body class="pg-imagem">', f'<body class="pg-imagem" data-endpoint="/{PASTA}/pedido.php">')
# campo que só os robôs preenchem
html = troca(html, '      <label class="fld"><span>Nome</span>', '      <div style="position:absolute;left:-9999px" aria-hidden="true"><label>Website<input name="website" type="text" tabindex="-1" autocomplete="off"></label></div>\n      <label class="fld"><span>Nome</span>')

usados = set()
for nome in ('styles.css', 'segmentos.css', 'script.js', 'segmentos.js', 'assets/vendor/lenis-1.3.32.min.js'):
    t = (RAIZ / nome).read_text()
    if nome.endswith('.css'):
        usados |= set(re.findall(r'url\(["\']?/(assets/[^)"\'?]+)', t))
        t = local(t)
    alvo = DEST / nome
    alvo.parent.mkdir(parents=True, exist_ok=True)
    alvo.write_text(t)
    v = hashlib.md5(t.encode()).hexdigest()[:8]
    html = troca(html, f'"/{PASTA}/{nome}"', f'"/{PASTA}/{nome}?v={v}"')

usados |= set(re.findall(rf'{PASTA}/(assets/[^"?, )]+)', html)) - {'assets/vendor/lenis-1.3.32.min.js'}
for f in sorted(usados):
    (DEST / f).parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(RAIZ / f, DEST / f)
(DEST / 'index.html').write_text(html)
shutil.copyfile(RAIZ / 'viriato.com.pt/htaccess', DEST / '.htaccess')
for f in ('visita.php', 'pedido.php'):
    shutil.copyfile(RAIZ / 'viriato.com.pt' / f, DEST / f)
shutil.make_archive(str(DEST), 'zip', DEST.parent, PASTA)
print(len(usados), 'imagens e vídeos;', round((DEST.parent / f'{PASTA}.zip').stat().st_size / 1e6, 1), 'MB')
