/* M.R AI server connection settings. Provider API keys never belong here. */
(() => {
  'use strict';
  const URL_KEY = 'mrai_server_url_v1';
  const TOKEN_KEY = 'mrai_server_access_token_v1';
  const originalFetch = window.fetch.bind(window);

  const baseUrl = () => {
    try {
      const rawValue = (localStorage.getItem(URL_KEY) || '').trim();
      const raw = rawValue.endsWith('/') ? rawValue.slice(0, -1) : rawValue;
      if (!raw) return '';
      const u = new URL(raw);
      if (u.protocol !== 'https:' && !['localhost','127.0.0.1'].includes(u.hostname)) return '';
      return u.origin;
    } catch { return ''; }
  };
  const token = () => { try { return localStorage.getItem(TOKEN_KEY) || ''; } catch { return ''; } };
  const ready = () => Boolean(baseUrl() && token());

  window.MRAI_CONFIG = Object.freeze({
    get apiEnabled() { return ready(); },
    get apiEndpoint() { return `${baseUrl()}/api/chat`; },
    get mediaEndpoint() { return `${baseUrl()}/api/media`; }
  });

  // Existing relative /api calls are transparently sent to the configured backend.
  window.fetch = function(input, init) {
    try {
      const source = input instanceof Request ? input.url : String(input);
      const parsed = new URL(source, location.href);
      if (!parsed.pathname.startsWith('/api/')) return originalFetch(input, init);
      const base = baseUrl();
      if (!base) return originalFetch(input, init);
      const target = `${base}${parsed.pathname}${parsed.search}`;
      const headers = new Headers(init?.headers || (input instanceof Request ? input.headers : undefined));
      const secret = token();
      if (secret) headers.set('Authorization', `Bearer ${secret}`);
      if (input instanceof Request) return originalFetch(new Request(target, input), { ...init, headers });
      return originalFetch(target, { ...init, headers });
    } catch { return originalFetch(input, init); }
  };

  function addPanel() {
    const tools = document.getElementById('tools');
    if (!tools || document.getElementById('mraiServerSettings')) return;
    const panel = document.createElement('section');
    panel.id = 'mraiServerSettings'; panel.className = 'panel';
    panel.innerHTML = `
      <h3>اتصال امن سرور M.R AI</h3>
      <p class="muted">نشانی backend و رمز دسترسی را پس از راه‌اندازی سرور وارد کنید. کلید API ارائه‌دهنده را اینجا ننویسید.</p>
      <label for="mraiServerUrl">نشانی اصلی سرور (HTTPS)</label>
      <input id="mraiServerUrl" type="url" inputmode="url" placeholder="https://your-server.example">
      <label for="mraiServerToken">رمز دسترسی M.R AI</label>
      <input id="mraiServerToken" type="password" autocomplete="off" placeholder="رمز تصادفی حداقل ۳۲ نویسه">
      <div class="two"><button id="mraiServerSave" class="primary" type="button">ذخیره اتصال</button><button id="mraiServerClear" class="ghost" type="button">پاک‌کردن اتصال</button></div>
      <p id="mraiServerStatus" class="muted" role="status"></p>
      <small>رمز فقط در حافظه محلی همین مرورگر ذخیره می‌شود؛ آن را به اشتراک نگذارید.</small>`;
    tools.append(panel);
    const url = panel.querySelector('#mraiServerUrl'), secret = panel.querySelector('#mraiServerToken'), status = panel.querySelector('#mraiServerStatus');
    url.value = localStorage.getItem(URL_KEY) || ''; secret.value = token();
    status.textContent = ready() ? 'اطلاعات اتصال ذخیره شده است.' : 'هنوز سروری تنظیم نشده است.';
    panel.querySelector('#mraiServerSave').onclick = () => {
      try {
        const u = new URL(url.value.trim());
        if (u.protocol !== 'https:' && !['localhost','127.0.0.1'].includes(u.hostname)) throw Error('نشانی سرور باید HTTPS باشد.');
        if (u.pathname !== '/' || u.search || u.hash) throw Error('فقط نشانی اصلی سرور را وارد کنید.');
        if (secret.value.trim().length < 32) throw Error('رمز باید دست‌کم ۳۲ نویسه باشد.');
        localStorage.setItem(URL_KEY, u.origin); localStorage.setItem(TOKEN_KEY, secret.value.trim());
        status.textContent = 'اتصال ذخیره شد؛ پس از آماده‌شدن سرور قابل آزمایش است.';
      } catch (e) { status.textContent = e.message || 'نشانی یا رمز معتبر نیست.'; }
    };
    panel.querySelector('#mraiServerClear').onclick = () => {
      localStorage.removeItem(URL_KEY); localStorage.removeItem(TOKEN_KEY);
      url.value = ''; secret.value = ''; status.textContent = 'اطلاعات اتصال از این مرورگر پاک شد.';
    };
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', addPanel);
  else addPanel();
})();
