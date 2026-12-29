/* Viriato · páginas por público: topo transparente, visita virtual e brochuras */
(() => {
  const track = (event, data = {}) => { (window.dataLayer = window.dataLayer || []).push({ event, ...data }); };
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- topo transparente enquanto está sobre a imagem de abertura ----------
  const bar = document.querySelector('.pg-imagem .topbar');
  if (bar) {
    const mark = () => bar.classList.toggle('is-top', scrollY < 40);
    addEventListener('scroll', mark, { passive: true });
    mark();
  }

  // ---------- visita virtual: o iframe só é criado quando a pessoa entra ----------
  document.querySelectorAll('.visita__quadro').forEach(box => {
    box.querySelector('.visita__entrar').addEventListener('click', () => {
      // no telemóvel a visita abre em ecrã inteiro, num separador próprio
      if (matchMedia('(max-width: 760px)').matches) {
        window.open(box.dataset.src, '_blank', 'noopener');
        track('tour_open', { tour: box.dataset.title });
        return;
      }
      const f = document.createElement('iframe');
      f.src = box.dataset.src;
      f.title = box.dataset.title;
      f.allow = 'fullscreen; autoplay; gyroscope; accelerometer; magnetometer; xr-spatial-tracking';
      f.allowFullscreen = true;
      box.append(f);
      box.classList.add('is-open');
      f.focus();
      track('tour_open', { tour: box.dataset.title });
    });
  });

  // ---------- sites que se percorrem sozinhos: só andam enquanto estão à vista ----------
  const seen = new IntersectionObserver(all => all.forEach(e => e.target.classList.toggle('is-on', e.isIntersecting)), { threshold: .4 });
  document.querySelectorAll('.janela__pagina, .janela__suite').forEach(p => seen.observe(p));

  // ---------- vídeo na janela: só carrega e corre enquanto está à vista ----------
  if (!calm) {
    const film = new IntersectionObserver(all => all.forEach(e => { if (e.isIntersecting) e.target.play().catch(() => {}); else e.target.pause(); }), { threshold: .4 });
    document.querySelectorAll('.janela__video').forEach(v => { v.muted = true; film.observe(v); });
  }

  // ---------- identidade: passar ou tocar numa cor pinta o quadro; tocar outra vez volta à fotografia ----------
  document.querySelectorAll('.ident').forEach(box => {
    const cores = [...box.querySelectorAll('.ident__cores button')];
    let fixa = null;
    const show = b => {
      if (b) { box.style.setProperty('--tinta', b.style.getPropertyValue('--t')); box.dataset.ton = b.dataset.ton; }
      else delete box.dataset.ton;
    };
    cores.forEach(b => {
      b.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') show(b); });
      b.addEventListener('click', () => {
        fixa = fixa === b ? null : b;
        cores.forEach(x => x.setAttribute('aria-pressed', String(x === fixa)));
        show(fixa);
        track('identidade_cor', { cor: b.dataset.ton });
      });
    });
    box.querySelector('.ident__cores').addEventListener('pointerleave', () => show(fixa));
  });

  // ---------- brochuras: um separador por empreendimento; o painel toma a cor da marca ----------
  document.querySelectorAll('.marcas').forEach(box => {
    const tabs = [...box.querySelectorAll('[role="tab"]')];
    const panels = tabs.map(t => document.getElementById(t.getAttribute('aria-controls')));
    const [prev, next] = box.querySelectorAll('.setas button');
    const pe = box.querySelector('.marcas__nome');
    let now = 0;
    const ends = () => {
      const p = panels[now];
      prev.disabled = p.scrollLeft < 4;
      next.disabled = p.scrollLeft > p.scrollWidth - p.clientWidth - 4;
    };
    const pick = (i, focus) => {
      now = i;
      tabs.forEach((t, n) => {
        t.setAttribute('aria-selected', String(n === i));
        t.tabIndex = n === i ? 0 : -1;
        panels[n].hidden = n !== i;
      });
      if (tabs[i].dataset.cor) {
        box.style.setProperty('--cor', tabs[i].dataset.cor);
        box.style.setProperty('--sobre', tabs[i].dataset.sobre);
      }
      pe.replaceChildren(Object.assign(document.createElement('strong'), { textContent: tabs[i].textContent }), Object.assign(document.createElement('span'), { className: 'virgula', textContent: ', ' }), tabs[i].dataset.promotor);
      panels[i].scrollLeft = 0;
      if (focus) tabs[i].focus();
      ends();
    };
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => { pick(i); track(box.dataset.evento || 'brochura_ver', { projeto: t.textContent }); });
      t.addEventListener('keydown', e => {
        const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
        if (to === undefined) return;
        e.preventDefault();
        pick((to + tabs.length) % tabs.length, true);
      });
    });
    const go = dir => panels[now].scrollBy({ left: dir * panels[now].clientWidth * .7, behavior: calm ? 'auto' : 'smooth' });
    prev.addEventListener('click', () => go(-1));
    next.addEventListener('click', () => go(1));
    panels.forEach(p => { p.addEventListener('scroll', ends, { passive: true }); p.addEventListener('load', ends, true); });
    addEventListener('resize', ends);
    pick(0);
  });
})();
