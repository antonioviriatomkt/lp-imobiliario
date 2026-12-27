/* Viriato · LP imobiliário */
(() => {
  // Para onde vão os pedidos. Vazio = o formulário mostra a confirmação mas não envia nada
  // (só regista na consola). Pôr aqui o endpoint do CRM / webhook quando existir.
  const ENDPOINT = '';

  // ---------- UTMs e click IDs, guardados na sessão ----------
  const TRACK_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'gclid', 'gbraid', 'wbraid', 'fbclid'];
  const qs = new URLSearchParams(location.search);
  const tracking = JSON.parse(sessionStorage.getItem('vt') || '{}');
  TRACK_KEYS.forEach(k => { if (qs.get(k)) tracking[k] = qs.get(k); });
  sessionStorage.setItem('vt', JSON.stringify(tracking));

  const track = (event, data = {}) => {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ event, ...data });
  };

  // ---------- formulário (duas instâncias, mesmo template) ----------
  const tpl = document.getElementById('tpl-form');
  document.querySelectorAll('[data-form-slot]').forEach((slot, i) => {
    slot.replaceWith(tpl.content.cloneNode(true));
  });

  document.querySelectorAll('.pform').forEach((form, i) => {
    const where = i === 0 ? 'hero' : 'final';
    // ids únicos para as duas cópias
    form.querySelectorAll('input').forEach(el => { el.id = `${where}-${el.name}`; });
    const pane = form.querySelector('.pform__pane');
    const err = form.querySelector('.pform__err');
    const done = form.querySelector('.pform__done');
    let started = false;

    const msgFor = el => {
      if (el.validity.valueMissing || !el.value.trim()) return 'Campo obrigatório.';
      if (el.type === 'email') return 'Indique um email válido (ex.: nome@empresa.pt).';
      return 'Verifique este campo.';
    };
    const setMsg = (el, text) => {
      const id = el.id + '-msg';
      let m = form.querySelector('#' + CSS.escape(id));
      if (!text) { m?.remove(); el.removeAttribute('aria-describedby'); return; }
      if (!m) { m = document.createElement('span'); m.className = 'fld__msg'; m.id = id; el.after(m); }
      m.textContent = text; el.setAttribute('aria-describedby', id);
    };
    const check = () => {
      let ok = true;
      pane.querySelectorAll('[required]').forEach(el => {
        if (el.type === 'checkbox') {
          el.setAttribute('aria-invalid', String(!el.checked));
          el.closest('.chk').classList.toggle('is-invalid', !el.checked);
          ok = ok && el.checked; return;
        }
        const valid = el.checkValidity() && el.value.trim() !== '';
        el.setAttribute('aria-invalid', String(!valid));
        setMsg(el, valid ? '' : msgFor(el));
        ok = ok && valid;
      });
      err.hidden = ok;
      err.textContent = ok ? '' : 'Corrija os campos assinalados.';
      if (!ok) pane.querySelector('[aria-invalid="true"]')?.focus();
      return ok;
    };

    form.addEventListener('input', e => {
      if (!started) { started = true; track('form_start', { form: where }); }
      if (e.target.getAttribute('aria-invalid') === 'true') { e.target.setAttribute('aria-invalid', 'false'); if (e.target.type !== 'checkbox') setMsg(e.target, ''); }
      const grp = e.target.closest('.chk'); if (grp) grp.classList.remove('is-invalid');
    });

    form.addEventListener('submit', async e => {
      e.preventDefault();
      if (!check()) return;
      const data = Object.fromEntries(new FormData(form));
      Object.assign(data, tracking, { origem: `lp-imobiliario/${where}`, pagina: location.href, idioma: 'pt-PT' });
      const btn = form.querySelector('[type="submit"]');
      btn.disabled = true;
      try {
        if (ENDPOINT) {
          const r = await fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
          if (!r.ok) throw new Error(r.status);
        } else {
          console.info('[LP] pedido de proposta (sem ENDPOINT configurado):', data);
        }
        track('generate_lead', { form: where });
        const card = form.closest('.formcard'); if (card) card.style.minHeight = card.offsetHeight + 'px';
        form.querySelector('.pform__title').hidden = true;
        pane.hidden = true;
        done.hidden = false;
        done.focus();
        err.hidden = true;
      } catch (x) {
        err.hidden = false;
        err.textContent = 'Não foi possível enviar. Tente de novo ou ';
        const a = document.createElement('a'); a.href = 'https://wa.me/351966226908'; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'fale connosco pelo WhatsApp'; err.append(a, '.');
      } finally { btn.disabled = false; }
    });
  });

  // ---------- VSL ----------
  const vsl = document.querySelector('.vsl');
  const video = document.getElementById('vsl');
  const play = vsl?.querySelector('.vsl__play');
  if (play && video) {
    play.addEventListener('click', () => {
      video.muted = false; video.loop = false; video.currentTime = 0; video.controls = true;
      video.play().catch(() => {});
      vsl.classList.add('is-playing');
      track('vsl_play');
    });
  }
  if (matchMedia('(prefers-reduced-motion: reduce)').matches && video) { video.removeAttribute('autoplay'); video.pause(); }

  // ---------- Sistema: pontos que indicam (e escolhem) o cartão, quando os cartões passam de lado ----------
  const phases = document.querySelector('.phases');
  const dots = [...document.querySelectorAll('.phases__dots button')];
  if (phases && dots.length) {
    const max = () => phases.scrollWidth - phases.clientWidth;
    const mark = () => {
      const now = max() > 0 ? Math.round(phases.scrollLeft / max() * (dots.length - 1)) : 0;
      dots.forEach((d, i) => i === now ? d.setAttribute('aria-current', 'true') : d.removeAttribute('aria-current'));
    };
    const behavior = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
    dots.forEach((d, i) => d.addEventListener('click', () => phases.scrollTo({ left: max() * i / (dots.length - 1), behavior })));
    phases.addEventListener('scroll', mark, { passive: true });
    addEventListener('resize', mark);
  }

  // ---------- Parede de palavras: a palavra apontada mostra um projeto por cima (só computador com rato) ----------
  const words = document.querySelector('.words');
  const mouse = matchMedia('(min-width: 1081px) and (hover: hover) and (pointer: fine)');
  if (words) {
    const list = words.querySelector('.words__list');
    const pic = words.querySelector('.words__pic');
    const items = [...list.children];
    const imgs = new Map();
    // as imagens só são pedidas em computador e quando a secção se aproxima
    const load = () => {
      if (imgs.size || !mouse.matches) return;
      items.forEach(li => {
        const img = new Image(840, 560);
        img.alt = ''; img.src = `/assets/img/palavras/${li.dataset.img}.webp`;
        pic.append(img); imgs.set(li, img);
      });
    };
    new IntersectionObserver((en, io) => { if (en.some(e => e.isIntersecting) && mouse.matches) { load(); io.disconnect(); } }, { rootMargin: '800px' }).observe(words);

    let off;
    const show = li => {
      clearTimeout(off);
      load();
      const box = words.getBoundingClientRect(), col = list.getBoundingClientRect(), r = li.getBoundingClientRect();
      // origem do crescimento: à esquerda na margem esquerda, à direita na margem direita
      const free = col.width - r.width;
      li.style.setProperty('--o', (free > 0 ? Math.min(1, Math.max(0, (r.left - col.left) / free)) * 100 : 50) + '%');
      const w = pic.offsetWidth, h = pic.offsetHeight, gap = 14;
      const x = Math.min(col.right - w, Math.max(col.left, r.left + r.width / 2 - w / 2)); // sempre dentro da coluna
      const topbar = document.querySelector('.topbar')?.offsetHeight || 0;
      const above = r.top - h - gap;
      const y = above >= topbar + 8 ? above : r.bottom + gap; // sem espaço por cima, abre por baixo
      pic.style.transform = `translate(${Math.round(x - box.left)}px, ${Math.round(y - box.top)}px)`;
      items.forEach(i => i.classList.toggle('is-on', i === li));
      imgs.forEach((img, i) => img.classList.toggle('is-on', i === li));
      words.classList.add('is-on');
    };
    const hide = () => { clearTimeout(off); off = setTimeout(() => words.classList.remove('is-on'), 90); }; // folga para passar entre palavras sem piscar
    items.forEach(li => {
      li.addEventListener('pointerenter', () => { if (mouse.matches) show(li); });
      li.addEventListener('pointerleave', hide);
    });
  }

  // ---------- Prova: o mosaico afasta-se (escala 1 → --kend) enquanto a secção passa ----------
  const proofTrack = document.querySelector('.proof__track');
  const grid = document.querySelector('.proof__grid');
  if (proofTrack && grid && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    let ticking = false;
    const step = () => {
      ticking = false;
      const r = proofTrack.getBoundingClientRect();
      const run = r.height - innerHeight;
      const p = Math.min(1, Math.max(0, -r.top / run));
      const e = 1 - Math.pow(1 - p, 2); // ease-out
      const kEnd = parseFloat(getComputedStyle(proofTrack).getPropertyValue('--kend')) || .5;
      grid.style.setProperty('--k', (1 - e * (1 - kEnd)).toFixed(4));
    };
    addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(step); } }, { passive: true });
    addEventListener('resize', step);
    step();
  }

  // ---------- Scroll suave (Lenis), ligeiro: lerp mais alto = menos inércia. No toque fica o scroll nativo ----------
  if (window.Lenis && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    new Lenis({ lerp: 0.14, autoRaf: true, anchors: true });
  }

  // ---------- WhatsApp ----------
  document.querySelectorAll('[data-track]').forEach(a => a.addEventListener('click', () => track('whatsapp_click', { where: a.dataset.track })));

  // ---------- CTA fixo no telemóvel: aparece quando nenhum formulário está à vista ----------
  const cta = document.querySelector('.mobilecta');
  const forms = [...document.querySelectorAll('.formcard')];
  const hero = document.querySelector('.hero');
  const vis = new Map();
  const upd = () => cta.classList.toggle('is-on', ![...vis.values()].some(Boolean));
  const io2 = new IntersectionObserver(entries => { entries.forEach(en => vis.set(en.target, en.isIntersecting)); upd(); });
  [hero, ...forms].forEach(el => io2.observe(el));
})();
