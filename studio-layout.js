/* M.R AI Studio UI update — safe additive patch
   Keeps existing element IDs, forms, event handlers, storage and media workflows intact. */
(() => {
  'use strict';
  // Keep the visible version consistent without rewriting the main application HTML.
  document.title = 'M.R AI — Version 0.10.17 — Studio interface repair';
  const footer = document.querySelector('footer');
  if (footer) footer.textContent = 'M.R AI • نسخه آزمایشی موبایل 0.10.17';

  const workbench = document.querySelector('#studio .media-workbench');
  if (!workbench || workbench.dataset.mraiTabbed === '1') return;
  const modules = Array.from(workbench.querySelectorAll(':scope > .media-module'));
  if (!modules.length) return;
  const fa = (document.documentElement.lang || '').toLowerCase().startsWith('fa') ||
             (document.documentElement.dir || '').toLowerCase() === 'rtl';
  const labels = fa
    ? {image:'تصویر', video:'ویدئو', audio:'صدا و موسیقی', clear:'پاک‌کردن متن‌های این بخش',
       hint:'هر استودیو جداگانه نمایش داده می‌شود. فقط متن‌های همین استودیو پاک می‌شوند.'}
    : {image:'Image', video:'Video', audio:'Audio & Music', clear:'Clear this studio',
       hint:'Each studio is shown separately. Only text in this studio is cleared.'};
  const style = document.createElement('style');
  style.id = 'mrai-studio-tabs-style';
  style.textContent = `
    #studio .mrai-studio-tabs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:16px 0}
    #studio .mrai-studio-tabs button{min-width:0;padding:12px 6px;border:1px solid rgba(87,223,189,.35);border-radius:12px;background:#0b2634;color:inherit;font-weight:700}
    #studio .mrai-studio-tabs button[aria-selected="true"]{background:#57dfbd;color:#06232c;border-color:#57dfbd}
    #studio .mrai-studio-panel[hidden]{display:none!important}
    #studio .mrai-studio-panel{margin-top:12px}
    #studio .mrai-studio-panel .media-module{margin:12px 0}
    #studio .mrai-studio-panel .mrai-clear-row{display:flex;justify-content:flex-end;margin:8px 0 12px}
    #studio .mrai-clear-all{border:1px solid rgba(215,189,120,.55);border-radius:10px;padding:9px 13px;background:transparent;color:inherit}
    #studio .mrai-panel-hint{font-size:.9rem;margin:8px 0 12px}
    @media(max-width:380px){#studio .mrai-studio-tabs{gap:5px}#studio .mrai-studio-tabs button{font-size:.84rem;padding:10px 3px}}
  `;
  document.head.append(style);
  const tabs = document.createElement('div');
  tabs.className = 'mrai-studio-tabs';
  tabs.setAttribute('role','tablist');
  tabs.setAttribute('aria-label', fa ? 'استودیوهای رسانه' : 'Media studios');
  const panels = {};
  const definitions = [
    {key:'image', label:labels.image},
    {key:'video', label:labels.video},
    {key:'audio', label:labels.audio}
  ];
  definitions.forEach((def, index) => {
    const panel = document.createElement('section');
    panel.className = 'mrai-studio-panel';
    panel.id = `mrai-studio-${def.key}`;
    panel.setAttribute('role','tabpanel');
    panel.hidden = index !== 0;
    const clearRow = document.createElement('div');
    clearRow.className = 'mrai-clear-row';
    const clear = document.createElement('button');
    clear.type = 'button';
    clear.className = 'mrai-clear-all';
    clear.textContent = labels.clear;
    clear.addEventListener('click', () => {
      panel.querySelectorAll('textarea,input:not([type="file"]):not([type="checkbox"]):not([type="radio"])').forEach(el => {
        el.value = '';
        el.dispatchEvent(new Event('input',{bubbles:true}));
        el.dispatchEvent(new Event('change',{bubbles:true}));
      });
      panel.querySelectorAll('input[type="checkbox"],input[type="radio"]').forEach(el => { el.checked = false; });
      panel.querySelectorAll('[data-mrai-generated="1"]').forEach(el => el.remove());
    });
    clearRow.append(clear);
    panel.append(clearRow);
    const hint = document.createElement('p');
    hint.className = 'muted mrai-panel-hint';
    hint.textContent = labels.hint;
    panel.append(hint);
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = def.label;
    button.setAttribute('role','tab');
    button.setAttribute('aria-controls',panel.id);
    button.setAttribute('aria-selected',index===0?'true':'false');
    button.addEventListener('click', () => {
      Object.entries(panels).forEach(([key,item]) => {
        const active = key === def.key;
        item.panel.hidden = !active;
        item.button.setAttribute('aria-selected',active?'true':'false');
      });
    });
    tabs.append(button);
    panels[def.key] = {panel,button};
    workbench.append(panel);
  });
  modules.forEach(module => {
    const id = module.id || '';
    const title = module.querySelector('h4')?.textContent || '';
    let target = 'audio';
    if (id === 'quickImageModule' || /آماده‌سازی تصویر|image preparation/i.test(title)) target = 'image';
    else if (id === 'localVideoGeneration' || /ضبط ویدئو|video recording/i.test(title)) target = 'video';
    else if (id === 'musicGenerationModule' || /گفتار|صدا|موسیقی|speech|audio|music/i.test(title)) target = 'audio';
    panels[target].panel.append(module);
  });
  const intro = workbench.querySelector(':scope > p');
  if (intro) intro.insertAdjacentElement('afterend',tabs);
  else workbench.prepend(tabs);
  workbench.dataset.mraiTabbed = '1';
  const promptForm = document.getElementById('mediaForm');
  if (promptForm && !promptForm.querySelector('.mrai-clear-prompt')) {
    const clear = document.createElement('button');
    clear.type = 'button';
    clear.className = 'mrai-clear-all mrai-clear-prompt';
    clear.textContent = labels.clear;
    clear.addEventListener('click', () => {
      promptForm.querySelectorAll('textarea,input:not([type="file"]):not([type="checkbox"]):not([type="radio"])').forEach(el => {
        el.value = '';
        el.dispatchEvent(new Event('input',{bubbles:true}));
        el.dispatchEvent(new Event('change',{bubbles:true}));
      });
      const result = document.getElementById('mediaPrompt');
      if (result) result.textContent = fa ? 'پس از تکمیل فرم، پرامپت اینجا نمایش داده می‌شود.' : 'Complete the form to build a prompt.';
    });
    promptForm.append(clear);
  }
})();
