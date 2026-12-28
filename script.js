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
    const copy = tpl.content.cloneNode(true);
    // data-form-slot="final": diz onde está o formulário nas páginas que só têm um
    copy.querySelector('.pform').dataset.where = slot.dataset.formSlot || (i === 0 ? 'hero' : 'final');
    slot.replaceWith(copy);
  });

  document.querySelectorAll('.pform').forEach(form => {
    const where = form.dataset.where;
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

    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const pos = { x: 0, y: 0 }, to = { x: 0, y: 0 };
    let off, raf = 0, last = 0, top = 0, now = null;

    // a imagem persegue o destino com amortecimento, por isso nunca salta, nem a passar depressa entre palavras
    const place = () => { pic.style.transform = `translate3d(${pos.x.toFixed(2)}px, ${pos.y.toFixed(2)}px, 0)`; };
    const glide = t => {
      const k = 1 - Math.exp(-Math.min(50, t - last) / 130);
      last = t;
      pos.x += (to.x - pos.x) * k; pos.y += (to.y - pos.y) * k;
      const done = Math.abs(to.x - pos.x) + Math.abs(to.y - pos.y) < .1;
      if (done) Object.assign(pos, to);
      place();
      raf = done ? 0 : requestAnimationFrame(glide);
    };
    const go = () => {
      if (calm) { Object.assign(pos, to); place(); return; }
      if (!raf) { last = performance.now(); raf = requestAnimationFrame(glide); }
    };
    const aim = (li, mx) => {
      const box = words.getBoundingClientRect(), col = list.getBoundingClientRect(), r = li.getBoundingClientRect();
      const w = pic.offsetWidth, h = pic.offsetHeight, gap = 14, mid = r.left + r.width / 2;
      const x = mid + (mx - mid) * .15 - w / 2; // acompanha um pouco o rato
      const bar = document.querySelector('.topbar')?.offsetHeight || 0;
      const above = r.top - h - gap;
      to.x = Math.min(col.right - w, Math.max(col.left, x)) - box.left;
      to.y = (above >= bar + 8 ? above : r.bottom + gap) - box.top; // sem espaço por cima, abre por baixo
    };
    const show = (li, mx) => {
      clearTimeout(off);
      load();
      aim(li, mx);
      const fresh = getComputedStyle(pic).opacity < .05;
      if (fresh) { pos.x = to.x; pos.y = to.y + 16; place(); } // primeira entrada: sobe ligeiramente
      if (li !== now || fresh) {
        const img = imgs.get(li);
        img.style.zIndex = ++top; // entra por cima da anterior, que fica por baixo até ser coberta
        if (!calm) img.animate([{ opacity: fresh ? 1 : 0, transform: 'scale(1.06)' }, { opacity: 1, transform: 'none' }], { duration: 800, easing: 'cubic-bezier(.22, 1, .36, 1)' });
      }
      now = li;
      items.forEach(i => i.classList.toggle('is-on', i === li));
      words.classList.add('is-on');
      go();
    };
    // folga para passar entre palavras sem apagar tudo
    const hide = () => { clearTimeout(off); off = setTimeout(() => { words.classList.remove('is-on'); items.forEach(i => i.classList.remove('is-on')); }, 140); };
    items.forEach(li => {
      li.addEventListener('pointerenter', e => { if (mouse.matches) show(li, e.clientX); });
      li.addEventListener('pointermove', e => { if (mouse.matches && li === now) { aim(li, e.clientX); go(); } });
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

  // ---------- Perguntas frequentes: abrem e fecham com suavidade; sem JS, o <details> funciona na mesma ----------
  document.querySelectorAll('.faq details').forEach(d => {
    const summary = d.querySelector('summary');
    let anim = null;
    summary.addEventListener('click', ev => {
      if (!d.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      ev.preventDefault();
      const from = d.offsetHeight; // a meio de uma animação, continua da altura atual
      const opening = !d.open || d.classList.contains('is-closing');
      if (anim) anim.cancel();
      d.open = true;
      d.classList.toggle('is-closing', !opening);
      const to = opening ? d.offsetHeight : summary.offsetHeight + d.offsetHeight - d.clientHeight;
      d.classList.add('is-moving');
      anim = d.animate({ height: [from + 'px', to + 'px'] }, { duration: 500, easing: 'cubic-bezier(.22, 1, .36, 1)' });
      anim.onfinish = () => {
        if (!opening) d.open = false;
        d.classList.remove('is-closing', 'is-moving');
        anim = null;
      };
    });
  });

  // ---------- WhatsApp ----------
  document.querySelectorAll('[data-track]').forEach(a => a.addEventListener('click', () => track('whatsapp_click', { where: a.dataset.track })));

  // ---------- CTA fixo no telemóvel: aparece quando nenhum formulário está à vista ----------
  const cta = document.querySelector('.mobilecta');
  const forms = [...document.querySelectorAll('.formcard')];
  const hero = document.querySelector('.hero, .abre');
  const vis = new Map();
  const upd = () => cta.classList.toggle('is-on', ![...vis.values()].some(Boolean));
  const io2 = new IntersectionObserver(entries => { entries.forEach(en => vis.set(en.target, en.isIntersecting)); upd(); });
  [hero, ...forms].forEach(el => io2.observe(el));
})();
