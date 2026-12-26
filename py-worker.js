/* Python（Pyodide）を動かすワーカー。input() は SharedArrayBuffer で画面の入力欄を待つ */
importScripts('https://cdn.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js');
let py=null,i32=null,u8=null,queue=[];
const dec=new TextDecoder();
function readLine(){
  if(!i32){const v=queue.shift();if(v!==undefined)postMessage({t:'echo',s:v});return v===undefined?undefined:v}
  Atomics.store(i32,0,0);
  postMessage({t:'input'});
  Atomics.wait(i32,0,0);
  const n=Atomics.load(i32,1);const b=new Uint8Array(n);b.set(u8.subarray(0,n));
  return dec.decode(b);
}
self.pySleep=s=>{if(i32){const ms=Math.max(0,Math.min(Number(s)||0,10))*1000;if(ms>0)Atomics.wait(i32,2,0,ms)}};
onmessage=async ev=>{
  const m=ev.data;
  if(m.t==='init'){
    if(m.sab){i32=new Int32Array(m.sab,0,4);u8=new Uint8Array(m.sab,16)}
    try{
      py=await loadPyodide();
      py.setStdout({write:b=>{postMessage({t:'out',s:dec.decode(b)});return b.length}});
      py.setStderr({write:b=>{postMessage({t:'err',s:dec.decode(b)});return b.length}});
      py.setStdin({stdin:readLine});
      py.runPython('import time, js\ntime.sleep = lambda s=0: js.pySleep(s)');
      postMessage({t:'ready',v:py.version,live:!!i32});
    }catch(e){postMessage({t:'fatal',s:String(e)})}
    return;
  }
  if(m.t==='run'){
    queue=(m.lines||'').split('\n');if(queue.length&&queue[queue.length-1]==='')queue.pop();
    const t0=performance.now();let err=false;
    const g=py.toPy({'__name__':'__main__'});
    try{py.runPython(m.code,{globals:g,filename:'<プログラム>'})}
    catch(e){err=true;postMessage({t:'error',s:String(e.message||e)})}
    finally{try{g.destroy()}catch(_){}}
    postMessage({t:'done',ms:performance.now()-t0,err});
  }
};
