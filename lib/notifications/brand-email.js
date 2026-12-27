export function brandedEmail(text,html) {
  const escaped=String(text).replace(/[&<>"']/g,char=>({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;",
  })[char]);
  const body=html || '<div style="white-space:pre-wrap">'+escaped+'</div>';
  return '<!doctype html><html lang="hy"><body style="margin:0;color:#1B1530;background:#F3F0FF;font-family:Arial,sans-serif">'+
    '<div style="max-width:600px;margin:auto;padding:28px 24px">'+
    '<a href="https://siteon.am" style="display:inline-block;margin-bottom:20px">'+
    '<picture><source type="image/svg+xml" srcset="https://siteon.am/brand/siteon-logo-light.svg">'+
    '<img src="https://siteon.am/brand/siteon-logo-light.png" alt="siteon.am" width="164" height="32" style="display:block;border:0"></picture>'+
    '</a>'+body+'</div></body></html>';
}
