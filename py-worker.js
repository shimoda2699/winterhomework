/* Python（Pyodide）を動かすワーカー。
   input() と screen の wait_click() / wait_key() は、SharedArrayBuffer で画面からの入力を待つ */
importScripts('https://cdn.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js');
let py=null,i32=null,u8=null,kb=null,ev=null,queue=[];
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
let assetNames='{"img":[],"bg":[],"snd":[]}';
self.assetNames=()=>assetNames;
self.sndCmd=(a,n,v)=>postMessage({t:'snd',a,n,v});
self.trtSend=s=>postMessage({t:'tdraw',s});
self.trtLive=()=>!!i32;
self.trtEvents=ms=>{
  if(!i32)return '';
  if(ms>0&&Atomics.load(i32,5)===0){const seq=Atomics.load(i32,7);Atomics.wait(i32,7,seq,ms)}
  if(Atomics.load(i32,5)===0)return '';
  while(Atomics.compareExchange(i32,6,0,1)!==0){}
  const n=Atomics.load(i32,5);const b=new Uint8Array(n);b.set(ev.subarray(0,n));Atomics.store(i32,5,0);Atomics.store(i32,6,0);
  return dec.decode(b);
};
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

/* コードの構造の数を数える（③ のヒント用） */
const ANA_PY=`
import ast as _ast, json as _json
def _analyze(src):
    r = dict(const=0, var=0, list=0, func=0, loop_for=0, loop_while=0, branch=0, show=0, input=0, random=0)
    try:
        t = _ast.parse(src)
    except SyntaxError as e:
        return _json.dumps({"error": "%s（%d行目）" % (e.msg, e.lineno or 0)})
    for n in t.body:
        tg = n.targets if isinstance(n, _ast.Assign) else ([n.target] if isinstance(n, _ast.AnnAssign) else [])
        for x in tg:
            for y in ([x] if isinstance(x, _ast.Name) else (x.elts if isinstance(x, _ast.Tuple) else [])):
                if isinstance(y, _ast.Name):
                    r["const" if y.id.isupper() else "var"] += 1
    SHOW = {"print", "write", "goto", "setpos", "setposition", "shape", "bgpic", "bgcolor", "stamp", "dot", "circle", "forward", "fd", "color", "showturtle", "hideturtle", "update", "rect", "text", "clear"}
    INP = {"input", "textinput", "numinput", "onkey", "onkeypress", "onkeyrelease", "onscreenclick", "onclick", "wait_click", "wait_key", "key_down"}
    for n in _ast.walk(t):
        if isinstance(n, (_ast.Assign, _ast.AnnAssign)) and isinstance(n.value, (_ast.List, _ast.Dict, _ast.ListComp, _ast.DictComp)):
            r["list"] += 1
        elif isinstance(n, (_ast.FunctionDef, _ast.AsyncFunctionDef)):
            r["func"] += 1
        elif isinstance(n, _ast.For):
            r["loop_for"] += 1
        elif isinstance(n, _ast.While):
            r["loop_while"] += 1
        elif isinstance(n, _ast.If):
            r["branch"] += 1
        elif isinstance(n, _ast.Call):
            f = n.func
            name = f.attr if isinstance(f, _ast.Attribute) else (f.id if isinstance(f, _ast.Name) else "")
            mod = f.value.id if isinstance(f, _ast.Attribute) and isinstance(f.value, _ast.Name) else ""
            if mod == "random":
                r["random"] += 1
            elif name in INP:
                r["input"] += 1
            elif name in SHOW:
                r["show"] += 1
    return _json.dumps(r)
`;

/* 効果音・BGM */
const SOUND_PY=`"""このアプリに入っている効果音・BGMを鳴らすモジュール
  import sound
  sound.play("coin")        # 効果音を1回鳴らす
  sound.bgm("bgm_genki")    # BGM をくり返し流す
  sound.stop_bgm()          # BGM を止める
"""
import js as _js
import json as _json

_N = _json.loads(str(_js.assetNames()))["snd"]


def _name(n):
    n = str(n)
    for ext in (".mp3", ".wav", ".ogg"):
        if n.endswith(ext):
            n = n[:-len(ext)]
    if n not in _N:
        raise ValueError("音 %r はありません。使える音：%s" % (n, "、".join(_N)))
    return n


def play(name, volume=1.0):
    """効果音を1回鳴らす（volume は 0〜1）"""
    _js.sndCmd("play", _name(name), float(volume))


def bgm(name, volume=0.5):
    """BGM をくり返し流す（前の BGM は止まる）"""
    _js.sndCmd("bgm", _name(name), float(volume))


def stop_bgm():
    """BGM を止める"""
    _js.sndCmd("stop_bgm", "", 0.0)


def stop():
    """すべての音を止める"""
    _js.sndCmd("stop", "", 0.0)


def names():
    """使える音の名前の一覧"""
    return list(_N)
`;

/* turtle（タートルグラフィックス）のブラウザ版 */
const TURTLE_PY=`"""ブラウザで動く turtle（タートルグラフィックス）
Python の turtle と同じ書き方で、別のタブ（またはページの中）のゲーム画面に絵をかく。
ここにない機能は使えない（画像ファイル・ドラッグなど）。
"""
import js as _js
import json as _json
import math as _math
import time as _time
import heapq as _heapq

__all__ = ["Turtle", "RawTurtle", "Pen", "Screen", "TurtleScreen", "Terminator", "TurtleGraphicsError",
           "mainloop", "done"]

_out = []
_tracer_n = 1
_cmode = 1.0
_idc = 0
_W, _H = 800, 600
_started = False
_screen = None
_running = False
_in_dispatch = False
_sclick = {}
_kpress = {}
_krelease = {}
_tclick = []
_timers = []
_tseq = 0
_shapes = {}
_A = _json.loads(str(_js.assetNames()))   # このアプリに入っている画像の名前
_bgpic = "nopic"


class Terminator(Exception):
    pass


class TurtleGraphicsError(Exception):
    pass


def _flush():
    if _out:
        _js.trtSend(_json.dumps(_out, ensure_ascii=False))
        _out.clear()


def _start():
    global _started
    if not _started:
        _started = True
        _out.insert(0, ["SETUP", _W, _H, "Python Turtle Graphics"])


def _cmd(*c):
    _start()
    _out.append(list(c))
    if len(_out) > 3000:
        _flush()


def _live():
    return bool(_js.trtLive())


def _refresh(speed, small=False):
    if _tracer_n == 0:
        return
    _flush()
    if speed and speed > 0:
        d = (11 - min(int(speed), 10)) * 0.006
        if small:
            d = d / 4
        _js.pySleep(d)


def _col(c):
    if isinstance(c, (tuple, list)) and len(c) == 3:
        r, g, b = c
        if _cmode == 1.0:
            r, g, b = r * 255, g * 255, b * 255
        return "rgb(%d,%d,%d)" % (int(round(r)), int(round(g)), int(round(b)))
    return str(c)


def _colargs(args):
    if len(args) == 1:
        return _col(args[0])
    if len(args) == 3:
        return _col(tuple(args))
    raise TurtleGraphicsError("色の指定がまちがっています: %r" % (args,))


def _num(v):
    return round(float(v), 3)


# ---------------------------------------------------------------- タートル
class Turtle:
    def __init__(self, shape="classic", undobuffersize=1000, visible=True):
        global _idc
        _idc += 1
        self._id = _idc
        self._x = 0.0
        self._y = 0.0
        self._h = 0.0
        self._pen = True
        self._pc = "black"
        self._fc = "black"
        self._ps = 1
        self._shape = shape
        self._vis = bool(visible)
        self._sw = 1.0
        self._sl = 1.0
        self._speed = 3
        self._filling = False
        self._poly = None
        Screen()._turtles.append(self)
        self._sprite()

    # 表示
    def _sprite(self):
        _cmd("S", self._id, _num(self._x), _num(self._y), _num(self._h), self._shape,
             self._pc, self._fc, self._sw, self._sl, self._vis)

    def _go(self, x, y, small=False):
        x, y = float(x), float(y)
        if self._pen:
            _cmd("L", self._id, _num(self._x), _num(self._y), _num(x), _num(y), self._pc, self._ps)
        if self._filling:
            self._poly.append([_num(x), _num(y)])
        self._x, self._y = x, y
        self._sprite()
        _refresh(self._speed, small)

    # 動き
    def forward(self, distance):
        r = _math.radians(self._h)
        self._go(self._x + distance * _math.cos(r), self._y + distance * _math.sin(r))

    fd = forward

    def backward(self, distance):
        self.forward(-distance)

    back = bk = backward

    def left(self, angle):
        self._h = (self._h + angle) % 360
        self._sprite()
        _refresh(self._speed, True)

    lt = left

    def right(self, angle):
        self.left(-angle)

    rt = right

    def goto(self, x, y=None):
        if y is None:
            x, y = x
        self._go(x, y)

    setpos = setposition = goto

    def teleport(self, x=None, y=None, **kw):
        self._x = float(self._x if x is None else x)
        self._y = float(self._y if y is None else y)
        self._sprite()
        _refresh(self._speed)

    def setx(self, x):
        self._go(x, self._y)

    def sety(self, y):
        self._go(self._x, y)

    def setheading(self, to_angle):
        self._h = float(to_angle) % 360
        self._sprite()
        _refresh(self._speed, True)

    seth = setheading

    def home(self):
        self.goto(0, 0)
        self.setheading(0)

    def circle(self, radius, extent=None, steps=None):
        if extent is None:
            extent = 360
        if steps is None:
            frac = abs(extent) / 360.0
            steps = 1 + int(min(11 + abs(radius) / 6.0, 59.0) * frac)
        w = 1.0 * extent / steps
        w2 = 0.5 * w
        l = 2.0 * radius * _math.sin(_math.radians(w2))
        if radius < 0:
            l, w, w2 = -l, -w, -w2
        self._h = (self._h + w2) % 360
        for i in range(steps):
            r = _math.radians(self._h)
            self._go(self._x + l * _math.cos(r), self._y + l * _math.sin(r), small=True)
            self._h = (self._h + w) % 360
        self._h = (self._h - w2) % 360
        self._sprite()

    def dot(self, size=None, *color):
        if size is None:
            size = max(self._ps + 4, 2 * self._ps)
        c = _colargs(color) if color else self._pc
        _cmd("D", self._id, _num(self._x), _num(self._y), size, c)
        _refresh(self._speed, True)

    def stamp(self):
        global _idc
        _idc += 1
        _cmd("ST", self._id, _idc, _num(self._x), _num(self._y), _num(self._h), self._shape,
             self._pc, self._fc, self._sw, self._sl)
        _refresh(self._speed, True)
        return _idc

    def clearstamp(self, stampid):
        _cmd("CS", stampid)
        _refresh(0)

    def clearstamps(self, n=None):
        _cmd("CSA", self._id)
        _refresh(0)

    def write(self, arg, move=False, align="left", font=("Arial", 8, "normal")):
        fam, size, style = (list(font) + ["Arial", 8, "normal"][len(font):])[:3]
        _cmd("W", self._id, _num(self._x), _num(self._y), str(arg), str(align), str(fam), int(size), str(style), self._pc)
        if move:
            self._x += len(str(arg)) * int(size) * 0.9
            self._sprite()
        _refresh(self._speed, True)

    # 状態
    def position(self):
        return (self._x, self._y)

    pos = position

    def xcor(self):
        return self._x

    def ycor(self):
        return self._y

    def heading(self):
        return self._h

    def _xy(self, x, y):
        if y is None:
            if isinstance(x, Turtle):
                return x._x, x._y
            return x[0], x[1]
        return x, y

    def towards(self, x, y=None):
        x, y = self._xy(x, y)
        return _math.degrees(_math.atan2(y - self._y, x - self._x)) % 360

    def distance(self, x, y=None):
        x, y = self._xy(x, y)
        return _math.hypot(x - self._x, y - self._y)

    # ペン
    def penup(self):
        self._pen = False

    pu = up = penup

    def pendown(self):
        self._pen = True

    pd = down = pendown

    def isdown(self):
        return self._pen

    def pensize(self, width=None):
        if width is None:
            return self._ps
        self._ps = width

    width = pensize

    def speed(self, speed=None):
        names = {"fastest": 0, "fast": 10, "normal": 6, "slow": 3, "slowest": 1}
        if speed is None:
            return self._speed
        if isinstance(speed, str):
            speed = names.get(speed, 6)
        speed = int(speed)
        if speed > 10 or speed < 0.5:
            speed = 0
        self._speed = speed

    def color(self, *args):
        if not args:
            return (self._pc, self._fc)
        if len(args) == 1:
            self._pc = self._fc = _col(args[0])
        elif len(args) == 2:
            self._pc, self._fc = _col(args[0]), _col(args[1])
        else:
            self._pc = self._fc = _col(tuple(args))
        self._sprite()

    def pencolor(self, *args):
        if not args:
            return self._pc
        self._pc = _colargs(args)
        self._sprite()

    def fillcolor(self, *args):
        if not args:
            return self._fc
        self._fc = _colargs(args)
        self._sprite()

    def filling(self):
        return self._filling

    def begin_fill(self):
        self._filling = True
        self._poly = [[_num(self._x), _num(self._y)]]
        _cmd("M", self._id)

    def end_fill(self):
        if self._filling and self._poly and len(self._poly) > 2:
            _cmd("F", self._id, self._poly, self._fc)
            _refresh(self._speed, True)
        self._filling = False
        self._poly = None

    def clear(self):
        _cmd("CL", self._id)
        _refresh(0)

    def reset(self):
        self.clear()
        self._x = self._y = self._h = 0.0
        self._pen = True
        self._pc = self._fc = "black"
        self._ps = 1
        self._sw = self._sl = 1.0
        self._sprite()

    # 見た目
    def showturtle(self):
        self._vis = True
        self._sprite()
        _refresh(0)

    st = showturtle

    def hideturtle(self):
        self._vis = False
        self._sprite()
        _refresh(0)

    ht = hideturtle

    def isvisible(self):
        return self._vis

    def shape(self, name=None):
        if name is None:
            return self._shape
        if name not in ("classic", "arrow", "turtle", "circle", "square", "triangle", "blank") and name not in _shapes and name not in _A["img"]:
            raise TurtleGraphicsError("形 %r は使えません（classic・arrow・turtle・circle・square・triangle と、このアプリの画像（%s）が使えます）" % (name, "、".join(_A["img"])))
        self._shape = name
        self._sprite()

    def shapesize(self, stretch_wid=None, stretch_len=None, outline=None):
        if stretch_wid is None and stretch_len is None:
            return (self._sw, self._sl, 1)
        if stretch_wid is not None and stretch_len is None:
            stretch_len = stretch_wid
        if stretch_wid is None:
            stretch_wid = self._sw
        self._sw, self._sl = float(stretch_wid), float(stretch_len)
        self._sprite()

    turtlesize = shapesize

    # クリック
    def onclick(self, fun, btn=1, add=None):
        global _tclick
        _tclick = [(t, f) for (t, f) in _tclick if t is not self]
        if fun is not None:
            _tclick.append((self, fun))

    def ondrag(self, fun, btn=1, add=None):
        pass

    def onrelease(self, fun, btn=1, add=None):
        pass

    def _hit(self, x, y):
        r = 24 if self._shape in _A["img"] else 10
        return self._vis and _math.hypot(x - self._x, y - self._y) <= r * max(self._sw, self._sl) + 4

    # そのほか
    def clone(self):
        t = Turtle(self._shape, visible=self._vis)
        for k in ("_x", "_y", "_h", "_pen", "_pc", "_fc", "_ps", "_sw", "_sl", "_speed"):
            setattr(t, k, getattr(self, k))
        t._sprite()
        return t

    def getscreen(self):
        return Screen()

    def setundobuffer(self, size):
        pass

    def undo(self):
        pass

    def degrees(self, fullcircle=360.0):
        pass


RawTurtle = Pen = Turtle


# ---------------------------------------------------------------- スクリーン
class _Screen:
    def __init__(self):
        self._turtles = []
        self._bg = "white"

    def setup(self, width=0.5, height=0.75, startx=None, starty=None):
        global _W, _H
        w = int(1000 * width) if isinstance(width, float) and width <= 1 else int(width)
        h = int(800 * height) if isinstance(height, float) and height <= 1 else int(height)
        _W, _H = max(200, min(w, 1200)), max(150, min(h, 900))
        _start()
        _cmd("SIZE", _W, _H)
        _refresh(0)

    def bgpic(self, picname=None):
        global _bgpic
        if picname is None:
            return _bgpic
        if picname != "nopic" and picname not in _A["bg"] and picname not in _A["img"]:
            raise TurtleGraphicsError("背景の画像 %r はありません。使える背景：%s" % (picname, "、".join(_A["bg"])))
        _bgpic = picname
        _cmd("BGP", "" if picname == "nopic" else picname)
        _refresh(0)

    def screensize(self, canvwidth=None, canvheight=None, bg=None):
        if bg is not None:
            self.bgcolor(bg)
        return (_W, _H)

    def bgcolor(self, *args):
        if not args:
            return self._bg
        self._bg = _colargs(args)
        _cmd("BG", self._bg)
        _refresh(0)

    def title(self, titlestring):
        _cmd("TI", str(titlestring))

    def tracer(self, n=None, delay=None):
        global _tracer_n
        if n is None:
            return _tracer_n
        _tracer_n = n
        if n:
            _flush()

    def update(self):
        _flush()
        _poll(0)

    def delay(self, delay=None):
        return 0

    def onscreenclick(self, fun, btn=1, add=None):
        if fun is None:
            _sclick.pop(btn, None)
        else:
            _sclick[btn] = fun

    onclick = onscreenclick

    def onkeypress(self, fun, key=None):
        if fun is None:
            _kpress.pop(key, None)
        else:
            _kpress[key] = fun

    onkey = onkeypress

    def onkeyrelease(self, fun, key=None):
        if fun is None:
            _krelease.pop(key, None)
        else:
            _krelease[key] = fun

    def listen(self, xdummy=None, ydummy=None):
        pass

    def ontimer(self, fun, t=0):
        global _tseq
        _tseq += 1
        _heapq.heappush(_timers, (_time.time() * 1000 + t, _tseq, fun))

    def mainloop(self):
        mainloop()

    done = mainloop

    def exitonclick(self):
        _sclick[1] = lambda x, y: self.bye()
        mainloop()

    def bye(self):
        global _running
        _running = False
        _sclick.clear()
        _kpress.clear()
        _krelease.clear()
        _tclick.clear()
        _timers.clear()

    def window_width(self):
        return _W

    def window_height(self):
        return _H

    def colormode(self, cmode=None):
        global _cmode
        if cmode is None:
            return _cmode
        _cmode = 255 if cmode == 255 else 1.0

    def register_shape(self, name, shape=None):
        if shape is None:
            if name in _A["img"] or name in _A["bg"]:
                return
            raise TurtleGraphicsError("画像 %r はありません。このアプリに入っている画像（%s）だけが使えます" % (name, "、".join(_A["img"])))
        pts = [[float(p[0]), float(p[1])] for p in shape]
        _shapes[name] = pts
        _cmd("SH", name, pts)

    addshape = register_shape

    def getshapes(self):
        return ["arrow", "blank", "circle", "classic", "square", "triangle", "turtle"] + list(_shapes) + list(_A["img"])

    def textinput(self, title, prompt):
        _flush()
        return input(str(prompt) + " > ")

    def numinput(self, title, prompt, default=None, minval=None, maxval=None):
        _flush()
        while True:
            s = input(str(prompt) + " > ")
            if s.strip() == "" and default is not None:
                return default
            try:
                v = float(s)
            except ValueError:
                print("数を入力してください")
                continue
            if (minval is not None and v < minval) or (maxval is not None and v > maxval):
                print("範囲の外です")
                continue
            return v

    def clear(self):
        _cmd("CA")
        for t in self._turtles:
            t._vis = False
        self._turtles = []
        self.bye()
        _refresh(0)

    clearscreen = clear

    def reset(self):
        for t in self._turtles:
            t.reset()

    resetscreen = reset

    def turtles(self):
        return list(self._turtles)

    def mode(self, mode=None):
        return "standard"

    def getcanvas(self):
        raise TurtleGraphicsError("この画面では getcanvas は使えません")


def Screen():
    global _screen
    if _screen is None:
        _screen = _Screen()
    return _screen


TurtleScreen = _Screen


# ---------------------------------------------------------------- イベント
def _poll(timeout_ms):
    global _in_dispatch
    if _in_dispatch:
        return
    s = str(_js.trtEvents(int(timeout_ms)))
    if not s:
        return
    _in_dispatch = True
    try:
        for line in s.split("\\n"):
            if not line:
                continue
            p = line.split("\\t")
            if p[0] == "c":
                x, y, btn = float(p[1]), float(p[2]), int(p[3])
                for t, f in list(_tclick):
                    if btn == 1 and t._hit(x, y):
                        f(x, y)
                f = _sclick.get(btn)
                if f:
                    f(x, y)
            elif p[0] == "k":
                f = _kpress.get(p[1]) or _kpress.get(None)
                if f:
                    f()
            elif p[0] == "u":
                f = _krelease.get(p[1]) or _krelease.get(None)
                if f:
                    f()
    finally:
        _in_dispatch = False


def _has_handlers():
    return bool(_sclick or _kpress or _krelease or _tclick or _timers)


def mainloop():
    """クリック・キー・タイマーを待ち続ける（「止める」を押すか bye() で終わる）"""
    global _running
    _flush()
    if not _has_handlers():
        return
    if not _live():
        print("この画面では、クリックやキーを受け取れません。GitHub Pages で公開したページで開いてください。")
        return
    _running = True
    while _running and _has_handlers():
        _flush()
        now = _time.time() * 1000
        while _timers and _timers[0][0] <= now:
            _, _, f = _heapq.heappop(_timers)
            f()
            _flush()
            now = _time.time() * 1000
        if not _running or not _has_handlers():
            break
        wait = 300
        if _timers:
            wait = max(0, min(300, _timers[0][0] - now))
        _poll(wait)
    _flush()


done = mainloop


# ---------------------------------------------------------------- 関数としても使えるようにする
_pen = None


def _getpen():
    global _pen
    if _pen is None:
        _pen = Turtle()
    return _pen


def _make_t(name):
    def f(*a, **k):
        return getattr(_getpen(), name)(*a, **k)
    f.__name__ = name
    return f


def _make_s(name):
    def f(*a, **k):
        return getattr(Screen(), name)(*a, **k)
    f.__name__ = name
    return f


for _n in ["forward", "fd", "back", "bk", "backward", "right", "rt", "left", "lt", "goto", "setpos",
           "setposition", "setx", "sety", "setheading", "seth", "home", "circle", "dot", "stamp",
           "clearstamp", "clearstamps", "write", "speed", "position", "pos", "xcor", "ycor", "heading",
           "towards", "distance", "penup", "pu", "up", "pendown", "pd", "down", "pensize", "width",
           "isdown", "color", "pencolor", "fillcolor", "filling", "begin_fill", "end_fill", "reset",
           "clear", "showturtle", "st", "hideturtle", "ht", "isvisible", "shape", "shapesize",
           "turtlesize", "onclick", "ondrag", "onrelease", "teleport", "undo", "setundobuffer", "clone"]:
    globals()[_n] = _make_t(_n)
    __all__.append(_n)
for _n in ["setup", "screensize", "bgpic", "bgcolor", "title", "tracer", "update", "delay", "onscreenclick",
           "onkey", "onkeyrelease", "onkeypress", "listen", "ontimer", "exitonclick", "bye",
           "window_width", "window_height", "colormode", "register_shape", "addshape", "getshapes",
           "textinput", "numinput", "clearscreen", "resetscreen", "turtles", "mode"]:
    globals()[_n] = _make_s(_n)
    __all__.append(_n)
`;

onmessage=async e=>{
  const m=e.data;
  if(m.t==='init'){
    if(m.assets)assetNames=JSON.stringify(m.assets);
    if(m.sab){i32=new Int32Array(m.sab,0,8);u8=new Uint8Array(m.sab,32,16384);kb=new Uint8Array(m.sab,32+16384,1024);ev=new Uint8Array(m.sab,32+16384+1024,4096)}
    try{
      py=await loadPyodide();
      py.setStdout({write:b=>{postMessage({t:'out',s:dec.decode(b)});return b.length}});
      py.setStderr({write:b=>{postMessage({t:'err',s:dec.decode(b)});return b.length}});
      py.setStdin({stdin:readLine});
      py.FS.writeFile('/home/pyodide/screen.py',SCREEN_PY);
      py.FS.writeFile('/home/pyodide/turtle.py',TURTLE_PY);
      py.FS.writeFile('/home/pyodide/sound.py',SOUND_PY);
      py.runPython('import time, js, sys\ntime.sleep = lambda s=0: js.pySleep(s)\nif "/home/pyodide" not in sys.path: sys.path.insert(0, "/home/pyodide")');
      postMessage({t:'ready',v:py.version,live:!!i32});
    }catch(e){postMessage({t:'fatal',s:String(e)})}
    return;
  }
  if(m.t==='analyze'){
    try{const g=py.toPy({});py.runPython(ANA_PY,{globals:g});const f=g.get('_analyze');postMessage({t:'analysis',s:f(m.code)});f.destroy();g.destroy()}catch(e){postMessage({t:'analysis',s:JSON.stringify({error:String(e.message||e)})})}
    return;
  }
  if(m.t==='run'){
    queue=(m.lines||'').split('\n');if(queue.length&&queue[queue.length-1]==='')queue.pop();
    const t0=performance.now();let err=false;
    const g=py.toPy({'__name__':'__main__'});
    try{py.runPython('import sys\nsys.modules.pop("screen", None)\nsys.modules.pop("turtle", None)\nsys.modules.pop("sound", None)');py.runPython(m.code,{globals:g,filename:'<プログラム>'})}
    catch(e){err=true;postMessage({t:'error',s:String(e.message||e)})}
    finally{try{g.destroy()}catch(_){}}
    postMessage({t:'done',ms:performance.now()-t0,err});
  }
};
