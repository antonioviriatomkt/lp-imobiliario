# lp-imobiliario

Landing page da oferta de imobiliário da Viriato (Launch · Growth · Experience). PT-PT, comprador-alvo: o promotor.
Estática, sem build: `index.html` + `styles.css` + `script.js` + `assets/`. Deploy na Vercel (`vercel.json`).

- **Estilo:** tokens do site ao vivo (`reference/2026-website-styles`, viriato.com.pt): DM Sans, fundo `rgb(11,18,32)`,
  gradientes `--grad-principal` e `--grad-orbes`, cantos 15/25 px, botões em pílula.
- **Estrutura e copy:** documento «Viriato real estate LP: structure and copy proposal» (11 blocos; 1–5 página core, 6–11 página extendida).
- **Formulário:** dois passos, 4 campos cada; o passo 2 qualifica (frações + data de lançamento). Envia JSON para
  `ENDPOINT` em `script.js`; vazio = só mostra a confirmação. Guarda UTMs e click IDs. Eventos no `dataLayer`:
  `form_start`, `form_step2`, `generate_lead`, `vsl_play`, `whatsapp_click`.
- **VSL:** enquanto o corte de 2–3 min não existe, o leitor passa `assets/video/reel.mp4`. Trocar o `src` e o `poster` em `index.html`.
- `noindex` ligado (meta + cabeçalho) até ir para o domínio final.

## Por preencher
- Um resultado por caso (bloco Prova) e um testemunho de promotor.
- Preço de entrada do Growth e prazo do Launch (FAQ — as duas perguntas foram tiradas até haver números).
- Quem responde aos pedidos (José Viriato ou José Brandão).
