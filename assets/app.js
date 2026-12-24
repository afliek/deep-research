
(function(){
"use strict";
const {jsx:_jsx, jsxs:_jsxs, Fragment:_Fragment}=window.PiCodeAstryx.require("react/jsx-runtime");
const {useEffect, useRef, useState}=window.PiCodeAstryx.require("react");
const {HStack, VStack, IconButton, Switch}=window.PiCodeAstryx.require("@astryxdesign/core");
const {
  Orbit, ArrowLeft, ArrowRight, ChevronDown, ChevronsLeft, ChevronsRight, Pause, Play,
  Maximize, Minimize, Plus, Minus, Volume2, VolumeX, LocateFixed, SlidersHorizontal,
  X, Mouse, MousePointerClick, ZoomIn, CircleHelp, RotateCcw, Move, Hand, Moon
}=window.PiCodeAstryx.require("lucide-react");

const {app, names, lookup, speedNames, sound}=window.Orrery;
const stops=[null,...names.slice(0,9)];

function Control({label, icon, onClick, skin="", active=false, disabled=false}){
  return _jsx('span', { className: "round-control "+skin+(active?" on":""), children: 
    _jsx(IconButton, { size: "lg", variant: "ghost", label: label, tooltip: label, icon: icon, isDisabled: disabled, onClick: onClick,})
  });
}
function Clock({state,open,toggle}){
  const {paused,rate,reverse}=state;
  return _jsx('section', { className: "timebar", 'aria-label': "模拟时间", children: 
    _jsxs(HStack, { className: "clock surface" , vAlign: "center", gap: 0, children: [
      _jsx(Control, { label: "减慢时间", icon: _jsx(ChevronsLeft, {}), disabled: rate===0, onClick: ()=>app.changeRate(rate-1),})
      , _jsx('span', { className: "play", children: _jsx(IconButton, { size: "md", variant: "primary", label: paused?"继续模拟":"暂停模拟", tooltip: paused?"继续模拟":"暂停模拟", icon: paused?_jsx(Play, {}):_jsx(Pause, {}), onClick: ()=>app.pause(),})})
      , _jsx(Control, { label: "加快时间", icon: _jsx(ChevronsRight, {}), disabled: rate===speedNames.length-1, onClick: ()=>app.changeRate(rate+1),})
      , _jsx('i', { className: "rule",})
      , _jsxs('button', { type: "button", className: "speed-label", 'aria-expanded': open, 'aria-label': "设置模拟速度", onClick: toggle, children: [reverse?"倒放 ":"", speedNames[rate], " / 秒"  , _jsx(ChevronDown, { size: 14,})]})
    ]})
  });
}
function SpeedPanel({state,close}){
  const [elapsed,setElapsed]=useState(app.days);
  useEffect(()=>{const id=setInterval(()=>setElapsed(app.days),300);return ()=>clearInterval(id);},[]);
  return _jsx('section', { className: "popup speed-panel" , 'aria-label': "模拟速度", children: 
    _jsxs(VStack, { gap: 3, children: [
      _jsxs(HStack, { justify: "between", vAlign: "center", children: [_jsx('h2', { children: "模拟速度"}), _jsx(Control, { skin: "mini", icon: _jsx(X, {}), label: "关闭时间设置", onClick: close,})]})
      , _jsx('small', { children: "现实中的一秒对应"})
      , _jsx('div', { className: "presets", children: speedNames.map((text,i)=>_jsx('button', { className: "preset"+(state.rate===i?" chosen":""), 'aria-pressed': state.rate===i, onClick: ()=>app.changeRate(i), children: text}, text))})
      , _jsx(Switch, { label: "时间倒流", labelPosition: "start", labelSpacing: "spread", width: "100%", size: "sm", value: state.reverse, onChange: ()=>app.rewind(),})
      , _jsx('div', { className: "split",})
      , _jsxs(HStack, { justify: "between", vAlign: "center", children: [_jsxs('small', { children: ["相对起点 " , elapsed.toFixed(1), " 天" ]}), _jsxs('button', { className: "quiet", onClick: ()=>{app.restart();close();}, children: [_jsx(RotateCcw, {}), "重置"]})]})
    ]})
  });
}
function DisplayPanel({state,close}){
  const [help,setHelp]=useState(false);
  const switches=[["labels","天体名称"],["orbits","公转轨道"],["belt","小行星带"],["cruise","自动环视"]];
  return _jsx('section', { className: "popup settings-panel" , 'aria-label': "显示设置", children: 
    _jsxs(VStack, { gap: 4, children: [
      _jsxs(HStack, { vAlign: "center", justify: "between", children: [_jsx('h2', { children: help?"操作与说明":"显示设置"}), _jsx(Control, { skin: "mini", icon: _jsx(X, {}), label: "关闭显示设置", onClick: close,})]})
      , help?_jsxs(VStack, { gap: 3, children: [
        _jsx('p', { children: "拖动或按方向键旋转视角，滚动鼠标或双指捏合缩放。点击天体查看资料，按 Esc 返回全景。"  })
        , _jsx('p', { children: "空格暂停或继续。时间栏可调速、倒放，也可重置到初始位置。"})
        , _jsx('div', { className: "split",})
        , _jsx('p', { children: "公转按周期模拟。尺寸和轨道间距已缩放，自转速度和起始位置用于演示，不代表实时星历。"})
        , _jsx('small', { children: "纹理经 Solar System Scope 公开素材改编，采用 CC BY 4.0 许可。"        })
        , _jsxs('button', { className: "quiet", onClick: ()=>setHelp(false), children: [_jsx(ArrowLeft, {}), "返回设置"]})
      ]}):_jsxs(_Fragment, { children: [
        switches.map(([key,label])=>_jsx(Switch, { size: "sm", label: label, labelPosition: "start", labelSpacing: "spread", width: "100%", value: state.opts[key], onChange: value=>app.options({[key]:value}),}, key))
        , _jsx('div', { className: "split",})
        , _jsxs('button', { className: "quiet", onClick: ()=>setHelp(true), children: [_jsx(CircleHelp, {}), "操作与说明"]})
      ]})
    ]})
  });
}
function Profile({body:p}){
  const pair=p.id==="earth"||p.id==="moon";
  const back=()=>app.go(null);
  return _jsxs('aside', { className: "profile"+(pair?" pair":""), 'aria-label': p.name+"资料", style: {"--planet":p.accent}, children: [
    _jsx(Control, { label: "关闭资料并返回全景", icon: _jsx(X, {}), skin: "mini close" , onClick: back,})
    , _jsxs(HStack, { vAlign: "center", gap: 3, children: [_jsx('h2', { children: p.name}), _jsx('span', { className: "roman", children: p.en})]})
    , _jsx('span', { className: "kind", children: p.type})
    , _jsx('p', { children: p.intro})
    , _jsx('dl', { className: "facts", children: p.facts.map(([title,val])=>_jsxs('div', { className: "fact", children: [_jsx('dt', { children: title}), _jsx('dd', { children: val})]}, title))})
    , _jsxs(HStack, { className: "profile-actions", vAlign: "center", justify: "between", children: [
      _jsxs('button', { className: "quiet back" , onClick: back, children: [_jsx(ArrowLeft, {}), "返回全景"]})
      , pair&&_jsx('button', { className: "quiet moon-link" , onClick: ()=>app.go(p.id==="earth"?"moon":"earth"), children: p.id==="earth"?_jsxs(_Fragment, { children: [_jsx(Moon, {}), "探索月球"]}):_jsxs(_Fragment, { children: ["回到地球", _jsx(ArrowRight, {})]})})
    ]})
  ]});
}
function Dock({selected}){
  const ref=useRef(null);
  const current=selected==="moon"?"earth":selected;
  useEffect(()=>{
    const node=ref.current;
    if(node&&node.scrollWidth>node.clientWidth){
      const b=node.querySelector(".active");
      if(b)node.scrollLeft=b.offsetLeft-(node.clientWidth-b.offsetWidth)/2;
    }
  },[current]);
  return _jsx('nav', { className: "dock", ref: ref, 'aria-label': "天体导航", children: 
    stops.map(p=>{
      const id=p?p.id:null,active=id===current;
      return _jsxs('button', { type: "button", className: "stop"+(active?" active":""), 'data-target': id||"overview",
        'aria-pressed': active, onClick: ()=>app.go(id), onPointerEnter: ()=>app.highlight(id), onPointerLeave: ()=>app.highlight(null), children: [
        _jsx('span', { className: "face", 'aria-hidden': "true", children: p?_jsx('span', { className: "portrait", style: {"--index":p.i},}):_jsx(Orbit, {})})
        , _jsx('span', { children: p?p.name:"全景"})
      ]}, id||"overview");
    })
  });
}
function App(){
  const [state,setState]=useState(()=>app.state());
  const [panel,setPanel]=useState(null);
  const [muted,setMuted]=useState(true);
  const [expanded,setExpanded]=useState(false);
  const [immersive,setImmersive]=useState(false);
  const [notice,setNotice]=useState("");
  const last=useRef(null);
  const close=()=>setPanel(null);
  const toggle=p=>setPanel(v=>v===p?null:p);
  useEffect(()=>app.subscribe(setState),[]);
  useEffect(()=>{
    if(last.current!==state.selected){
      if(state.selected)sound.chime(lookup[state.selected].i);
      last.current=state.selected;close();
    }
  },[state.selected]);
  useEffect(()=>{
    const escape=e=>{
      if(e.key!=="Escape")return;
      if(panel)close();else if(immersive)setImmersive(false);else if(state.selected)app.go(null);
    };
    const outside=e=>{if(panel&&!e.target.closest(".popup, .timebar, .display-button"))close();};
    const onFull=()=>setExpanded(Boolean(document.fullscreenElement));
    document.addEventListener("keydown",escape);document.addEventListener("pointerdown",outside);document.addEventListener("fullscreenchange",onFull);
    return ()=>{document.removeEventListener("keydown",escape);document.removeEventListener("pointerdown",outside);document.removeEventListener("fullscreenchange",onFull);};
  },[panel,immersive,state.selected]);
  const fullscreen=async()=>{
    if(document.fullscreenElement){await document.exitFullscreen();return;}
    try{if(document.fullscreenEnabled&&document.documentElement.requestFullscreen){await document.documentElement.requestFullscreen();return;}}catch (e2){}
    setImmersive(true);close();
  };
  const audio=async()=>{
    try{await sound.change(muted);setMuted(!muted);}catch (e3){setNotice("当前浏览器无法播放环境音");setTimeout(()=>setNotice(""),2500);}
  };
  if(immersive)return _jsx(Control, { skin: "surface exit-immersive" , icon: _jsx(Minimize, {}), label: "退出沉浸模式", onClick: ()=>setImmersive(false),});
  return _jsxs(_Fragment, { children: [
    _jsxs(HStack, { as: "header", className: "masthead", vAlign: "center", justify: "between", children: [
      _jsxs('div', { className: "brand", children: [
        _jsx('span', { className: "insignia", 'aria-hidden': "true", children: _jsx('i', {})})
        , _jsxs(VStack, { className: "titles", gap: 0, children: [_jsx('h1', { children: "太阳系漫游"}), _jsx('span', { className: "english", children: "SOLAR SYSTEM" })]})
      ]})
      , _jsxs(HStack, { className: "controls", vAlign: "center", children: [
        _jsx(Control, { label: muted?"开启环境音":"关闭环境音", icon: muted?_jsx(VolumeX, {}):_jsx(Volume2, {}), active: !muted, skin: "surface audio" , onClick: audio,})
        , _jsx(Control, { label: "显示设置", icon: _jsx(SlidersHorizontal, {}), active: panel==="settings", skin: "surface display-button" , onClick: ()=>toggle("settings"),})
        , _jsx(Control, { label: expanded?"退出全屏":"全屏显示", icon: expanded?_jsx(Minimize, {}):_jsx(Maximize, {}), skin: "surface", onClick: fullscreen,})
      ]})
    ]})
    , _jsx(Clock, { state: state, open: panel==="speed", toggle: ()=>toggle("speed"),})
    , panel==="settings"&&_jsx(DisplayPanel, { state: state, close: close,})
    , panel==="speed"&&_jsx(SpeedPanel, { state: state, close: close,})
    , _jsxs(VStack, { className: "camera-tools", hAlign: "center", gap: 3, children: [
      _jsxs(VStack, { className: "surface zoom-pair" , hAlign: "center", gap: 0, children: [
        _jsx(Control, { label: "放大", icon: _jsx(Plus, {}), onClick: ()=>app.zoom(1.3),})
        , _jsx('span', { className: "line",})
        , _jsx(Control, { label: "缩小", icon: _jsx(Minus, {}), onClick: ()=>app.zoom(1/1.3),})
      ]})
      , _jsx(Control, { label: "重置视角", icon: _jsx(LocateFixed, {}), skin: "surface", onClick: ()=>app.recenter(),})
    ]})
    , state.selected?_jsx(Profile, { body: lookup[state.selected],}, state.selected):_jsxs(HStack, { className: "hints", vAlign: "center", gap: 4, children: [
      _jsxs('span', { className: "mouse", children: [_jsx(Mouse, {}), "拖动旋转"]}), _jsx('b', {}), _jsxs('span', { className: "mouse", children: [_jsx(ZoomIn, {}), "滚轮缩放"]}), _jsx('b', {})
      , _jsxs('span', { className: "mouse", children: [_jsx(MousePointerClick, {}), "点击天体探索"]})
      , _jsxs('span', { className: "touch", children: [_jsx(Hand, {}), "单指旋转"]}), _jsxs('span', { className: "touch", children: [_jsx(Move, {}), "双指缩放"]}), _jsx('span', { className: "touch", children: "轻触天体探索"})
    ]})
    , _jsx(Dock, { selected: state.selected,})
    , notice&&_jsx('div', { className: "toast", role: "status", children: notice})
  ]});
}

window.PiCodeAstryx.mount(App,document.getElementById("root"));
})();
