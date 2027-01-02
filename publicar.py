#!/usr/bin/env python3
"""Prepara imagem.html para https://viriato.com.pt/marketing-imobiliario/.

python3 publicar.py  ->  dist/marketing-imobiliario/ e dist/marketing-imobiliario.zip
A pasta vai para httpdocs/ (Plesk) e public_html/ (Hostinger): os dois servidores estão no ar, atualizar sempre ambos.
segredo.php (token do Notion e destinatários) só existe nos servidores: não o apagar ao atualizar.
"""
import hashlib, html as H, json, re, shutil
from datetime import date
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

def dados(t):  # dados estruturados (schema.org); título, descrição e perguntas vêm da própria página
    texto = lambda x: H.unescape(re.sub(r'<[^>]+>', '', x)).strip()
    titulo = texto(re.search(r'<title>(.*?)</title>', t)[1])
    descricao = H.unescape(re.search(r'<meta name="description" content="([^"]*)"', t)[1])
    perguntas = re.findall(r'<details><summary>(.*?)</summary><p>(.*?)</p></details>', t)
    assert perguntas
    site, org = 'https://viriato.com.pt/', 'https://viriato.com.pt/#organization'
    servicos = ['Renders de empreendimentos', 'Visitas virtuais V-SHOW®', 'Identidade e logótipo do empreendimento',
                'Brochuras e materiais de venda', 'Landing pages de empreendimentos', 'Apps de vendas', 'Marketing Suite']
    grafo = [
        {'@type': 'Organization', '@id': org, 'name': 'Viriato', 'legalName': 'Viriato & Viriato S.A.', 'url': site,
         'logo': site + 'images/android-icon-192x192.png', 'foundingDate': '1999',
         'email': 'hello@viriato.com.pt', 'telephone': '+351234640399',
         'address': {'@type': 'PostalAddress', 'streetAddress': 'Z.I. de Barrô - Biscato, Aptd. 63', 'postalCode': '3754-001',
                     'addressLocality': 'Barrô, Águeda', 'addressCountry': 'PT'},
         'sameAs': ['https://www.linkedin.com/company/viriatoeviriato', 'https://www.instagram.com/viriatoeviriato/',
                    'https://www.facebook.com/viriatoeviriato/', 'https://www.youtube.com/channel/UCH5G0RJTgG5tnzRQPfaAtCg']},
        {'@type': 'WebPage', '@id': URL + '#webpage', 'url': URL, 'name': titulo, 'description': descricao, 'inLanguage': 'pt-PT',
         'about': {'@id': URL + '#service'}, 'publisher': {'@id': org}, 'primaryImageOfPage': URL + 'assets/img/og.jpg'},
        {'@type': 'Service', '@id': URL + '#service', 'name': 'Marketing imobiliário para promotores', 'serviceType': 'Marketing imobiliário',
         'description': descricao, 'url': URL, 'provider': {'@id': org}, 'areaServed': {'@type': 'Country', 'name': 'Portugal'},
         'audience': {'@type': 'BusinessAudience', 'audienceType': 'Promotores imobiliários'},
         'hasOfferCatalog': {'@type': 'OfferCatalog', 'name': 'Serviços para empreendimentos',
                             'itemListElement': [{'@type': 'Offer', 'itemOffered': {'@type': 'Service', 'name': n}} for n in servicos]}},
        {'@type': 'FAQPage', '@id': URL + '#faq', 'inLanguage': 'pt-PT',
         'mainEntity': [{'@type': 'Question', 'name': texto(q), 'acceptedAnswer': {'@type': 'Answer', 'text': texto(a)}} for q, a in perguntas]},
    ]
    return '<script type="application/ld+json">\n' + json.dumps({'@context': 'https://schema.org', '@graph': grafo}, ensure_ascii=False, indent=1).replace('</', '<\\/') + '\n</script>\n</head>'

shutil.rmtree(RAIZ / 'dist', ignore_errors=True)
DEST.mkdir(parents=True)
html = local((RAIZ / 'imagem.html').read_text())
html = troca(html, '<meta name="robots" content="noindex, nofollow">', f'<link rel="canonical" href="{URL}">')
html = troca(html, f'content="/{PASTA}/assets/img/og.jpg"', f'content="{URL}assets/img/og.jpg">\n<meta property="og:url" content="{URL}"')
html = troca(html, '<body class="pg-imagem">', f'<body class="pg-imagem" data-endpoint="/{PASTA}/pedido.php">')
html = troca(html, '</head>', dados(html))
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
# mapa só desta página; o robots.txt do site tem de apontar para ele
(DEST / 'sitemap.xml').write_text(f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>{URL}</loc><lastmod>{date.today()}</lastmod></url></urlset>\n')
shutil.copyfile(RAIZ / 'viriato.com.pt/htaccess', DEST / '.htaccess')
for f in ('visita.php', 'pedido.php'):
    shutil.copyfile(RAIZ / 'viriato.com.pt' / f, DEST / f)
shutil.make_archive(str(DEST), 'zip', DEST.parent, PASTA)
print(len(usados), 'imagens e vídeos;', round((DEST.parent / f'{PASTA}.zip').stat().st_size / 1e6, 1), 'MB')
