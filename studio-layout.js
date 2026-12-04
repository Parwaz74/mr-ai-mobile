/* M.R AI — Separate Creative Studios UI */
(() => {
'use strict';
function init(){
 const studio=document.getElementById('studio'), wb=studio?.querySelector('.media-workbench');
 if(!studio||!wb||document.getElementById('studioWorkspace'))return;
 const css=document.createElement('style');
 css.textContent=`#studioWorkspace{margin-top:14px}#studioWorkspace .studio-switcher{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:12px 0}#studioWorkspace .studio-switch{min-height:62px;padding:10px 6px;border:1px solid #2b6b8d;border-radius:14px;background:#102d4a;color:#eaf6ff;font-weight:750}#studioWorkspace .studio-switch[aria-selected=true]{background:linear-gradient(130deg,#23d8d2,#22aee5);color:#04192b;border-color:#74f3e9}#studioWorkspace .studio-page{display:none}#studioWorkspace .studio-page.active{display:block}#studioWorkspace .studio-page>h3{margin:8px 2px 12px;color:#f0d18a}#studioWorkspace .studio-actions{display:flex;justify-content:flex-end;margin:8px 0}.clear-studio{border:1px solid #a86e69;background:#472b35;color:#fff;border-radius:10px;padding:10px 13px;min-height:42px}#studioWorkspace .studio-help{padding:11px 13px;border:1px solid #31566b;border-radius:12px;background:#071c2d;color:#c5d7e9;font-size:13px;line-height:1.8}#studioWorkspace #mediaSubject{min-height:125px;font-size:16px}@media(max-width:390px){#studioWorkspace .studio-switch{font-size:12px;min-height:58px}}`;
 document.head.append(css);
 const ws=document.createElement('div');ws.id='studioWorkspace';
 const nav=document.createElement('div');nav.className='studio-switcher';nav.setAttribute('role','tablist');
 const pages={};
 [['image','▧ استودیوی تصویر','تصویر'],['video','▶ استودیوی ویدئو','ویدئو'],['audio','♫ صدا و موسیقی','صدا و موسیقی']].forEach(([key,label,title])=>{
  const b=document.createElement('button');b.type='button';b.className='studio-switch';b.textContent=label;b.setAttribute('role','tab');b.setAttribute('aria-selected','false');nav.append(b);
  const p=document.createElement('section');p.className='studio-page';p.id='studio-'+key;p.setAttribute('role','tabpanel');
  const h=document.createElement('h3');h.textContent='استودیوی '+title;p.append(h);
  const actions=document.createElement('div');actions.className='studio-actions';const clear=document.createElement('button');clear.type='button';clear.className='clear-studio';clear.textContent='پاک‌کردن همه متن‌های این استودیو';actions.append(clear);p.append(actions);
  clear.addEventListener('click',()=>clearPage(p));
  b.addEventListener('click',()=>activate(key));pages[key]={page:p,button:b};ws.append(p);
 });
 const mods=[...wb.querySelectorAll('.media-module')], find=id=>mods.find(m=>m.querySelector('#'+id));
 const image=pages.image.page,video=pages.video.page,audio=pages.audio.page;
 const form=document.getElementById('mediaForm'),out=document.getElementById('mediaPrompt')?.closest('.panel');
 [form,out,document.getElementById('quickImageModule'),find('imageFileInput')].forEach(n=>{if(n)image.append(n)});
 [document.getElementById('localVideoGeneration'),find('videoStart')].forEach(n=>{if(n)video.append(n)});
 [find('ttsText'),document.getElementById('musicGenerationModule'),find('audioRecordStart')].forEach(n=>{if(n)audio.append(n)});
 const help=document.createElement('p');help.className='studio-help';help.textContent='برای نوشتن توضیحات، کادر «موضوع یا ایده» را پر کنید؛ سپس «ساخت پرامپت رسانه‌ای» را بزنید. متن نهایی در بخش «پرامپت آماده» دیده می‌شود. پاک‌کردن متن‌ها به حافظه، گفتگوها و پروژه‌ها دست نمی‌زند.';image.insertBefore(help,form||image.children[2]);
 const status=studio.querySelector('.panel.notice');if(status)ws.append(status);
 studio.insertBefore(nav,studio.querySelector('.media-grid'));studio.insertBefore(ws,studio.querySelector('.media-grid'));studio.querySelector('.media-grid')?.remove();wb.remove();
 function activate(k){Object.entries(pages).forEach(([n,x])=>{x.page.classList.toggle('active',n===k);x.button.setAttribute('aria-selected',String(n===k))})}
 function clearPage(p){
  p.querySelectorAll('textarea,input[type=text],input:not([type]),input[type=search]').forEach(x=>{if(!x.disabled)x.value=''});
  const o=p.querySelector('#mediaPrompt');if(o)o.textContent='پس از تکمیل فرم، پرامپت اینجا نمایش داده می‌شود.';
  p.querySelectorAll('[id$=Status],[id$=status]').forEach(x=>x.textContent='');
  const img=p.querySelector('#aiImagePreview');if(img){img.removeAttribute('src');img.hidden=true}
  p.querySelectorAll('a.download-link').forEach(x=>{x.removeAttribute('href');x.hidden=true});
 }
 activate('image');
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();