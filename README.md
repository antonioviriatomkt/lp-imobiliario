# lp-imobiliario

Landing page da oferta de imobiliário da Viriato (Launch · Growth · Experience). PT-PT, comprador-alvo: o promotor.
Estática, sem build: `index.html` + `styles.css` + `script.js` + `assets/`. Deploy na Vercel (`vercel.json`).

- **Estilo:** tokens do site ao vivo (`reference/2026-website-styles`, viriato.com.pt): DM Sans, fundo `rgb(11,18,32)`,
  gradientes `--grad-principal` e `--grad-orbes`, cantos 15/25 px, botões em pílula.
- **Estrutura e copy:** documento «Viriato real estate LP: structure and copy proposal» (11 blocos; 1–5 página core, 6–11 página extendida).
- **Formulário:** um só passo (nome, empresa, email, telefone opcional, consentimento). Envia JSON para
  o `data-endpoint` do `<body>`; vazio = só mostra a confirmação. Guarda UTMs e click IDs. Eventos no `dataLayer`:
  `form_start`, `generate_lead`, `whatsapp_click`.
- **VSL:** enquanto o corte de 2–3 min não existe, o leitor passa `assets/video/reel.mp4`. Trocar o `src` e o `poster` em `index.html`.
- `noindex` ligado (meta + cabeçalho) na Vercel. A versão em viriato.com.pt é indexável.

## viriato.com.pt/marketing-imobiliario
`/imagem` publicada no site da Viriato. A Vercel fica como pré-visualização: o que entra em `main` não chega sozinho ao site.

1. `python3 publicar.py` cria `dist/marketing-imobiliario.zip`.
2. Extrair o zip em `httpdocs/` (Plesk) **e** em `public_html/` (Hostinger). Os dois servidores estão no ar e cada visita pode cair em qualquer um.
   Os dados estruturados (schema.org) e o `sitemap.xml` da pasta são gerados aqui; as perguntas vêm do HTML.
   O `robots.txt` do site, nos dois servidores, tem de ter a linha `Sitemap: https://viriato.com.pt/marketing-imobiliario/sitemap.xml`.
3. Não apagar `segredo.php`, que só existe nos servidores (modelo: `viriato.com.pt/segredo.exemplo.php`).

`pedido.php` cria o lead em «V — MQLs» no Notion e avisa por email com o serviço do próprio site. `visita.php` serve a visita V-SHOW® no telemóvel.

## Páginas por público
Mesmo sistema visual; o que é novo está em `segmentos.css` e `segmentos.js`.

| Endereço | Público | O que muda |
|---|---|---|
| `/imagem` | Promotores maduros | Renders, visita virtual (iframe V-SHOW®, carrega ao clicar) e brochuras em primeiro plano; um só formulário, no fim |
| `/venda` | Promotores médios | Página atual, com dores e objeções próprias e nomes nas imagens |
| `/inicio` | Promotores pequenos ou a começar | Marca e brochuras, «sem licença» primeiro, número de frações e fase no formulário |
| `/arquitetura` | Ateliês | Imagens com crédito do arquiteto, visita virtual e filme |

- Renders: `assets/img/obras/`, das páginas Work de viriato.com.pt; Varandas do Moinho, de varandasdomoinho.pt. Os renders do Serralves Garden não são da Viriato: usar só a brochura. Brochuras: `assets/img/brochuras/`, da Marketing Suite (viriato.com.pt/aw); Evergreen Pure, da brochura em upinvestments.pt.
- Identidade Villa Heaven: `assets/img/identidade/` (fotografia e logótipo SVG).
- V-SHOW® leva sempre o símbolo ®.
- Cabeçalho, rodapé e formulário repetem-se em cada página: uma alteração tem de ser feita em todas.

## Por preencher
- Um resultado por caso (bloco Prova) e um testemunho de promotor.
- Preço de entrada do Growth e prazo do Launch (FAQ — as duas perguntas foram tiradas até haver números).
- Quem responde aos pedidos (José Viriato ou José Brandão).
