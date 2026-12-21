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
    form.querySelectorAll('input, select').forEach(el => { el.id = `${where}-${el.name}-${el.value || ''}`.replace(/[^\w-]/g, ''); });
    const panes = form.querySelectorAll('[data-pane]');
    const label = form.querySelector('[data-step-label]');
    const err = form.querySelector('.pform__err');
    const done = form.querySelector('.pform__done');
    let started = false;

    const setStep = n => {
      form.dataset.step = n;
      panes.forEach(p => { p.hidden = p.dataset.pane !== String(n); });
      if (label) label.textContent = `Passo ${n} de 2`;
    };
    setStep(1);

    const check = pane => {
      let ok = true;
      const seen = new Set();
      pane.querySelectorAll('[required]').forEach(el => {
        if (el.type === 'radio') {
          if (seen.has(el.name)) return; seen.add(el.name);
          const group = el.closest('.opts');
          const valid = !!pane.querySelector(`input[name="${el.name}"]:checked`);
          group.setAttribute('aria-invalid', String(!valid));
          ok = ok && valid; return;
        }
        if (el.type === 'checkbox') {
          el.closest('.chk').setAttribute('aria-invalid', String(!el.checked));
          ok = ok && el.checked; return;
        }
        const valid = el.checkValidity() && el.value.trim() !== '';
        el.setAttribute('aria-invalid', String(!valid));
        ok = ok && valid;
      });
      err.hidden = ok;
      err.textContent = ok ? '' : 'Falta preencher os campos assinalados.';
      if (!ok) { const first = pane.querySelector('[aria-invalid="true"]'); (first.matches('input,select') ? first : first.querySelector('input'))?.focus(); }
      return ok;
    };

    form.addEventListener('input', e => {
      if (!started) { started = true; track('form_start', { form: where }); }
      const t = e.target.closest('[aria-invalid]') || e.target;
      if (t.getAttribute('aria-invalid') === 'true') t.setAttribute('aria-invalid', 'false');
      const grp = e.target.closest('.opts, .chk'); if (grp) grp.setAttribute('aria-invalid', 'false');
    });

    form.querySelector('[data-next]').addEventListener('click', () => {
      if (!check(panes[0])) return;
      setStep(2); track('form_step2', { form: where });
      panes[1].querySelector('input')?.focus();
    });
    form.querySelector('[data-back]').addEventListener('click', () => { setStep(1); err.hidden = true; });

    form.addEventListener('submit', async e => {
      e.preventDefault();
      if (form.dataset.step !== '2') { form.querySelector('[data-next]').click(); return; }
      if (!check(panes[1])) return;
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
        // Lead qualificado = frações + data de lançamento preenchidas (sempre, porque são obrigatórias)
        track('generate_lead', { form: where, fracoes: data.fracoes, lancamento: data.lancamento, fase: data.fase });
        panes.forEach(p => { p.hidden = true; });
        form.dataset.step = 'done';
        done.hidden = false;
        err.hidden = true;
      } catch (x) {
        err.hidden = false;
        err.textContent = 'Não foi possível enviar. Tente de novo ou fale connosco pelo WhatsApp.';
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

  // ---------- WhatsApp ----------
  document.querySelectorAll('[data-track]').forEach(a => a.addEventListener('click', () => track('whatsapp_click', { where: a.dataset.track })));

  // ---------- revelação ao scroll ----------
  const io = new IntersectionObserver(entries => entries.forEach(en => {
    if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); }
  }), { rootMargin: '0px 0px -8% 0px' });
  document.querySelectorAll('.reveal').forEach(el => io.observe(el));

  // ---------- CTA fixo no telemóvel: aparece quando nenhum formulário está à vista ----------
  const cta = document.querySelector('.mobilecta');
  const forms = [...document.querySelectorAll('.formcard')];
  const hero = document.querySelector('.hero');
  const vis = new Map();
  const upd = () => cta.classList.toggle('is-on', ![...vis.values()].some(Boolean));
  const io2 = new IntersectionObserver(entries => { entries.forEach(en => vis.set(en.target, en.isIntersecting)); upd(); });
  [hero, ...forms].forEach(el => io2.observe(el));
})();
