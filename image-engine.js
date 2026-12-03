(() => {
'use strict';
const $ = id => document.getElementById(id);
const button = $('imageGenerateAI');
if (!button) return;
button.addEventListener('click', async event => {
  event.preventDefault(); event.stopImmediatePropagation();
  const status = $('imageStatusLocal');
  const prompt = ($('mediaPrompt')?.textContent || '').trim();
  if (!prompt || prompt === 'پس از تکمیل فرم، پرامپت اینجا نمایش داده می‌شود.') {
    if (status) status.textContent = 'ابتدا موضوع را وارد کنید و پرامپت رسانه‌ای را بسازید.';
    return;
  }
  if (!window.MRAI_CONFIG?.apiEnabled) {
    if (status) status.textContent = 'ابتدا اتصال امن سرور را در تب ابزارها ذخیره کنید.';
    return;
  }
  button.disabled = true;
  if (status) status.textContent = 'درخواست به FLUX ارسال شد؛ در حال انتظار برای صف تولید…';
  try {
    const response = await fetch('/api/media/image', {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({prompt,width:1024,height:1024})});
    if (!response.ok) { const data = await response.json().catch(()=>({})); throw new Error(data.error || `خطای سرور: ${response.status}`); }
    const blob = await response.blob();
    if (!blob.size || !blob.type.startsWith('image/')) throw new Error('فایل تصویری معتبر دریافت نشد.');
    const url = URL.createObjectURL(blob), img = $('aiImagePreview'), link = $('aiImageDownload');
    if (img) { img.src=url; img.hidden=false; }
    if (link) { link.href=url; link.download=`mrai-flux-${Date.now()}.${blob.type.includes('png')?'png':'webp'}`; link.hidden=false; }
    if (status) status.textContent = 'تصویر با FLUX.1 Schnell تولید شد و آماده ذخیره است.';
  } catch (e) { if (status) status.textContent=e.message || 'تولید تصویر ناموفق بود.'; }
  finally { button.disabled=false; }
}, true);
})();
