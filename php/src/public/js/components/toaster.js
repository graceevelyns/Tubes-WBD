(function () {
  'use strict';

  const ROOT_ID = 'toaster-root';
  const types = new Set(['success','info','warn','error']);

  function el(tag, cls, attrs) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]);
    return e;
  }

  function ensureRoot() {
    let root = document.getElementById(ROOT_ID);
    if (!root) {
      root = el('div', 'toaster-root', { id: ROOT_ID, role:'region', 'aria-live':'polite', 'aria-atomic':'false' });
      document.body.appendChild(root);
    }
    return root;
  }

  function iconSVG(color = '#7F8595') {
    return `<svg width="24" height="24" viewBox="0 0 24 24" fill="none"
      xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <circle cx="12" cy="12" r="10" stroke="${color}" stroke-width="2"/>
      <path d="M7 12.5l3 3 7-7" stroke="${color}" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>`;
  }

  function barColor(type){
    if (type === 'success') return '#57A663';
    if (type === 'info')    return '#7F8595';
    if (type === 'warn')    return '#EDB200';
    if (type === 'error')   return '#E53935';
    return '#57A663';
  }

  function show({ type='info', title='', message='', duration=3500 } = {}) {
    const root = ensureRoot();
    if (!types.has(type)) type = 'info';

    const toast = el('div', `toast toast--${type}`, { role:'status' });

    const icon = el('span','toast__icon');
    icon.innerHTML = iconSVG(barColor(type));

    const body = el('div','toast__body');
    if (title) {
      const h = el('div','toast__title'); h.textContent = title; body.appendChild(h);
    }
    const p = el('div','toast__msg'); p.textContent = message; body.appendChild(p);

    const close = el('button','toast__close', { 'aria-label':'Tutup notifikasi', type:'button' });
    close.innerHTML = '×';

    toast.append(icon, body, close);

    if (duration && duration > 0) {
      const bar = el('div','toast__bar');
      const span = el('span');
      span.style.animationDuration = `${duration}ms`;
      span.style.background = barColor(type);
      bar.appendChild(span);
      body.appendChild(bar);
    }

    function remove() {
      toast.style.animation = 'toast-out .15s ease forwards';
      setTimeout(() => toast.remove(), 140);
    }
    close.addEventListener('click', remove);
    toast.addEventListener('mouseenter', () => { toast.__paused = true; toast.querySelector('.toast__bar > span')?.style.animationPlayState = 'paused'; });
    toast.addEventListener('mouseleave', () => { toast.__paused = false; toast.querySelector('.toast__bar > span')?.style.animationPlayState = 'running'; });

    let timer;
    if (duration && duration > 0) timer = setTimeout(() => !toast.__paused && remove(), duration);

    root.appendChild(toast);
    return toast;
  }

  window.Toaster = {
    show,
    success: (msg, opts={}) => show({ type:'success', message:msg, title: opts.title || 'Sukses', duration: opts.duration ?? 3500 }),
    info:    (msg, opts={}) => show({ type:'info',    message:msg, title: opts.title || 'Info',   duration: opts.duration ?? 3500 }),
    warn:    (msg, opts={}) => show({ type:'warn',    message:msg, title: opts.title || 'Perhatian', duration: opts.duration ?? 4000 }),
    error:   (msg, opts={}) => show({ type:'error',   message:msg, title: opts.title || 'Gagal',  duration: opts.duration ?? 4500 }),
  };
  
  if (Array.isArray(window.__TOASTER_FLASH__)) {
    for (const f of window.__TOASTER_FLASH__) {
      const t = (f && f.type) || 'info';
      const m = (f && f.text) || '';
      if (m) show({ type: t, message: m });
    }
    window.__TOASTER_FLASH__ = undefined;
  }
})();
