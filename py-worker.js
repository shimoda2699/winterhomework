/* Python（Pyodide）を動かすワーカー。
   input() と screen の wait_click() / wait_key() は、SharedArrayBuffer で画面からの入力を待つ */
importScripts('https://cdn.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js');
let py=null,i32=null,u8=null,kb=null,queue=[];
const dec=new TextDecoder();
function waitFor(msg){
  Atomics.store(i32,0,0);
  postMessage(msg);
  Atomics.wait(i32,0,0);
  const n=Atomics.load(i32,1);const b=new Uint8Array(n);b.set(u8.subarray(0,n));
  return dec.decode(b);
}
function readLine(){
  if(!i32){const v=queue.shift();if(v!==undefined)postMessage({t:'echo',s:v});return v===undefined?undefined:v}
  return waitFor({t:'input'});
}
self.pySleep=s=>{if(i32){const ms=Math.max(0,Math.min(Number(s)||0,10))*1000;if(ms>0)Atomics.wait(i32,2,0,ms)}};
self.scrSend=s=>postMessage({t:'draw',s});
self.scrWait=kind=>i32?waitFor({t:'wait',kind}):'__NOLIVE__';
self.scrKeys=()=>{if(!i32)return '';const n=Atomics.load(i32,3);const b=new Uint8Array(n);b.set(kb.subarray(0,n));return dec.decode(b)};

/* ゲーム画面用の Python モジュール */
const SCREEN_PY=`
"""ゲーム画面（ブラウザの別タブ）に図形や文字をかくためのモジュール"""
import js as _js
import json as _json

_cmds = []
WIDTH = 0
HEIGHT = 0


def _send(c):
    _js.scrSend(_json.dumps(c, ensure_ascii=False))


def open(width=800, height=500, bg="white", title="ゲーム画面"):
    """ゲーム画面を開く（横 width × 縦 height、背景の色 bg）"""
    global WIDTH, HEIGHT
    WIDTH, HEIGHT = int(width), int(height)
    _cmds.clear()
    _send([["open", WIDTH, HEIGHT, str(bg), str(title)]])


def _add(*c):
    _cmds.append(list(c))


def clear(color="white"):
    """画面全体を color でぬりつぶす"""
    _add("clear", str(color))


def rect(x, y, w, h, color="black", fill=True, width=2):
    """左上が (x, y)、横 w・縦 h の四角。fill=False なら枠だけ"""
    _add("rect", x, y, w, h, str(color), bool(fill), width)


def circle(x, y, r, color="black", fill=True, width=2):
    """中心が (x, y)、半径 r の円。fill=False なら枠だけ"""
    _add("circle", x, y, r, str(color), bool(fill), width)


def line(x1, y1, x2, y2, color="black", width=2):
    """(x1, y1) から (x2, y2) までの線"""
    _add("line", x1, y1, x2, y2, str(color), width)


def text(x, y, s, size=24, color="black", center=False):
    """文字や絵文字をかく。center=False なら (x, y) が左上、True なら (x, y) が文字の中心"""
    _add("text", x, y, str(s), size, str(color), bool(center))


def update():
    """ここまでにかいたものを、画面に表示する"""
    if _cmds:
        _send(_cmds)
        _cmds.clear()


def _wait(kind):
    update()
    r = str(_js.scrWait(kind))
    if r == "__NOLIVE__":
        raise RuntimeError("この画面では、クリックやキーを待てません。GitHub Pages で公開したページで開いてください。")
    return r


def wait_click():
    """画面がクリックされるまで待ち、クリックされた位置 (x, y) を返す"""
    x, y = _wait("click").split(",")
    return int(float(x)), int(float(y))


def wait_key():
    """キーが押されるまで待ち、押されたキーの名前を返す（"ArrowLeft"、"Enter"、"space"、"a" など）"""
    return _wait("key")


def key_down(name):
    """いま name のキーが押されていれば True"""
    return name in str(_js.scrKeys()).split("\\t")


def sleep(seconds):
    """表示を更新して、seconds 秒待つ"""
    update()
    _js.pySleep(seconds)
`;

onmessage=async ev=>{
  const m=ev.data;
  if(m.t==='init'){
    if(m.sab){i32=new Int32Array(m.sab,0,4);u8=new Uint8Array(m.sab,16,16384);kb=new Uint8Array(m.sab,16+16384,1024)}
    try{
      py=await loadPyodide();
      py.setStdout({write:b=>{postMessage({t:'out',s:dec.decode(b)});return b.length}});
      py.setStderr({write:b=>{postMessage({t:'err',s:dec.decode(b)});return b.length}});
      py.setStdin({stdin:readLine});
      py.FS.writeFile('/home/pyodide/screen.py',SCREEN_PY);
      py.runPython('import time, js, sys\ntime.sleep = lambda s=0: js.pySleep(s)\nif "/home/pyodide" not in sys.path: sys.path.insert(0, "/home/pyodide")');
      postMessage({t:'ready',v:py.version,live:!!i32});
    }catch(e){postMessage({t:'fatal',s:String(e)})}
    return;
  }
  if(m.t==='run'){
    queue=(m.lines||'').split('\n');if(queue.length&&queue[queue.length-1]==='')queue.pop();
    const t0=performance.now();let err=false;
    const g=py.toPy({'__name__':'__main__'});
    try{py.runPython('import sys\nsys.modules.pop("screen", None)');py.runPython(m.code,{globals:g,filename:'<プログラム>'})}
    catch(e){err=true;postMessage({t:'error',s:String(e.message||e)})}
    finally{try{g.destroy()}catch(_){}}
    postMessage({t:'done',ms:performance.now()-t0,err});
  }
};
