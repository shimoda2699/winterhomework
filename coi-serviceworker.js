/* GitHub Pages で SharedArrayBuffer を使えるようにするサービスワーカー
   （ページに Cross-Origin-Opener-Policy / Cross-Origin-Embedder-Policy を付ける）
   これがあると、ゲームの途中で input() の入力を画面から受け取れる */
if(typeof window==='undefined'){
  const coep=/Chrome|Chromium|Edg\//.test(self.navigator.userAgent)?'credentialless':'require-corp';
  self.addEventListener('install',()=>self.skipWaiting());
  self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
  self.addEventListener('fetch',e=>{
    const r=e.request;
    if(r.cache==='only-if-cached'&&r.mode!=='same-origin')return;
    e.respondWith(fetch(r).then(res=>{
      if(res.status===0)return res;
      const h=new Headers(res.headers);
      h.set('Cross-Origin-Embedder-Policy',coep);
      h.set('Cross-Origin-Opener-Policy','same-origin');
      if(coep==='require-corp')h.set('Cross-Origin-Resource-Policy','cross-origin');
      return new Response(res.body,{status:res.status,statusText:res.statusText,headers:h});
    }).catch(err=>{console.error(err);return Response.error()}));
  });
}else{
  (()=>{
    if(window.crossOriginIsolated||!window.isSecureContext||!('serviceWorker' in navigator))return;
    const KEY='coiReloadedOnce';
    const reload=()=>{if(!sessionStorage.getItem(KEY)){sessionStorage.setItem(KEY,'1');location.reload()}};
    navigator.serviceWorker.register(document.currentScript.src).then(reg=>{
      if(reg.active&&!navigator.serviceWorker.controller)reload();
      reg.addEventListener('updatefound',()=>{const w=reg.installing;if(w)w.addEventListener('statechange',()=>{if(w.state==='activated')reload()})});
      if(navigator.serviceWorker.controller&&!window.crossOriginIsolated)console.warn('crossOriginIsolated にできませんでした');
    }).catch(e=>console.warn('サービスワーカーを登録できませんでした',e));
  })();
}
