{
const $=id=>document.getElementById(id);
const esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const toast=m=>{const t=$('toast');t.textContent=m;t.classList.add('on');clearTimeout(t._h);t._h=setTimeout(()=>t.classList.remove('on'),2400)};
const store={get(k){try{return localStorage.getItem(k)}catch(e){return null}},set(k,v){try{localStorage.setItem(k,v)}catch(e){}}};
const KEY='game_design_v1';
const NUM='①②③④⑤⑥⑦⑧⑨⑩';

/* ---------- 状態 ---------- */
let st={type:'',ans:{},others:[{n:'',v:''}],desc:'',cls:'',sg:'',sc:'',sn:'',sname:'',code:'',chk:[],memo:'',impress:'',runs:0,okRuns:0,ana:{},anote:''};
try{const s=JSON.parse(store.get(KEY)||'null');if(s)st=Object.assign(st,s)}catch(e){}
const save=()=>store.set(KEY,JSON.stringify(st));

/* ---------- タブ ---------- */
const tabs=[['t1','p1'],['t2','p2'],['t3','p3'],['t4','p4']].map(([t,p])=>[$(t),$(p)]);
function show(i){tabs.forEach(([t,p],j)=>{t.setAttribute('aria-selected',i===j);p.hidden=i!==j});store.set('game_tab',i);if(i===2)viewer();if(i===3)summary()}
tabs.forEach(([t],i)=>t.addEventListener('click',()=>show(i)));

/* ---------- 設計シート ---------- */
const typeOf=k=>TYPES.find(t=>t.k===k);
$('types').innerHTML=TYPES.map(t=>`<label><input type="radio" name="gtype" value="${t.k}"><span><b>${esc(t.n)}</b><small>${esc(t.ex)}</small></span></label>`).join('');
const OTH='その他';
/* ---------- このアプリの画像と音 ---------- */
const IMGS={};for(const g of ['img','bg'])for(const [n,a] of Object.entries(ASSETS[g])){const im=new Image();im.src=a.u;IMGS[n]=im}
function galleryHTML(addable){
  const im=(n,a)=>`<button type="button" class="gi" ${addable?`data-add="${esc(n)}（${esc(a.d)}）"`:`data-copy="${esc(n)}"`} title="${esc(a.d)}"><img src="${a.u}" alt=""><b>${esc(n)}</b><small>${esc(a.d)}</small></button>`;
  const sn=(n,a)=>`<div class="gs"><button type="button" class="play" data-snd="${esc(n)}" aria-label="${esc(n)} を鳴らす">▶</button><span><b>${esc(n)}</b><small>${esc(a.d)}</small></span>${addable?`<button type="button" class="gadd" data-add="${esc(n)}（${esc(a.d)}）">追加</button>`:`<button type="button" class="gadd" data-copy="${esc(n)}">名前をコピー</button>`}</div>`;
  return `<details class="gal"><summary>このアプリで使える画像と音を見る${addable?'（クリックで追加）':''}</summary>
  <p class="hint">${addable?'画像をクリックすると、上の欄に名前が追加されます。▶ で音を聞けます。':'画像をクリックすると、名前をコピーできます。turtle の形は <code>screen.register_shape("tako.gif")</code> のあと <code>t.shape("tako.gif")</code>、背景は <code>screen.bgpic("bg_sora.gif")</code>、音は <code>import sound</code> のあと <code>sound.play("coin")</code> で使えます。'}</p>
  <h4>キャラクター・もの・マス（turtle の形として使う）</h4><div class="gimgs">${Object.entries(ASSETS.img).map(([n,a])=>im(n,a)).join('')}</div>
  <h4>背景（画面全体）</h4><div class="gimgs bgs">${Object.entries(ASSETS.bg).map(([n,a])=>im(n,a)).join('')}</div>
  <h4>効果音・BGM（画面で遊ぶゲームでも、文字のゲームでも使える）</h4><div class="gsnds">${Object.entries(ASSETS.snd).map(([n,a])=>sn(n,a)).join('')}</div></details>`;
}
document.addEventListener('click',e=>{
  const p=e.target.closest('[data-snd]');if(p){ensureAudio();sndCmd('play',p.dataset.snd,0.8);return}
  const a=e.target.closest('[data-add]');if(a){const ta=$('c_assets');if(!ta)return;const v=a.dataset.add,name=v.split('（')[0];
    if(!ta.value.includes(name)){ta.value+=(ta.value.trim()?'、':'')+v;ta.dispatchEvent(new Event('input',{bubbles:true}))}toast(name+' を追加しました');return}
  const c=e.target.closest('[data-copy]');if(c){copyText(c.dataset.copy).then(ok=>toast(ok?c.dataset.copy+' をコピーしました':'コピーできませんでした'))}
});
/* 音 */
let actx=null,bgmSrc=null;const bufs={};
function ensureAudio(){try{if(!actx)actx=new (window.AudioContext||window.webkitAudioContext)();if(actx.state==='suspended')actx.resume()}catch(e){}}
function b64buf(u){const b=atob(u.split(',')[1]);const a=new Uint8Array(b.length);for(let i=0;i<b.length;i++)a[i]=b.charCodeAt(i);return a.buffer}
async function getBuf(n){if(!bufs[n])bufs[n]=actx.decodeAudioData(b64buf(ASSETS.snd[n].u));return bufs[n]}
function stopBgm(){try{if(bgmSrc)bgmSrc.stop()}catch(e){}bgmSrc=null}
async function sndCmd(a,n,v){if(!actx)ensureAudio();if(!actx)return;
  if(a==='stop_bgm'||a==='stop'){stopBgm();return}
  if(!ASSETS.snd[n])return;
  try{const buf=await getBuf(n);const src=actx.createBufferSource();src.buffer=buf;const g=actx.createGain();g.gain.value=Math.max(0,Math.min(1,v));src.connect(g).connect(actx.destination);
    if(a==='bgm'){stopBgm();src.loop=true;bgmSrc=src}src.start()}catch(e){}}
const itemMap={};
function itemHTML(prefix,it,i){
  const id=prefix+it.k,hid='h_'+id;itemMap[id]=it;
  const hint=(it.h||it.ex)?`<button type="button" class="hbtn" aria-expanded="false" aria-controls="${hid}">？ ヒント</button>`:'';
  const hn=(it.h||it.ex)?`<div class="hn" id="${hid}" hidden>${it.h?`<p>${esc(it.h)}</p>`:''}${it.ex?`<p class="ex">例：${esc(it.ex)}</p>`:''}</div>`:'';
  let f;
  if(it.t==='radio'||it.t==='multi'){
    const ty=it.t==='radio'?'radio':'checkbox';
    f=`<div class="opts choice" role="${ty==='radio'?'radiogroup':'group'}" aria-label="${esc(it.l)}">${it.o.map(o=>`<label><input type="${ty}" name="${id}" value="${esc(o)}">${esc(o)}</label>`).join('')}${it.fixed?'':`<label class="oth"><input type="${ty}" name="${id}" value="${OTH}">${OTH}<input class="othtxt" data-other="${id}" aria-label="${esc(it.l)}：その他の内容"></label>`}</div>`;
    if(it.t==='multi')f=`<p class="sub">いくつでも選べます</p>`+f;
    if(!it.fixed)f+=`<div class="det"><label for="d_${id}">くわしく<small>（任意・書くとAIに伝わります）</small></label><input id="d_${id}" data-detail="${id}"></div>`;
  }
  else if(it.t==='text')f=`<input id="${id}" name="${id}" aria-label="${esc(it.l)}">`;
  else f=`<textarea id="${id}" name="${id}" rows="2" aria-label="${esc(it.l)}"></textarea>`;
  if(it.gallery)f+=galleryHTML(true);
  return `<div class="item" data-k="${id}"><div class="lab"><span class="no">${NUM[i]||''}</span>${esc(it.l)}${it.optional?'<small class="opt">（なくてもよい）</small>':''}${hint}</div>${hn}${f}</div>`;
}
$('common').innerHTML=COMMON.map((it,i)=>itemHTML('c_',it,i)).join('');
function renderType(){
  const t=typeOf(st.type);$('afterType').hidden=!t;if(!t)return;
  $('typeHead').textContent='3. 決めるべきこと（'+t.n+'）';
  $('typeItems').innerHTML=t.items.map((it,i)=>itemHTML('t_'+t.k+'_',it,i)).join('');
  fillAnswers($('typeItems'));
}
function A(k){const it=itemMap[k];let a=st.ans[k];
  if(it&&(it.t==='radio'||it.t==='multi')){if(a==null||typeof a!=='object'){const v=(a||'').trim();a=!v?{s:[],o:'',d:''}:it.o.includes(v)?{s:[v],o:'',d:''}:{s:it.fixed?[]:[OTH],o:it.fixed?'':v,d:''};st.ans[k]=a}a.s=a.s||[];a.o=a.o||'';a.d=a.d||''}
  return a}
function fillAnswers(root){
  root.querySelectorAll('.item').forEach(d=>{const k=d.dataset.k,it=itemMap[k];if(!it)return;
    if(it.t==='radio'||it.t==='multi'){const a=A(k);d.querySelectorAll(`input[name="${k}"]`).forEach(c=>c.checked=a.s.includes(c.value));
      const o=d.querySelector('.othtxt');if(o)o.value=a.o;const de=d.querySelector('[data-detail]');if(de)de.value=a.d}
    else{const el=d.querySelector(`[name="${k}"]`);if(el)el.value=st.ans[k]||''}});
  marks();
}
function renderOthers(){
  $('others').innerHTML=`<div class="olab" aria-hidden="true"><span>設定の名前</span><span>決めた内容</span><span></span></div>`+st.others.map((o,i)=>`<div class="orow" data-i="${i}">
    <input aria-label="その他の設定 ${i+1} の名前" data-f="n" value="${esc(o.n)}">
    <textarea rows="2" aria-label="その他の設定 ${i+1} の決めた内容" data-f="v">${esc(o.v)}</textarea>
    <button type="button" class="del" aria-label="その他の設定 ${i+1} を消す">消す</button></div>`).join('');
}
$('others').addEventListener('input',e=>{const r=e.target.closest('.orow');if(!r)return;st.others[r.dataset.i][e.target.dataset.f]=e.target.value;update()});
$('others').addEventListener('click',e=>{const b=e.target.closest('.del');if(!b)return;const i=+b.closest('.orow').dataset.i;st.others.splice(i,1);if(!st.others.length)st.others.push({n:'',v:''});renderOthers();update()});
$('addOther').addEventListener('click',()=>{st.others.push({n:'',v:''});renderOthers();const r=$('others').querySelectorAll('.orow');r[r.length-1].querySelector('input').focus();update()});

$('design').addEventListener('input',onForm);$('design').addEventListener('change',onForm);
function onForm(e){
  const el=e.target;if(el.closest('.orow'))return;
  if(el.dataset.other){const k=el.dataset.other,a=A(k);a.o=el.value;
    if(el.value.trim()){const c=$('design').querySelector(`input[name="${k}"][value="${OTH}"]`);if(c&&!c.checked){c.checked=true;if(c.type==='radio')$('design').querySelectorAll(`input[name="${k}"]`).forEach(r=>{if(r!==c)r.checked=false})}}
    a.s=[...$('design').querySelectorAll(`input[name="${k}"]:checked`)].map(c=>c.value)}
  else if(el.dataset.detail)A(el.dataset.detail).d=el.value;
  else if(!el.name)return;
  else if(el.name==='gtype'){st.type=el.value;renderType()}
  else if(['desc','sg','sc','sn','sname'].includes(el.name)){st[el.name]=el.value;fnameShow()}
  else if(itemMap[el.name]&&(el.type==='radio'||el.type==='checkbox'))A(el.name).s=[...$('design').querySelectorAll(`input[name="${el.name}"]:checked`)].map(c=>c.value);
  else st.ans[el.name]=el.value;
  edited=false;update();
}
document.addEventListener('click',e=>{const b=e.target.closest('.hbtn');if(!b)return;const h=$(b.getAttribute('aria-controls'));const o=b.getAttribute('aria-expanded')!=='true';b.setAttribute('aria-expanded',o);h.hidden=!o});

/* ---------- 必須項目とプロンプト ---------- */
function val(k){const a=st.ans[k];if(a==null)return '';if(typeof a==='string')return a.trim();
  const sel=(a.s||[]).map(x=>x===OTH?(a.o||'').trim():x).filter(Boolean);let r=sel.join('、');const d=(a.d||'').trim();
  if(d)r=r?r+'（くわしく：'+d+'）':d;return r}
function items(){const t=typeOf(st.type);return t?[...COMMON.map(it=>['c_'+it.k,it]),...t.items.map(it=>['t_'+t.k+'_'+it.k,it])]:[]}
const othersFilled=()=>st.others.filter(o=>o.n.trim()&&o.v.trim());
function missing(){
  const m=[];if(!st.type)return ['ゲームの種類'];
  items().forEach(([k,it])=>{if(!it.optional&&!val(k))m.push(it.l)});
  if(!othersFilled().length)m.push('その他の設定（1つ以上）');
  if(!st.desc.trim())m.push('どんなゲームか');
  return m;
}
function marks(){document.querySelectorAll('.item').forEach(d=>d.classList.toggle('done',!!val(d.dataset.k)))}
function build(){
  const t=typeOf(st.type);if(!t)return '';
  const filled=items().filter(([k])=>val(k));
  if(!filled.length&&!othersFilled().length&&!st.desc.trim())return '';
  const L=[];
  L.push('高校「情報Ⅰ」の冬休みの課題で、「モデル化とシミュレーション」の学習をいかして、自分で設計したゲームを Python で作る活動をしています。この課題では、先生の指示により、プログラムを生成AIに作ってもらうことが認められています。生徒が取り組むのは、ゲームのルール（モデル）を設計することと、AIが作ったプログラムが設計どおりに動くかを、実際に遊んで確かめることです。');
  L.push('','次の設計にしたがって、そのまま実行できる Python プログラムの全文を書いてください。');
  L.push('','【ゲームの種類】',t.n+'（'+t.ex+'）');
  const name=val('c_name');if(name)L.push('','【ゲームの名前】',name);
  const ds=filled.filter(([k])=>k!=='c_name');
  if(ds.length){L.push('','【決めたこと】');ds.forEach(([k,it])=>L.push('- '+it.l+'：'+val(k)))}
  const o=othersFilled();if(o.length){L.push('','【その他の設定】');o.forEach(x=>L.push('- '+x.n.trim()+'：'+x.v.trim()))}
  if(st.desc.trim())L.push('','【このゲームについて】',st.desc.trim());
  const gui=val('c_ui').startsWith('画面');
  const tail=['- 盤面の大きさや数値など、あとで変えたくなる値は、プログラムの先頭に大文字の変数（定数）でまとめ、日本語のコメントを付けてください',
  '- 乱数を使う場合は、先頭に TANE = None を置き、None 以外の数にすると毎回同じ結果になるようにしてください（動作を確かめるため）',
  '- 処理ごとに関数に分け、日本語のコメントを付けてください',
  '- 1つのファイルにまとめ、コードの全文を1つのコードブロックで書いてください。説明はコードのあとに短く書いてください'];
  if(!gui){
  L.push('','【プログラムの条件（必ず守ってください）】',
  '- ブラウザの中で動く Python（Pyodide）で実行します。Python の標準ライブラリだけを使ってください（pygame・tkinter・curses・keyboard などは使えません）',
  '- 文字だけで遊ぶゲームにしてください。表示は print()、プレイヤーの入力は input() を使います',
  '- キーを押した瞬間に反応する操作や、時間がたつと自動で進む動き（リアルタイム）は使わず、1回ずつ入力して進む形にしてください',
  '- 画面を消す命令（os.system("cls") など）や、文字に色を付ける命令は使わないでください',
  '- 盤面やカードを表示するときは、列がずれないように、全角と半角の文字を混ぜずに表示してください',
  '- 最初に、ゲームの名前と遊び方を表示してください',
  '- プレイヤーがまちがった入力をしても止まらないように、もう一度入力させてください',
  '- ゲームは必ず終わるようにしてください。終わったら結果を表示し、「もう一度遊ぶか」を聞いてください',...tail);
  }else{
  L.push('','【プログラムの条件（必ず守ってください）】',
  '- ブラウザの中で動く Python（Pyodide）で実行します。Python の標準ライブラリと turtle（タートルグラフィックス）を使って、画面で遊ぶゲームにしてください（pygame・tkinter は使えません）',
  '- 操作はクリックかキーで行ってください。input() は使わないでください（名前などを聞くときは screen.textinput() を使います）',
  '- 最初に、ゲームの名前と遊び方をゲーム画面に表示してください',
  '- 決められた場所以外をクリックしたり、関係ないキーを押したりしても止まらないようにしてください',
  '- ゲームは必ず終わるようにしてください。終わったら結果を画面に表示し、クリックやキー（たとえば r キー）でもう一度遊べるようにしてください',...tail);
  L.push('','【turtle についての注意（この環境の turtle は、ブラウザ用に作られたものです）】',
  '- 使えるもの：Turtle の動き（forward・left・goto・setheading・circle など）、ペン（penup・pendown・pensize・color・begin_fill・end_fill）、dot・stamp・write・clear、shape（"classic" "arrow" "turtle" "circle" "square" "triangle"）・shapesize・hideturtle',
  '- Screen で使えるもの：setup・bgcolor・title・tracer・update・onscreenclick・onkey・onkeypress・onkeyrelease・listen・ontimer・mainloop・textinput・numinput・register_shape（多角形のみ）',
  '- 画像ファイル（gif）は使えません。図形と、write で書く絵文字（🎲 🐙 💣 🚩 など）で表してください',
  '- キーの名前は "Up" "Down" "Left" "Right" "space" "Return" "a" のように書いてください',
  '- 画面を書きかえるときは、screen.tracer(0) にしておき、かき終わったら screen.update() を呼んでください',
  '- 時間で動き続けるゲームは、screen.ontimer() で次の動きを予約する形で作ってください（while True のくり返しで作る場合は、くり返しの中で screen.update() と time.sleep(0.03) 以上を入れてください）',
  '- 文字の表示は write を使い、書きかえるときは、その文字を書いたタートルの clear() で消してから書いてください',
  '- プログラムの最後で screen.mainloop() を呼んでください');
  }
  const nm=o=>Object.entries(o).map(([n,a])=>n+'（'+a.d+'）').join('、');
  if(gui){L.push('','【この環境で使える画像（ファイルを用意しなくても、名前だけで使えます）】',
   '- 使い方：screen.register_shape("tako.gif") と登録してから、タートルに t.shape("tako.gif") を設定します。画像は回転しません。大きさは約48ピクセル四方で、t.shapesize(2) とすると2倍になります',
   '- キャラクター・もの・マス：'+nm(ASSETS.img),
   '- 背景（画面全体）：screen.bgpic("bg_sora.gif") のように使います。'+nm(ASSETS.bg),
   '- ここにない画像ファイルは使えません')}
  L.push('','【この環境で使える音】',
   '- import sound と書いて使います。sound.play("coin") で効果音を1回鳴らし、sound.bgm("bgm_genki") でBGMをくり返し流し、sound.stop_bgm() でBGMを止めます',
   '- 効果音・BGM：'+nm(ASSETS.snd),
   '- ここにない音のファイルや、winsound・playsound などは使えません');
  return L.join('\n');
}
let edited=false;
function update(){
  const req=st.type?items().filter(([,it])=>!it.optional).length+3:1;const m=missing();const done=req-m.length;
  $('mtxt').textContent=`必須の項目 ${done} / ${req}`;$('mbar').style.width=(done/req*100)+'%';
  const p=build();if(!edited)$('prompt').value=p;
  const el=$('missing');el.hidden=!p||!m.length;el.textContent=m.length?'まだ決めていない項目：'+m.join('、'):'';
  marks();save();
}
$('prompt').addEventListener('input',()=>{edited=true});
async function copyText(t){try{await navigator.clipboard.writeText(t);return true}catch(e){const a=document.createElement('textarea');a.value=t;document.body.appendChild(a);a.select();let ok=false;try{ok=document.execCommand('copy')}catch(_){}a.remove();return ok}}
$('copy').addEventListener('click',async()=>{if(!$('prompt').value){toast('まだ何も決めていません');return}toast(await copyText($('prompt').value)?'コピーしました。Copilot や ChatGPT に貼り付けて送ろう':'コピーできませんでした')});
$('copyFollow').addEventListener('click',async()=>toast(await copyText($('followup').value)?'コピーしました。続けて送ろう':'コピーできませんでした'));
['openM365','openWeb','openGPT'].forEach(id=>$(id).addEventListener('click',()=>{if($('prompt').value)copyText($('prompt').value).then(ok=>toast(ok?'コピーしました。開いた画面に貼り付けて送ろう':'コピーできませんでした'))}));
$('reset').addEventListener('click',()=>{const b=$('reset');if(!b.dataset.c){b.dataset.c=1;b.textContent='もう一度押すと、設計シートが消えます';setTimeout(()=>{delete b.dataset.c;b.textContent='すべて消す'},3000);return}
  delete b.dataset.c;b.textContent='すべて消す';Object.assign(st,{type:'',ans:{},others:[{n:'',v:''}],desc:''});loadForm();toast('設計シートを消しました')});

function loadForm(){
  $('design').querySelectorAll('input[name=gtype]').forEach(r=>r.checked=r.value===st.type);
  $('sg').value=st.sg||'';$('sc').value=st.sc||'';$('sn').value=st.sn||'';$('sname').value=st.sname||'';$('desc').value=st.desc||'';
  $('common').querySelectorAll('input,textarea').forEach(el=>{(el.type==='radio'||el.type==='checkbox')?el.checked=false:el.value=''});
  fillAnswers($('common'));renderType();renderOthers();edited=false;update();
  $('code').value=st.code||'';lines();
  document.querySelectorAll('input[name=chk]').forEach(c=>c.checked=st.chk.includes(c.value));
  $('memo').value=st.memo||'';$('impress').value=st.impress||'';renderAna();$('anote').value=st.anote||'';
}

/* ---------- ② Python ---------- */
const out=$('out');
function print(s,cls){const sp=document.createElement('span');if(cls)sp.className=cls;sp.textContent=s;out.appendChild(sp);
  if(out.childNodes.length>4000)for(let i=0;i<1000;i++)out.removeChild(out.firstChild);out.scrollTop=out.scrollHeight}
function setStat(c,t){$('dot').className='dot '+c;$('stat').textContent=t}
const live=typeof SharedArrayBuffer!=='undefined'&&self.crossOriginIsolated;
const sab=live?new SharedArrayBuffer(32+16384+1024+4096):null;const i32=sab?new Int32Array(sab,0,8):null;const u8=sab?new Uint8Array(sab,32,16384):null;const kb=sab?new Uint8Array(sab,32+16384,1024):null;const evb=sab?new Uint8Array(sab,32+16384+1024,4096):null;
$('fallback').hidden=live;
let worker=null,ready=false,busy=false,lastErr='',longT;
function startWorker(){
  ready=false;$('run').disabled=true;setStat('busy','Python を準備しています…（初回は少し時間がかかります）');
  try{worker=new Worker(typeof WORKER_SRC!=='undefined'?URL.createObjectURL(new Blob([WORKER_SRC],{type:'text/javascript'})):'py-worker.js?v=20261231c')}catch(e){setStat('','Python を起動できませんでした。Web サーバー（GitHub Pages など）で開いてください：'+e.message);return}
  worker.onmessage=({data:d})=>{
    if(d.t==='ready'){ready=true;$('run').disabled=false;setStat('ok','準備OK（Python '+d.v.replace(/^0\./,'Pyodide 0.')+'）')}
    else if(d.t==='out')print(d.s);
    else if(d.t==='err')print(d.s,'e');
    else if(d.t==='echo')print(d.s+'\n','u');
    else if(d.t==='draw')draw(d.s);
    else if(d.t==='tdraw')tApply(d.s);
    else if(d.t==='snd')sndCmd(d.a,d.n,d.v);
    else if(d.t==='wait'){if(!scr)usePage();waitKind=d.kind;const m=d.kind==='click'?'ゲーム画面をクリックしてください':'ゲーム画面でキーを押してください';scrMsg(m);setStat('busy',m);clearTimeout(longT)}
    else if(d.t==='input'){$('inrow').hidden=false;$('inbox').value='';$('inbox').focus();setStat('busy','入力を待っています');clearTimeout(longT)}
    else if(d.t==='error'){lastErr=cleanErr(d.s);print(lastErr+'\n','e');showTip(d.s);$('errBtns').hidden=false}
    else if(d.t==='done'){busy=false;waitKind=null;stopBgm();scrMsg('ゲームが終わりました');$('inrow').hidden=true;$('run').disabled=false;$('stop').disabled=true;clearTimeout(longT);
      st.runs++;if(!d.err)st.okRuns++;save();
      print('\n'+(d.err?'■ エラーで止まりました':'■ プログラムが終わりました')+'\n','s');setStat('ok',d.err?'エラーで止まりました':'実行が終わりました')}
    else if(d.t==='analysis')showAnalysis(d.s);
    else if(d.t==='fatal'){setStat('','Python を読み込めませんでした。ネットワークを確かめて、ページを読み込み直してください');print(d.s,'e')}
  };
  worker.postMessage({t:'init',sab,assets:{img:Object.keys(ASSETS.img),bg:Object.keys(ASSETS.bg),snd:Object.keys(ASSETS.snd)}});
}
function answer(s){let b=new TextEncoder().encode(s);if(b.length>16000)b=b.slice(0,16000);u8.set(b);Atomics.store(i32,1,b.length);Atomics.store(i32,0,1);Atomics.notify(i32,0);return new TextDecoder().decode(b)}
$('inrow').addEventListener('submit',e=>{e.preventDefault();if(!busy||$('inrow').hidden)return;
  print(answer($('inbox').value)+'\n','u');$('inrow').hidden=true;setStat('busy','実行中…')});

/* ---------- ゲーム画面（screen モジュール） ---------- */
let scr=null,waitKind=null;const keys=new Set();
const FONT='"BIZ UDPGothic","Hiragino Sans","Yu Gothic","Noto Sans JP",sans-serif';
const usesScreen=c=>/^\s*(import\s+(screen|turtle)\b|from\s+(screen|turtle)\s+import)/m.test(c);
function scrMsg(t){if(scr&&scr.msg)scr.msg.textContent=t}
function writeKeys(){if(!kb)return;const b=new TextEncoder().encode([...keys].join('\t')).slice(0,1000);kb.set(b);Atomics.store(i32,3,b.length)}
const keyName=e=>e.key===' '?'space':e.key;
function bindScr(cv,win,keyTarget){
  if(cv._bound)return;cv._bound=true;
  cv.addEventListener('click',e=>{const r=cv.getBoundingClientRect();const x=(e.clientX-r.left)*cv.width/r.width,y=(e.clientY-r.top)*cv.height/r.height;cv.focus();
    if(T.on)evPush('c\t'+(x-cv.width/2).toFixed(1)+'\t'+(cv.height/2-y).toFixed(1)+'\t1');
    if(waitKind==='click'){waitKind=null;answer(Math.round(x)+','+Math.round(y));scrMsg('');setStat('busy','実行中…')}});
  cv.addEventListener('contextmenu',e=>{if(!T.on)return;e.preventDefault();const r=cv.getBoundingClientRect();const x=(e.clientX-r.left)*cv.width/r.width,y=(e.clientY-r.top)*cv.height/r.height;evPush('c\t'+(x-cv.width/2).toFixed(1)+'\t'+(cv.height/2-y).toFixed(1)+'\t3')});
  keyTarget.addEventListener('keydown',e=>{const k=keyName(e);if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','space'].includes(k))e.preventDefault();
    if(!e.repeat){keys.add(k);writeKeys()}
    if(T.on)evPush('k\t'+tkKey(e));
    if(waitKind==='key'){waitKind=null;answer(k);scrMsg('');setStat('busy','実行中…')}});
  keyTarget.addEventListener('keyup',e=>{keys.delete(keyName(e));writeKeys();if(T.on)evPush('u\t'+tkKey(e))});
  win.addEventListener('blur',()=>{keys.clear();writeKeys()});
}
function usePage(){$('scrWrap').hidden=false;const cv=$('scr');scr={cv,ctx:cv.getContext('2d'),doc:document,msg:null};bindScr(cv,window,cv);return scr}
function useTab(){
  let w=null;try{w=window.open('','game_screen_tab','width=940,height=660')}catch(e){}
  if(!w)return null;
  try{if(!w.document.getElementById('cv')){w.document.open();w.document.write('<!DOCTYPE html><html lang="ja"><head><meta charset="utf-8"><title>ゲーム画面</title><style>html,body{margin:0;height:100%;background:#1e2430}body{display:flex;align-items:center;justify-content:center}canvas{max-width:100vw;max-height:calc(100vh - 34px);background:#fff;outline:none}#msg{position:fixed;left:0;right:0;bottom:0;height:34px;line-height:34px;color:#fff;font:15px sans-serif;text-align:center;background:#0f1720}</style></head><body><canvas id="cv" tabindex="0" width="800" height="500"></canvas><div id="msg"></div></body></html>');w.document.close()}
    const cv=w.document.getElementById('cv');scr={cv,ctx:cv.getContext('2d'),doc:w.document,msg:w.document.getElementById('msg'),win:w};bindScr(cv,w,w);w.focus();return scr}catch(e){return null}
}
function prepScreen(code){
  scr=null;waitKind=null;keys.clear();writeKeys();tReset();if(i32){Atomics.store(i32,5,0);Atomics.store(i32,6,0)}
  if(!usesScreen(code)){$('scrWrap').hidden=true;return}
  const mode=(document.querySelector('input[name=scrmode]:checked')||{}).value;
  if(mode==='tab'&&useTab()){$('scrWrap').hidden=true;return}
  if(mode==='tab')toast('別のタブを開けなかったので、このページの中に表示します');
  usePage();
}
/* ---------- turtle の表示 ---------- */
const TKMAP={ArrowUp:'Up',ArrowDown:'Down',ArrowLeft:'Left',ArrowRight:'Right',' ':'space',Enter:'Return',Escape:'Escape',Backspace:'BackSpace',Tab:'Tab',Shift:'Shift_L',Control:'Control_L',Alt:'Alt_L',Delete:'Delete'};
const tkKey=e=>TKMAP[e.key]||e.key;
function evPush(line){if(!i32||!busy)return;const b=new TextEncoder().encode(line+'\n');while(Atomics.compareExchange(i32,6,0,1)!==0){}
  const n=Atomics.load(i32,5);if(n+b.length<=4096){evb.set(b,n);Atomics.store(i32,5,n+b.length)}Atomics.store(i32,6,0);Atomics.add(i32,7,1);Atomics.notify(i32,7)}
const T={on:false,w:800,h:600,bg:'white',items:[],sp:new Map(),marks:{},shapes:{},raf:0};
const circ=[];for(let i=0;i<24;i++){const a=i/24*Math.PI*2;circ.push([10*Math.cos(a),10*Math.sin(a)])}
const SHAPES={classic:[[0,0],[-5,-9],[0,-7],[5,-9]],arrow:[[-10,0],[10,0],[0,10]],circle:circ,square:[[10,-10],[10,10],[-10,10],[-10,-10]],triangle:[[10,-5.77],[0,11.55],[-10,-5.77]],
 turtle:[[0,16],[-2,14],[-1,10],[-4,7],[-7,9],[-9,8],[-6,5],[-7,1],[-5,-3],[-8,-6],[-6,-8],[-4,-5],[0,-7],[4,-5],[6,-8],[8,-6],[5,-3],[7,1],[6,5],[9,8],[7,9],[4,7],[1,10],[2,14]],blank:[]};
function tReset(){T.on=false;T.items=[];T.sp.clear();T.marks={};T.shapes={};T.bg='white';T.bgpic=''}
function tApply(json){
  if(!scr)usePage();let cmds;try{cmds=JSON.parse(json)}catch(e){return}
  if(!T.on){T.on=true;T.w=800;T.h=600}
  for(const c of cmds){const k=c[0];
    if(k==='SETUP'||k==='SIZE'){T.w=c[1];T.h=c[2];if(k==='SETUP')try{scr.doc.title=c[3]}catch(e){}}
    else if(k==='BG')T.bg=c[1];
    else if(k==='BGP')T.bgpic=c[1];
    else if(k==='TI'){try{scr.doc.title=c[1]}catch(e){}}
    else if(k==='S')T.sp.set(c[1],{x:c[2],y:c[3],h:c[4],shape:c[5],pc:c[6],fc:c[7],sw:c[8],sl:c[9],v:c[10]});
    else if(k==='M')T.marks[c[1]]=T.items.length;
    else if(k==='F'){const at=Math.min(T.marks[c[1]]??T.items.length,T.items.length);T.items.splice(at,0,{o:c[1],k:'F',pts:c[2],fc:c[3]})}
    else if(k==='CL'){T.items=T.items.filter(i=>i.o!==c[1]||i.k==='ST')}
    else if(k==='CS'){T.items=T.items.filter(i=>i.sid!==c[1])}
    else if(k==='CSA'){T.items=T.items.filter(i=>!(i.k==='ST'&&i.o===c[1]))}
    else if(k==='CA'){T.items=[];T.sp.clear()}
    else if(k==='SH')T.shapes[c[1]]=c[2];
    else if(k==='ST')T.items.push({o:c[1],sid:c[2],k:'ST',s:{x:c[3],y:c[4],h:c[5],shape:c[6],pc:c[7],fc:c[8],sw:c[9],sl:c[10]}});
    else T.items.push({o:c[1],k,a:c.slice(2)});
  }
  if(T.items.length>30000)T.items.splice(0,T.items.length-30000);
  const win=scr.win||window;if(!T.raf)T.raf=win.requestAnimationFrame(tRender);
}
function tShape(ctx,s){
  const im=IMGS[s.shape];if(im&&ASSETS.img[s.shape]){if(im.complete&&im.naturalWidth){const w=48*(s.sl||1),h=48*(s.sw||1);ctx.drawImage(im,s.x-w/2,-s.y-h/2,w,h)}return}
  const pts=T.shapes[s.shape]||SHAPES[s.shape]||SHAPES.classic;if(!pts.length)return;
  const r=(s.h-90)*Math.PI/180,co=Math.cos(r),si=Math.sin(r);ctx.beginPath();
  pts.forEach(([px,py],i)=>{px*=s.sw;py*=s.sl;const x=s.x+px*co-py*si,y=s.y+px*si+py*co;i?ctx.lineTo(x,-y):ctx.moveTo(x,-y)});
  ctx.closePath();ctx.fillStyle=s.fc;ctx.fill();ctx.strokeStyle=s.pc;ctx.lineWidth=1;ctx.stroke();
}
function tRender(){
  T.raf=0;if(!scr)return;const {cv,ctx}=scr;
  if(cv.width!==T.w||cv.height!==T.h){cv.width=T.w;cv.height=T.h}
  ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle=T.bg;ctx.fillRect(0,0,cv.width,cv.height);
  const bp=T.bgpic&&IMGS[T.bgpic];if(bp&&bp.complete&&bp.naturalWidth)ctx.drawImage(bp,0,0,cv.width,cv.height);
  ctx.setTransform(1,0,0,1,cv.width/2,cv.height/2);ctx.lineCap='round';ctx.lineJoin='round';
  for(const it of T.items){const a=it.a;
    if(it.k==='L'){ctx.beginPath();ctx.moveTo(a[0],-a[1]);ctx.lineTo(a[2],-a[3]);ctx.strokeStyle=a[4];ctx.lineWidth=a[5];ctx.stroke()}
    else if(it.k==='F'){ctx.beginPath();it.pts.forEach(([x,y],i)=>i?ctx.lineTo(x,-y):ctx.moveTo(x,-y));ctx.closePath();ctx.fillStyle=it.fc;ctx.fill()}
    else if(it.k==='D'){ctx.beginPath();ctx.arc(a[0],-a[1],Math.max(0.5,a[2]/2),0,Math.PI*2);ctx.fillStyle=a[3];ctx.fill()}
    else if(it.k==='W'){const [x,y,t,al,fam,size,sty,col]=a;ctx.font=`${/italic/.test(sty)?'italic ':''}${/bold/.test(sty)?'bold ':''}${Math.round(size*1.33)}px ${fam?'"'+fam+'",':''}${FONT}`;ctx.fillStyle=col;ctx.textAlign=al==='center'?'center':al==='right'?'right':'left';ctx.textBaseline='alphabetic';String(t).split('\n').forEach((ln,i,arr)=>ctx.fillText(ln,x,-y-(arr.length-1-i)*size*1.6))}
    else if(it.k==='ST')tShape(ctx,it.s);
  }
  for(const s of T.sp.values())if(s.v)tShape(ctx,s);
}
function draw(json){
  if(!scr)usePage();
  let cmds;try{cmds=JSON.parse(json)}catch(e){return}
  const {cv,ctx}=scr;
  for(const c of cmds){const [k,...a]=c;
    if(k==='open'){cv.width=Math.max(50,Math.min(a[0],1000));cv.height=Math.max(50,Math.min(a[1],700));ctx.fillStyle=a[2];ctx.fillRect(0,0,cv.width,cv.height);try{scr.doc.title=a[3]}catch(e){}if(scr.win)scr.cv.focus()}
    else if(k==='clear'){ctx.fillStyle=a[0];ctx.fillRect(0,0,cv.width,cv.height)}
    else if(k==='rect'){const [x,y,w,h,col,fill,lw]=a;if(fill){ctx.fillStyle=col;ctx.fillRect(x,y,w,h)}else{ctx.strokeStyle=col;ctx.lineWidth=lw;ctx.strokeRect(x,y,w,h)}}
    else if(k==='circle'){const [x,y,r,col,fill,lw]=a;ctx.beginPath();ctx.arc(x,y,Math.max(0,r),0,Math.PI*2);if(fill){ctx.fillStyle=col;ctx.fill()}else{ctx.strokeStyle=col;ctx.lineWidth=lw;ctx.stroke()}}
    else if(k==='line'){const [x1,y1,x2,y2,col,lw]=a;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.strokeStyle=col;ctx.lineWidth=lw;ctx.stroke()}
    else if(k==='text'){const [x,y,t,size,col,center]=a;ctx.font=`${size}px ${FONT}`;ctx.fillStyle=col;ctx.textAlign=center?'center':'left';ctx.textBaseline=center?'middle':'top';String(t).split('\n').forEach((ln,i)=>ctx.fillText(ln,x,y+i*size*1.25))}
  }
}
function cleanErr(s){const ls=s.split('\n');const i=ls.findIndex(l=>l.includes('<プログラム>'));return (i>=0?['エラーが出ました（Traceback）：'].concat(ls.slice(i)):ls).join('\n').trim()}
const HINTS=[[/ModuleNotFoundError|No module named/,'この画面では使えないモジュールです。pygame や tkinter は使えません。画面で遊ぶゲームなら「pygame ではなく turtle を使って書き直して」、文字のゲームなら「標準ライブラリだけで、文字で遊ぶ形に書き直して」と AI に頼もう。'],
 [/AttributeError: (module 'turtle'|'Turtle' object|'_Screen' object)/,'この環境の turtle にない機能を使っています（画像・ドラッグ・getcanvas など）。「この環境の turtle で使える機能だけで書き直して」と AI に頼もう。'],
 [/TurtleGraphicsError/,'turtle の使い方がこの環境に合っていません。エラーの説明（日本語）を読んで、AI に伝えよう。'],
 [/AttributeError: module 'screen'/,'screen モジュールにない命令を使っています。使える命令は open・clear・rect・circle・line・text・update・wait_click・wait_key・key_down・sleep だけです。「screen の命令一覧にある命令だけで書き直して」と AI に頼もう。'],
 [/クリックやキーを待てません/,'この画面では、ゲーム画面のクリックやキーを受け取れません。GitHub Pages で公開したページで開こう。'],
 [/IndentationError/,'字下げ（インデント）がずれています。if や for や def の次の行は、同じ数のスペースで下げそろえよう。'],
 [/SyntaxError/,'書き方のまちがいがあります。コードの一部だけを貼っていないか、全角の文字（全角スペースなど）が混ざっていないか確かめよう。'],
 [/NameError/,'まだ作っていない変数や関数の名前を使っています。コードの全文を貼ったか、つづりがまちがっていないか確かめよう。'],
 [/ValueError/,'値の形がちがいます。数を入れるところに文字を入力すると出ることがあります。「まちがった入力でも止まらないようにして」と AI に頼もう。'],
 [/IndexError/,'リストの範囲の外を見ようとしています。盤面の外の行や列を入力していないか、プログラムがそれを確かめているか見てみよう。'],
 [/KeyError/,'辞書にないキーを使っています。'],
 [/TypeError/,'型（数・文字列・リストなど）の組み合わせが合っていません。input() で読んだ値は文字列なので、数として使うには int() が必要です。'],
 [/ZeroDivisionError/,'0で割り算をしています。'],
 [/RecursionError/,'関数が自分自身を呼び続けて止まらなくなっています。'],
 [/EOFError/,live?'入力を受け取れませんでした。':'この画面では、遊びながら入力できません。下の欄に入力する値を先に書いておくか、GitHub Pages で公開したページで開こう。']];
function showTip(s){const h=HINTS.find(([r])=>r.test(s));const t=$('tip');if(h){t.hidden=false;t.textContent='ヒント：'+h[1]}else t.hidden=true}
function run(){
  if(!ready||busy)return;const c=$('code').value;if(!c.trim()){toast('コードがありません');return}
  prepScreen(c);ensureAudio();stopBgm();
  busy=true;$('run').disabled=true;$('stop').disabled=false;$('tip').hidden=true;$('errBtns').hidden=true;out.textContent='';setStat('busy','実行中…');
  clearTimeout(longT);longT=setTimeout(()=>{if(busy&&$('inrow').hidden&&!waitKind)setStat('busy','実行中…時間がかかっています。終わらないときは「止める」を押そう')},8000);
  worker.postMessage({t:'run',code:c,lines:$('stdin').value});
}
$('run').addEventListener('click',run);
$('stop').addEventListener('click',()=>{if(!busy)return;worker.terminate();busy=false;stopBgm();waitKind=null;scrMsg('止めました');$('inrow').hidden=true;$('stop').disabled=true;clearTimeout(longT);print('\n■ 実行を止めました\n','s');startWorker()});
$('copyErr').addEventListener('click',async()=>toast(await copyText('作ってもらったプログラムを実行したところ、次のエラーが出ました。原因を説明して、直したプログラムの全文を書いてください。\n\n'+lastErr)?'コピーしました。同じチャットに貼り付けて送ろう':'コピーできませんでした'));

/* エディタ */
const code=$('code'),gut=$('gutter');
function lines(){const n=code.value.split('\n').length;let s='';for(let i=1;i<=n;i++)s+=i+'\n';gut.textContent=s;gut.scrollTop=code.scrollTop;st.code=code.value;save()}
code.addEventListener('input',lines);code.addEventListener('scroll',()=>gut.scrollTop=code.scrollTop);
code.addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();run();return}
  if(e.key==='Tab'){e.preventDefault();const a=code.selectionStart,b=code.selectionEnd;
    if(e.shiftKey){const ls=code.value.lastIndexOf('\n',a-1)+1;if(code.value.slice(ls,ls+4)==='    '){code.setRangeText('',ls,ls+4,'preserve');code.selectionStart=code.selectionEnd=Math.max(ls,a-4)}}
    else code.setRangeText('    ',a,b,'end');lines()}
  if(e.key==='Enter'&&!e.isComposing&&!e.ctrlKey&&!e.metaKey){const a=code.selectionStart;const ls=code.value.lastIndexOf('\n',a-1)+1;const cur=code.value.slice(ls,a);let ind=cur.match(/^ */)[0];if(/:\s*$/.test(cur))ind+='    ';e.preventDefault();code.setRangeText('\n'+ind,a,code.selectionEnd,'end');lines()}
});
$('paste').addEventListener('click',async()=>{try{const t=await navigator.clipboard.readText();if(t){code.value=t.replace(/^```(?:python)?\n?|```\s*$/g,'');lines();toast('貼り付けました')}}catch(e){code.focus();toast('ここをクリックして Ctrl＋V で貼り付けてください')}});
$('copyCode').addEventListener('click',async()=>toast(await copyText(code.value)?'コードをコピーしました':'コピーできませんでした'));
const twice=(id,label,msg,fn)=>$(id).addEventListener('click',()=>{const b=$(id);if(b.dataset.c){delete b.dataset.c;b.textContent=label;fn()}else{b.dataset.c=1;b.textContent=msg;setTimeout(()=>{delete b.dataset.c;b.textContent=label},3000)}});
twice('clearCode','コードを消す','もう一度押すと消えます',()=>{code.value='';lines()});
$('sample').addEventListener('click',()=>{if(code.value.trim()&&!$('sample').dataset.c){$('sample').dataset.c=1;$('sample').textContent='もう一度押すと、今のコードと入れ替えます';setTimeout(()=>{delete $('sample').dataset.c;$('sample').textContent='見本：文字のゲーム（数当て）'},3000);return}
  delete $('sample').dataset.c;$('sample').textContent='見本：文字のゲーム（数当て）';code.value=SAMPLE;lines();toast('見本を入れました。「実行」で遊んでみよう')});
$('sample2').addEventListener('click',()=>{const b=$('sample2');if(code.value.trim()&&!b.dataset.c){b.dataset.c=1;b.textContent='もう一度押すと、今のコードと入れ替えます';setTimeout(()=>{delete b.dataset.c;b.textContent='見本：画面のゲーム（すごろく）'},3000);return}
  delete b.dataset.c;b.textContent='見本：画面のゲーム（すごろく）';code.value=SAMPLE2;lines();toast('見本を入れました。「実行」でゲーム画面が開きます')});
const SAMPLE=`# 数当てゲーム（動作確認用の見本）
import random

SAIDAI = 100     # 答えの最大の数
KAISU = 7        # 答えられる回数
TANE = None      # None 以外の数にすると、毎回同じ答えになる


def nyuryoku_suji(messeji):
    """数が入力されるまで、くり返し聞く"""
    while True:
        s = input(messeji)
        if s.strip().isdigit():
            return int(s)
        print("数字で入力してください。")


def asobu():
    kotae = random.randint(1, SAIDAI)
    for kai in range(1, KAISU + 1):
        n = nyuryoku_suji(f"{kai}回目：1〜{SAIDAI} の数を入力 > ")
        if n == kotae:
            print(f"正解！ {kai}回で当たりました。")
            return
        elif n < kotae:
            print("もっと大きい数です。")
        else:
            print("もっと小さい数です。")
    print(f"残念！ 答えは {kotae} でした。")


random.seed(TANE)
print("=== 数当てゲーム ===")
print(f"1〜{SAIDAI} の数を、{KAISU}回以内に当ててください。")
while True:
    asobu()
    if input("もう一度遊びますか？（y / n）> ").strip().lower() != "y":
        print("おしまい")
        break
`;

const SAMPLE2=`# すごろく（画面のゲームの見本・turtle）
import random
import time
import turtle

MASU = 20            # マスの数（スタートとゴールをふくむ）
HABA = 800           # ゲーム画面の横の大きさ
TAKASA = 560         # ゲーム画面の縦の大きさ
TANE = None          # None 以外の数にすると、毎回同じ目が出る
BOTAN = (240, -250, 140, 55)   # 「ふる」ボタン（左下の x, y, 横, 縦）

screen = turtle.Screen()
screen.setup(HABA, TAKASA)
screen.title("すごろく")
screen.bgcolor("#fdf6e3")
screen.tracer(0)

pen = turtle.Turtle(visible=False)      # 盤をかくタートル
pen.penup()
moji = turtle.Turtle(visible=False)     # 文字を書くタートル
moji.penup()
koma = turtle.Turtle(shape="circle")    # コマ
koma.color("#c0392b")
koma.shapesize(1.5)
koma.penup()

ichi = 0     # コマのいるマス
kai = 0      # サイコロをふった回数


def masu_no_chushin(i):
    """i 番目のマスの中心（5マスずつ、へびのように折り返す）"""
    gyo = i // 5
    retsu = i % 5 if gyo % 2 == 0 else 4 - i % 5
    return -260 + retsu * 130, 190 - gyo * 95


def shikaku(x, y, w, h, iro, waku):
    """左下が (x, y) の四角をかく"""
    pen.goto(x, y)
    pen.setheading(0)
    pen.color(waku, iro)
    pen.pendown()
    pen.begin_fill()
    for _ in range(2):
        pen.forward(w)
        pen.left(90)
        pen.forward(h)
        pen.left(90)
    pen.end_fill()
    pen.penup()


def ban_wo_kaku():
    """すごろくの盤とボタンをかく"""
    for i in range(MASU):
        x, y = masu_no_chushin(i)
        iro = "#ffe0b2" if i in (0, MASU - 1) else "white"
        shikaku(x - 55, y - 37, 110, 75, iro, "#8d6e63")
        pen.goto(x - 50, y + 18)
        namae = "スタート" if i == 0 else ("ゴール" if i == MASU - 1 else str(i))
        pen.write(namae, font=("Arial", 12, "normal"))
    bx, by, bw, bh = BOTAN
    shikaku(bx, by, bw, bh, "#1f3a5f", "#1f3a5f")
    pen.goto(bx + bw / 2, by + 15)
    pen.color("white")
    pen.write("🎲 ふる", align="center", font=("Arial", 20, "bold"))


def hyoji(messeji):
    """メッセージとコマを表示する"""
    moji.clear()
    moji.goto(-370, -240)
    moji.write(messeji, font=("Arial", 18, "normal"))
    x, y = masu_no_chushin(ichi)
    koma.goto(x, y - 8)
    screen.update()


def saisho():
    """ゲームを最初から始める"""
    global ichi, kai
    ichi = 0
    kai = 0
    hyoji("「ふる」をクリック（スペースキーでもOK）")


def furu():
    """サイコロをふって、1マスずつ進む"""
    global ichi, kai
    if ichi >= MASU - 1:          # ゴールしていたら、最初から
        saisho()
        return
    me = random.randint(1, 6)
    kai = kai + 1
    for _ in range(min(me, MASU - 1 - ichi)):
        ichi = ichi + 1
        hyoji(str(kai) + "回目：🎲 " + str(me))
        time.sleep(0.15)
    if ichi >= MASU - 1:
        hyoji("ゴール！ " + str(kai) + "回でついたよ（もう一度：ボタン）")


def click(x, y):
    """クリックされた場所がボタンなら、サイコロをふる"""
    bx, by, bw, bh = BOTAN
    if bx <= x <= bx + bw and by <= y <= by + bh:
        furu()


random.seed(TANE)
ban_wo_kaku()
saisho()
screen.onscreenclick(click)
screen.onkey(furu, "space")
screen.listen()
screen.mainloop()
`;

/* ---------- ③ 提出 ---------- */
$('checks').addEventListener('change',()=>{st.chk=[...document.querySelectorAll('input[name=chk]:checked')].map(c=>c.value);save()});
$('memo').addEventListener('input',e=>{st.memo=e.target.value;save()});$('impress').addEventListener('input',e=>{st.impress=e.target.value;save()});
function summary(){
  const m=missing();const rows=[
    [!!(st.sg&&st.sc&&st.sn&&st.sname.trim()),'学年・組・出席番号と氏名（① のいちばん上）'],
    [!m.length,m.length?'設計シート（まだ：'+m.join('、')+'）':'設計シート'],
    [!!st.code.trim(),'Python のコード'],
    [st.okRuns>0,st.okRuns>0?'エラーなく最後まで実行できた（'+st.okRuns+'回）':'エラーなく最後まで実行できた'],
    [st.chk.length>0,'確かめたこと（チェック '+st.chk.length+' / 5）'],
    [!!st.memo.trim(),'うまくいかなかったこと・直したこと'],
    [anaDone()===ANALYSIS.length,'コードの構造（'+anaDone()+' / '+ANALYSIS.length+'）']];
  fnameShow();const fu=(typeof FORMS_URL!=='undefined'&&FORMS_URL)||'';$('openForms').closest('li').hidden=!fu;if(fu)$('openForms').href=fu;
  $('sumList').innerHTML=rows.map(([ok,t])=>`<li class="${ok?'ok':''}">${esc(t)}</li>`).join('');
}
const MARK='==== 再開用データ（この行から下は消さないでください） ====';
function report(){
  const L=[],d=new Date(),bar='========================================';
  L.push('情報Ⅰ 冬休みの課題「ゲームをモデル化して Python で作ろう」提出ファイル',bar);
  L.push('学年：'+(st.sg||'（未選択）'),'組：'+(st.sc||'（未選択）'),'出席番号：'+(st.sn||'（未選択）'),'氏名：'+(st.sname.trim()||'（未記入）'),'保存した日時：'+d.toLocaleString('ja-JP'),bar,'');
  L.push(designText(),'',checkText(),'',anaText(),'');
  L.push('■ Python のコード','----------------------------------------',st.code||'（なし）','----------------------------------------','');
  L.push('■ 生成AIへのプロンプト（参考）',$('prompt').value||'（なし）');
  return L.join('\r\n');
}
/* ---------- Word（.docx）を作る ---------- */
const CRCT=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
function crc32(u){let c=0xFFFFFFFF;for(let i=0;i<u.length;i++)c=CRCT[(c^u[i])&255]^(c>>>8);return (c^0xFFFFFFFF)>>>0}
function zipBlob(files,type){const enc=new TextEncoder(),parts=[],cd=[];let off=0;
  for(const f of files){const nm=enc.encode(f.name),d=typeof f.data==='string'?enc.encode(f.data):f.data,crc=crc32(d);
    const h=new DataView(new ArrayBuffer(30));h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x0800,true);h.setUint16(12,0x21,true);h.setUint32(14,crc,true);h.setUint32(18,d.length,true);h.setUint32(22,d.length,true);h.setUint16(26,nm.length,true);
    parts.push(new Uint8Array(h.buffer),nm,d);
    const c=new DataView(new ArrayBuffer(46));c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint16(8,0x0800,true);c.setUint16(14,0x21,true);c.setUint32(16,crc,true);c.setUint32(20,d.length,true);c.setUint32(24,d.length,true);c.setUint16(28,nm.length,true);c.setUint32(42,off,true);
    cd.push(new Uint8Array(c.buffer),nm);off+=30+nm.length+d.length}
  const size=cd.reduce((a,b)=>a+b.length,0),e=new DataView(new ArrayBuffer(22));e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,size,true);e.setUint32(16,off,true);
  return new Blob([...parts,...cd,new Uint8Array(e.buffer)],{type})}
const xe=t=>String(t).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
function wp(text,o={}){const f=o.mono?'Consolas':'Yu Gothic',fe=o.mono?'BIZ UDGothic':'Yu Gothic';
  return `<w:p><w:pPr><w:spacing w:before="${o.before||0}" w:after="${o.after||0}" w:line="${o.mono?240:288}" w:lineRule="auto"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="${f}" w:hAnsi="${f}" w:eastAsia="${fe}" w:cs="${f}"/>${o.b?'<w:b/>':''}${o.c?`<w:color w:val="${o.c}"/>`:''}<w:sz w:val="${o.sz||21}"/><w:szCs w:val="${o.sz||21}"/>${o.hide?'<w:vanish/>':''}</w:rPr><w:t xml:space="preserve">${xe(text)}</w:t></w:r></w:p>`}
function makeDocx(text){
  const lines=text.split(/\r?\n/);let code=false,body='';
  lines.forEach((l,i)=>{
    if(i===0){body+=wp(l,{b:true,sz:28,c:'1F3A5F',after:60});return}
    if(/^-{20,}$/.test(l)){code=!code;body+=wp(l,{mono:true,sz:16,c:'8A94A6'});return}
    if(code){body+=wp(l.replace(/\t/g,'    ')||' ',{mono:true,sz:17});return}
    if(l.startsWith('■'))body+=wp(l,{b:true,sz:24,c:'1F3A5F',before:160,after:40});
    else if(l.startsWith('【'))body+=wp(l,{b:true,sz:21,c:'1A7F7A',before:60});
    else if(/^={20,}$/.test(l))body+=wp(l,{sz:16,c:'8A94A6'});
    else body+=wp(l);
  });
  body+=wp('GAMEDATA:'+btoa(unescape(encodeURIComponent(JSON.stringify(st)))),{hide:true,sz:2});
  const doc=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr></w:body></w:document>`;
  return zipBlob([
    {name:'[Content_Types].xml',data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'},
    {name:'_rels/.rels',data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'},
    {name:'word/document.xml',data:doc}],'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
}
async function unzipText(buf,name){const v=new DataView(buf);let e=buf.byteLength-22;while(e>=0&&v.getUint32(e,true)!==0x06054b50)e--;if(e<0)return null;
  const n=v.getUint16(e+10,true);let p=v.getUint32(e+16,true);const dec=new TextDecoder();
  for(let i=0;i<n;i++){const m=v.getUint16(p+10,true),cs=v.getUint32(p+20,true),nl=v.getUint16(p+28,true),xl=v.getUint16(p+30,true),cl=v.getUint16(p+32,true),lo=v.getUint32(p+42,true);
    if(dec.decode(new Uint8Array(buf,p+46,nl))===name){const d=new Uint8Array(buf,lo+30+v.getUint16(lo+26,true)+v.getUint16(lo+28,true),cs);
      if(m===0)return dec.decode(d);if(m===8)return await new Response(new Blob([d]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();return null}
    p+=46+nl+xl+cl}return null}
function download(name,blob){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1500)}
const safe=s=>(s||'').replace(/[\\/:*?"<>|\s]+/g,'');
$('saveTxt').addEventListener('click',()=>{if(!(st.sg&&st.sc&&st.sn)){toast('① のいちばん上で、学年・組・出席番号を選んでから保存しよう');return}const m=missing();download(fileName(),makeDocx(report()));toast(m.length||anaDone()<ANALYSIS.length?'保存しました（まだ書いていない項目があります）':'保存しました。Forms で提出しよう')});
$('loadFile').addEventListener('change',async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;
  try{let b64=null;
    if(/\.docx$/i.test(f.name)){const x=await unzipText(await f.arrayBuffer(),'word/document.xml');const m=x&&x.match(/GAMEDATA:([A-Za-z0-9+/=]+)/);if(m)b64=m[1]}
    else{const t=await f.text();const i=t.indexOf(MARK);if(i>=0)b64=t.slice(i+MARK.length).trim()}
    if(!b64){toast('再開用のデータが見つかりません（このアプリで保存したファイルを選んでください）');return}
    st=Object.assign(st,JSON.parse(decodeURIComponent(escape(atob(b64)))));save();loadForm();summary();toast('読み込みました')}
  catch(err){console.error(err);toast('読み込めませんでした')}});

/* ---------- ③ コードの構造 ---------- */
function anaOf(k){const sec=ANALYSIS.find(a=>a.k===k);let a=st.ana[k];if(!a||!Array.isArray(a.rows)){a={none:false,rows:[]};st.ana[k]=a}
  if(!a.rows.length)a.rows.push({ln:'',c:sec.cols.map(()=>'')});return a}
const rowFilled=r=>r.c.some(x=>(x||'').trim());
const secDone=k=>{const a=anaOf(k);return a.none||a.rows.some(rowFilled)};
const anaDone=()=>ANALYSIS.filter(a=>secDone(a.k)).length;
function designLabels(){return [...items().filter(([k])=>val(k)).map(([k,it])=>it.l+'（'+val(k).slice(0,30)+'）'),...othersFilled().map(o=>o.n.trim()+'（'+o.v.trim().slice(0,30)+'）')]}
function renderAna(){
  $('ana').innerHTML=ANALYSIS.map((sec,si)=>{const a=anaOf(sec.k);
    const rows=a.rows.map((r,ri)=>`<div class="arow" data-s="${sec.k}" data-r="${ri}" style="--n:${sec.cols.length}">
      <label class="aln"><span>行</span><input class="ln" data-f="ln" value="${esc(r.ln)}" aria-label="${esc(sec.n)} ${ri+1} の行番号" inputmode="numeric"></label>
      ${sec.cols.map((c,ci)=>`<label class="ac"><span>${esc(c)}</span>${sec.single?`<textarea rows="3" data-f="${ci}" aria-label="${esc(c)}">${esc(r.c[ci]||'')}</textarea>`:`<input data-f="${ci}" value="${esc(r.c[ci]||'')}" aria-label="${esc(sec.n)} ${ri+1}：${esc(c)}"${sec.design&&ci===0?' list="dlist"':''}>`}</label>`).join('')}
      ${sec.single?'':`<button type="button" class="adel" aria-label="${esc(sec.n)} ${ri+1} を消す">消す</button>`}</div>`).join('');
    return `<section class="asec${secDone(sec.k)?' done':''}" data-s="${sec.k}"><h3>${si+1}. ${esc(sec.n)}<button type="button" class="hbtn" aria-expanded="false" aria-controls="ah_${sec.k}">？ ヒント</button></h3>
      <div class="hn" id="ah_${sec.k}" hidden>${sec.h.split(/(?=書くこと：)/).map(x=>`<p>${esc(x).replace(/^(見つけ方：|書くこと：)/,'<b>$1</b>')}</p>`).join('')}<p class="ex"><b>例：</b>${esc(sec.ex)}</p></div>
      <div class="arows"${a.none?' hidden':''}>${rows}</div>
      <div class="btns abtns">${sec.single?'':`<button type="button" class="aadd"${a.none?' hidden':''}>＋ 追加</button>`}${sec.single||sec.design?'':`<label class="anone"><input type="checkbox" ${a.none?'checked':''}>このコードには無い</label>`}</div></section>`}).join('')+`<datalist id="dlist">${designLabels().map(l=>`<option value="${esc(l)}">`).join('')}</datalist>`;
  anaMeter();
}
function anaMeter(){const d=anaDone(),n=ANALYSIS.length;$('atxt').textContent=`調べた項目 ${d} / ${n}`;$('abar').style.width=(d/n*100)+'%';
  document.querySelectorAll('.asec').forEach(e=>e.classList.toggle('done',secDone(e.dataset.s)))}
$('ana').addEventListener('input',e=>{const r=e.target.closest('.arow');if(!r)return;const row=anaOf(r.dataset.s).rows[+r.dataset.r];const f=e.target.dataset.f;
  if(f==='ln'){row.ln=e.target.value;hiLines(e.target.value)}else row.c[+f]=e.target.value;save();anaMeter()});
$('ana').addEventListener('click',e=>{const sec=e.target.closest('.asec');if(!sec)return;const k=sec.dataset.s,a=anaOf(k);
  if(e.target.closest('.aadd')){const S=ANALYSIS.find(x=>x.k===k);a.rows.push({ln:'',c:S.cols.map(()=>'')});save();renderAna();const rs=$('ana').querySelectorAll(`.arow[data-s="${k}"]`);rs[rs.length-1].querySelector('.ln').focus()}
  else if(e.target.closest('.adel')){a.rows.splice(+e.target.closest('.arow').dataset.r,1);save();renderAna()}});
$('ana').addEventListener('change',e=>{if(!e.target.closest('.anone'))return;const k=e.target.closest('.asec').dataset.s;anaOf(k).none=e.target.checked;save();renderAna()});
$('anote').addEventListener('input',e=>{st.anote=e.target.value;save()});
let lastLn=null;
$('ana').addEventListener('focusin',e=>{if(e.target.classList.contains('ln')){lastLn=e.target;hiLines(e.target.value)}});
function viewer(){const ls=(st.code||'').split('\n');
  $('viewer').innerHTML=st.code.trim()?ls.map((l,i)=>`<div class="vl" data-n="${i+1}"><button type="button" class="vn" tabindex="-1" aria-label="${i+1}行目を入れる">${i+1}</button><code>${esc(l)||' '}</code></div>`).join(''):'<p class="hint">まだコードがありません。② のタブにコードを貼り付けよう。</p>';
  const dl=document.getElementById('dlist');if(dl)dl.innerHTML=designLabels().map(l=>`<option value="${esc(l)}">`).join('')}
function hiLines(v){const set=new Set();String(v||'').split(/[,、]/).forEach(p=>{const m=p.match(/(\d+)\s*(?:[〜~\-ー－]\s*(\d+))?/);if(m){const a=+m[1],b=m[2]?+m[2]:a;for(let i=Math.min(a,b);i<=Math.max(a,b)&&i-a<500;i++)set.add(i)}});
  let first=null;$('viewer').querySelectorAll('.vl').forEach(d=>{const on=set.has(+d.dataset.n);d.classList.toggle('hi',on);if(on&&!first)first=d});
  if(first){const v=$('viewer');const top=first.offsetTop-v.offsetTop;if(top<v.scrollTop||top>v.scrollTop+v.clientHeight-40)v.scrollTop=top-40}}
$('viewer').addEventListener('mousedown',e=>{if(e.target.closest('.vn'))e.preventDefault()});
$('viewer').addEventListener('click',e=>{const b=e.target.closest('.vn');if(!b)return;const n=+b.closest('.vl').dataset.n;
  if(!lastLn||!document.body.contains(lastLn)){toast('先に右の「行」の欄をクリックしてね');return}
  const v=lastLn.value.trim();lastLn.value=/^\d+$/.test(v)&&+v!==n?Math.min(+v,n)+'〜'+Math.max(+v,n):String(n);
  lastLn.dispatchEvent(new Event('input',{bubbles:true}));lastLn.focus()});
$('aCheck').addEventListener('click',()=>{if(!st.code.trim()){toast('② にコードを貼ってから確かめよう');return}if(!ready||busy){toast('Python の準備ができてから押してね');return}worker.postMessage({t:'analyze',code:st.code})});
function showAnalysis(json){const r=JSON.parse(json);const box=$('aResult');box.hidden=false;
  if(r.error){box.textContent='コードを読めませんでした：'+r.error;return}
  const mine=k=>{const a=anaOf(k);return a.none?0:a.rows.filter(rowFilled).length};
  const L=[['初期設定（定数・変数）','const',r.const+r.var,`定数 ${r.const}・変数 ${r.var}`],['リスト・辞書','list',r.list,''],['関数','func',r.func,''],['繰り返し構造','loop',r.loop_for+r.loop_while,`for ${r.loop_for}・while ${r.loop_while}`],['分岐構造（if・elif）','branch',r.branch,''],['乱数の命令','random',r.random,'']];
  box.innerHTML='<p><b>コードの中にある数（目安）と、あなたが書いた数</b>　すべてを書く必要はありません。大事なところから調べよう。</p><table class="atab"><thead><tr><th>項目</th><th>コードの中</th><th>あなた</th></tr></thead><tbody>'+L.map(([n,k,c,d])=>`<tr><td>${n}</td><td>${c}${d?`<small>（${d}）</small>`:''}</td><td>${mine(k)}${c>0&&mine(k)===0&&!anaOf(k).none?' <span class="warn">←まだ</span>':''}${c===0&&mine(k)>0?' <span class="warn">←コードの中に見つかりません</span>':''}</td></tr>`).join('')+'</tbody></table>';}
function anaText(){const L=['■ ③ コードの構造'];
  ANALYSIS.forEach((sec,i)=>{const a=anaOf(sec.k);L.push('【'+(i+1)+'. '+sec.n+'】');
    if(a.none){L.push('このコードには無い');return}const rs=a.rows.filter(rowFilled);if(!rs.length){L.push('（未記入）');return}
    rs.forEach(r=>L.push('・'+(r.ln.trim()?r.ln.trim()+'行　':'')+r.c.map((x,ci)=>(x||'').trim()?(sec.single?'':sec.cols[ci]+'：')+x.trim():'').filter(Boolean).join(' ／ ')))});
  L.push('【気づいたこと・わかったこと】',st.anote.trim()||'（未記入）');return L.join('\r\n')}
function designText(){const t=typeOf(st.type);const L=['■ ① ゲームの設計','【ゲームの種類】',(t?t.n:'（未選択）'),'【決めるべきこと】'];
  items().forEach(([k,it])=>L.push('・'+it.l+'：'+(val(k)||'（未記入）')));
  const o=othersFilled();L.push('【その他の設定】');if(o.length)o.forEach(x=>L.push('・'+x.n.trim()+'：'+x.v.trim()));else L.push('（なし）');
  L.push('【このゲームはどんなゲーム？】',st.desc.trim()||'（未記入）');return L.join('\r\n')}
function checkText(){const L=['■ ② 動かして確かめたこと'];document.querySelectorAll('input[name=chk]').forEach(c=>L.push((c.checked?'[✓] ':'[　] ')+c.value));
  L.push('実行した回数：'+st.runs+'回（エラーなく最後まで終わった回数：'+st.okRuns+'回）','【うまくいかなかったこと・直したこと】',st.memo.trim()||'（未記入）','【感想・もっと工夫したいこと】',st.impress.trim()||'（未記入）');return L.join('\r\n')}
const who=()=>st.sg&&st.sc&&st.sn?`${st.sg}年${st.sc}組${st.sn}番`:'（未選択）';
const fileName=()=>st.sg&&st.sc&&st.sn?`game_${st.sg}-${st.sc}-${String(st.sn).padStart(2,'0')}.docx`:'game.docx';
function fnameShow(){const e=$('fname');if(e)e.textContent=fileName()}

/* ---------- 起動 ---------- */
try{$('gal2').innerHTML=galleryHTML(false)}catch(e){console.error(e)}
try{loadForm()}catch(e){console.error(e);toast('前に入力した内容の一部を読み込めませんでした')}
show(Number(store.get('game_tab'))||0);
startWorker();
}
