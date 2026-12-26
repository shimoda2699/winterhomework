{
const $=id=>document.getElementById(id);
const esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const toast=m=>{const t=$('toast');t.textContent=m;t.classList.add('on');clearTimeout(t._h);t._h=setTimeout(()=>t.classList.remove('on'),2400)};
const store={get(k){try{return localStorage.getItem(k)}catch(e){return null}},set(k,v){try{localStorage.setItem(k,v)}catch(e){}}};
const KEY='game_design_v1';
const NUM='①②③④⑤⑥⑦⑧⑨⑩';

/* ---------- 状態 ---------- */
let st={type:'',ans:{},others:[{n:'',v:''}],desc:'',cls:'',sname:'',code:'',chk:[],memo:'',impress:'',runs:0,okRuns:0};
try{const s=JSON.parse(store.get(KEY)||'null');if(s)st=Object.assign(st,s)}catch(e){}
const save=()=>store.set(KEY,JSON.stringify(st));

/* ---------- タブ ---------- */
const tabs=[['t1','p1'],['t2','p2'],['t3','p3']].map(([t,p])=>[$(t),$(p)]);
function show(i){tabs.forEach(([t,p],j)=>{t.setAttribute('aria-selected',i===j);p.hidden=i!==j});store.set('game_tab',i);if(i===2)summary()}
tabs.forEach(([t],i)=>t.addEventListener('click',()=>show(i)));

/* ---------- 設計シート ---------- */
const typeOf=k=>TYPES.find(t=>t.k===k);
$('types').innerHTML=TYPES.map(t=>`<label><input type="radio" name="gtype" value="${t.k}"><span><b>${esc(t.n)}</b><small>${esc(t.ex)}</small></span></label>`).join('');
function itemHTML(prefix,it,i){
  const id=prefix+it.k,hid='h_'+id;
  const hint=(it.h||it.ex)?`<button type="button" class="hbtn" aria-expanded="false" aria-controls="${hid}">？ ヒント</button>`:'';
  const hn=(it.h||it.ex)?`<div class="hn" id="${hid}" hidden>${it.h?`<p>${esc(it.h)}</p>`:''}${it.ex?`<p class="ex">例：${esc(it.ex)}</p>`:''}</div>`:'';
  let f;
  if(it.t==='radio')f=`<div class="opts col" role="radiogroup" aria-label="${esc(it.l)}">${it.o.map(o=>`<label><input type="radio" name="${id}" value="${esc(o)}">${esc(o)}</label>`).join('')}</div>`;
  else if(it.t==='text')f=`<input id="${id}" name="${id}" aria-label="${esc(it.l)}">`;
  else f=`<textarea id="${id}" name="${id}" rows="2" aria-label="${esc(it.l)}"></textarea>`;
  return `<div class="item" data-k="${id}"><div class="lab"><span class="no">${NUM[i]||''}</span>${esc(it.l)}${hint}</div>${hn}${f}</div>`;
}
$('common').innerHTML=COMMON.map((it,i)=>itemHTML('c_',it,i)).join('');
function renderType(){
  const t=typeOf(st.type);$('afterType').hidden=!t;if(!t)return;
  $('typeHead').textContent='3. 決めるべきこと（'+t.n+'）';
  $('typeItems').innerHTML=t.items.map((it,i)=>itemHTML('t_'+t.k+'_',it,i)).join('');
  fillAnswers($('typeItems'));
}
function fillAnswers(root){
  root.querySelectorAll('input,textarea').forEach(el=>{const v=st.ans[el.name];if(v===undefined)return;
    if(el.type==='radio')el.checked=el.value===v;else el.value=v});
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
  const el=e.target;if(!el.name||el.closest('.orow'))return;
  if(el.name==='gtype'){st.type=el.value;renderType()}
  else if(['desc','cls','sname'].includes(el.name))st[el.name]=el.value;
  else st.ans[el.name]=el.type==='radio'?el.value:el.value;
  edited=false;update();
}
document.addEventListener('click',e=>{const b=e.target.closest('.hbtn');if(!b)return;const h=$(b.getAttribute('aria-controls'));const o=b.getAttribute('aria-expanded')!=='true';b.setAttribute('aria-expanded',o);h.hidden=!o});

/* ---------- 必須項目とプロンプト ---------- */
const val=k=>(st.ans[k]||'').trim();
function items(){const t=typeOf(st.type);return t?[...COMMON.map(it=>['c_'+it.k,it]),...t.items.map(it=>['t_'+t.k+'_'+it.k,it])]:[]}
const othersFilled=()=>st.others.filter(o=>o.n.trim()&&o.v.trim());
function missing(){
  const m=[];if(!st.type)return ['ゲームの種類'];
  items().forEach(([k,it])=>{if(!val(k))m.push(it.l)});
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
  L.push('','【プログラムの条件（必ず守ってください）】',
  '- ブラウザの中で動く Python（Pyodide）で実行します。Python の標準ライブラリだけを使ってください（pygame・tkinter・curses・keyboard などは使えません）',
  '- 文字だけで遊ぶゲームにしてください。表示は print()、プレイヤーの入力は input() を使います',
  '- キーを押した瞬間に反応する操作や、時間がたつと自動で進む動き（リアルタイム）は使わず、1回ずつ入力して進む形にしてください',
  '- 画面を消す命令（os.system("cls") など）や、文字に色を付ける命令は使わないでください',
  '- 盤面やカードを表示するときは、列がずれないように、全角と半角の文字を混ぜずに表示してください',
  '- 最初に、ゲームの名前と遊び方を表示してください',
  '- プレイヤーがまちがった入力をしても止まらないように、もう一度入力させてください',
  '- ゲームは必ず終わるようにしてください。終わったら結果を表示し、「もう一度遊ぶか」を聞いてください',
  '- 盤面の大きさや数値など、あとで変えたくなる値は、プログラムの先頭に大文字の変数（定数）でまとめ、日本語のコメントを付けてください',
  '- 乱数を使う場合は、先頭に TANE = None を置き、None 以外の数にすると毎回同じ結果になるようにしてください（動作を確かめるため）',
  '- 処理ごとに関数に分け、日本語のコメントを付けてください',
  '- 1つのファイルにまとめ、コードの全文を1つのコードブロックで書いてください。説明はコードのあとに短く書いてください');
  return L.join('\n');
}
let edited=false;
function update(){
  const req=st.type?items().length+3:1;const m=missing();const done=req-m.length;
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
  $('cls').value=st.cls||'';$('sname').value=st.sname||'';$('desc').value=st.desc||'';
  $('common').querySelectorAll('input,textarea').forEach(el=>{el.type==='radio'?el.checked=false:el.value=''});
  fillAnswers($('common'));renderType();renderOthers();edited=false;update();
  $('code').value=st.code||'';lines();
  document.querySelectorAll('input[name=chk]').forEach(c=>c.checked=st.chk.includes(c.value));
  $('memo').value=st.memo||'';$('impress').value=st.impress||'';
}

/* ---------- ② Python ---------- */
const out=$('out');
function print(s,cls){const sp=document.createElement('span');if(cls)sp.className=cls;sp.textContent=s;out.appendChild(sp);
  if(out.childNodes.length>4000)for(let i=0;i<1000;i++)out.removeChild(out.firstChild);out.scrollTop=out.scrollHeight}
function setStat(c,t){$('dot').className='dot '+c;$('stat').textContent=t}
const live=typeof SharedArrayBuffer!=='undefined'&&self.crossOriginIsolated;
const sab=live?new SharedArrayBuffer(16+16384):null;const i32=sab?new Int32Array(sab,0,4):null;const u8=sab?new Uint8Array(sab,16):null;
$('fallback').hidden=live;
let worker=null,ready=false,busy=false,lastErr='',longT;
function startWorker(){
  ready=false;$('run').disabled=true;setStat('busy','Python を準備しています…（初回は少し時間がかかります）');
  try{worker=new Worker(typeof WORKER_SRC!=='undefined'?URL.createObjectURL(new Blob([WORKER_SRC],{type:'text/javascript'})):'py-worker.js')}catch(e){setStat('','Python を起動できませんでした。Web サーバー（GitHub Pages など）で開いてください：'+e.message);return}
  worker.onmessage=({data:d})=>{
    if(d.t==='ready'){ready=true;$('run').disabled=false;setStat('ok','準備OK（Python '+d.v.replace(/^0\./,'Pyodide 0.')+'）')}
    else if(d.t==='out')print(d.s);
    else if(d.t==='err')print(d.s,'e');
    else if(d.t==='echo')print(d.s+'\n','u');
    else if(d.t==='input'){$('inrow').hidden=false;$('inbox').value='';$('inbox').focus();setStat('busy','入力を待っています');clearTimeout(longT)}
    else if(d.t==='error'){lastErr=cleanErr(d.s);print(lastErr+'\n','e');showTip(d.s);$('errBtns').hidden=false}
    else if(d.t==='done'){busy=false;$('inrow').hidden=true;$('run').disabled=false;$('stop').disabled=true;clearTimeout(longT);
      st.runs++;if(!d.err)st.okRuns++;save();
      print('\n'+(d.err?'■ エラーで止まりました':'■ プログラムが終わりました')+'\n','s');setStat('ok',d.err?'エラーで止まりました':'実行が終わりました')}
    else if(d.t==='fatal'){setStat('','Python を読み込めませんでした。ネットワークを確かめて、ページを読み込み直してください');print(d.s,'e')}
  };
  worker.postMessage({t:'init',sab});
}
$('inrow').addEventListener('submit',e=>{e.preventDefault();if(!busy)return;
  let s=$('inbox').value;let b=new TextEncoder().encode(s);if(b.length>16000){b=b.slice(0,16000);s=new TextDecoder().decode(b)}
  print(s+'\n','u');u8.set(b);Atomics.store(i32,1,b.length);Atomics.store(i32,0,1);Atomics.notify(i32,0);
  $('inrow').hidden=true;setStat('busy','実行中…')});
function cleanErr(s){const ls=s.split('\n');const i=ls.findIndex(l=>l.includes('<プログラム>'));return (i>=0?['エラーが出ました（Traceback）：'].concat(ls.slice(i)):ls).join('\n').trim()}
const HINTS=[[/ModuleNotFoundError|No module named/,'この画面では使えないモジュールです。pygame や tkinter などは使えません。「標準ライブラリだけで、文字で遊ぶ形に書き直して」と AI に頼もう。'],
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
  busy=true;$('run').disabled=true;$('stop').disabled=false;$('tip').hidden=true;$('errBtns').hidden=true;out.textContent='';setStat('busy','実行中…');
  clearTimeout(longT);longT=setTimeout(()=>{if(busy&&$('inrow').hidden)setStat('busy','実行中…時間がかかっています。終わらないときは「止める」を押そう')},8000);
  worker.postMessage({t:'run',code:c,lines:$('stdin').value});
}
$('run').addEventListener('click',run);
$('stop').addEventListener('click',()=>{if(!busy)return;worker.terminate();busy=false;$('inrow').hidden=true;$('stop').disabled=true;clearTimeout(longT);print('\n■ 実行を止めました\n','s');startWorker()});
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
$('sample').addEventListener('click',()=>{if(code.value.trim()&&!$('sample').dataset.c){$('sample').dataset.c=1;$('sample').textContent='もう一度押すと、今のコードと入れ替えます';setTimeout(()=>{delete $('sample').dataset.c;$('sample').textContent='動作確認用の見本（数当て）'},3000);return}
  delete $('sample').dataset.c;$('sample').textContent='動作確認用の見本（数当て）';code.value=SAMPLE;lines();toast('見本を入れました。「実行」で遊んでみよう')});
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

/* ---------- ③ 提出 ---------- */
$('checks').addEventListener('change',()=>{st.chk=[...document.querySelectorAll('input[name=chk]:checked')].map(c=>c.value);save()});
$('memo').addEventListener('input',e=>{st.memo=e.target.value;save()});$('impress').addEventListener('input',e=>{st.impress=e.target.value;save()});
function summary(){
  const m=missing();const rows=[
    [!!(st.cls.trim()&&st.sname.trim()),'年・組・番号と氏名'],
    [!m.length,m.length?'設計シート（まだ：'+m.join('、')+'）':'設計シート'],
    [!!st.code.trim(),'Python のコード'],
    [st.okRuns>0,st.okRuns>0?'エラーなく最後まで実行できた（'+st.okRuns+'回）':'エラーなく最後まで実行できた'],
    [st.chk.length>0,'確かめたこと（チェック '+st.chk.length+' / 5）'],
    [!!st.memo.trim(),'うまくいかなかったこと・直したこと']];
  $('sumList').innerHTML=rows.map(([ok,t])=>`<li class="${ok?'ok':''}">${esc(t)}</li>`).join('');
}
const MARK='==== 再開用データ（この行から下は消さないでください） ====';
function report(){
  const t=typeOf(st.type);const L=[];const d=new Date();
  L.push('冬休みの課題　ゲームをモデル化して Python で作ろう','');
  L.push('年・組・番号：'+st.cls,'氏名：'+st.sname,'保存した日時：'+d.toLocaleString('ja-JP'),'');
  L.push('■ 1. ゲームの種類',t?t.n:'（未選択）','');
  L.push('■ 2・3. 決めるべきこと');items().forEach(([k,it])=>L.push('・'+it.l+'：'+(val(k)||'（未記入）')));
  L.push('','■ 4. その他の設定');const o=othersFilled();if(o.length)o.forEach(x=>L.push('・'+x.n.trim()+'：'+x.v.trim()));else L.push('（なし）');
  L.push('','■ 5. このゲームはどんなゲーム？',st.desc.trim()||'（未記入）');
  L.push('','■ 確かめたこと');document.querySelectorAll('input[name=chk]').forEach(c=>L.push((c.checked?'[✓] ':'[　] ')+c.value));
  L.push('実行した回数：'+st.runs+'回（エラーなく最後まで終わった回数：'+st.okRuns+'回）');
  L.push('','■ うまくいかなかったこと・直したこと',st.memo.trim()||'（未記入）');
  L.push('','■ 感想・もっと工夫したいこと',st.impress.trim()||'（未記入）');
  L.push('','■ Python のコード','----------------------------------------',st.code||'（なし）','----------------------------------------');
  L.push('','■ 生成AIへのプロンプト',$('prompt').value||'（なし）');
  L.push('','',MARK,btoa(unescape(encodeURIComponent(JSON.stringify(st)))));
  return L.join('\r\n');
}
function download(name,text){const b=new Blob(['\ufeff'+text],{type:'text/plain;charset=utf-8'});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000)}
const safe=s=>(s||'').replace(/[\\/:*?"<>|\s]+/g,'');
$('saveTxt').addEventListener('click',()=>{const m=missing();download(`ゲーム課題_${safe(st.cls)||'番号未記入'}_${safe(st.sname)||'氏名未記入'}.txt`,report());toast(m.length?'保存しました（まだ決めていない項目があります）':'保存しました')});
$('savePy').addEventListener('click',()=>{if(!st.code.trim()){toast('コードがありません');return}download(`${safe(val('c_name'))||'game'}.py`,st.code)});
$('loadFile').addEventListener('change',async e=>{const f=e.target.files[0];if(!f)return;const t=await f.text();const i=t.indexOf(MARK);
  if(i<0){toast('再開用データが見つかりません');return}
  try{const s=JSON.parse(decodeURIComponent(escape(atob(t.slice(i+MARK.length).trim()))));st=Object.assign(st,s);save();loadForm();summary();toast('読み込みました')}catch(err){toast('読み込めませんでした')}
  e.target.value=''});

/* ---------- 起動 ---------- */
loadForm();
show(Number(store.get('game_tab'))||0);
startWorker();
}
