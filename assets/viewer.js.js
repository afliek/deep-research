
'use strict';
((O,T)=>{
  const {names,lookup,rad,tau,clamp,mix,smooth,positionAt}=O;
  const ZERO=new T.Vector3();
  const unit=()=>new T.Vector3();
  const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
  const shortAngle=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
  const azimuth=p=>Math.atan2(-p.pos.x,-p.pos.z);
  const speedSteps=[1/24,.25,1,3,10,30];
  const speedNames=['1 小时','6 小时','1 天','3 天','10 天','30 天'];
  O.speedNames=speedNames;
  const activeInterval=1000/60;
  const clickable='button,input,a,[role="slider"],[role="switch"]';

  // 用初始的轨道位置求安全取景范围，模拟运行中不随行星位置改变缩放。
  function composition(w,h){
    const ar=w/h;
    const tiny=h<520,portrait=w<680&&h>=520,twoRows=w<550&&h>=620;
    const top=tiny?58:portrait?123:86;
    const bottom=tiny?80:portrait?(twoRows?158:104):h<680?110:145;
    const roll=-rad*((tiny?6:10)+67*(1-smooth(.48,1.38,ar)));
    const pitch=rad*(tiny?16:21+9.5*smooth(.45,.96,ar)*(1-smooth(1,1.90,ar)));
    const centerY=(top+h-bottom)/2-(portrait?0:tiny?0:6);
    const fov=18, focal=h*.5/Math.tan(.5*fov*rad);
    const sx=Math.sin(roll),cx=Math.cos(roll),cy=Math.cos(pitch),sy=Math.sin(pitch);
    let dist=0;
    for(const p of names){
      if(p.parent)continue;
      const {x,y,z}=p.initial,dy=y*cy-z*sy;
      const u=x*cx+dy*sx,v=x*sx-dy*cx,depth=y*sy+z*cy;
      const pad=portrait?12:Math.min(58,w*.044);
      const bx=Math.max(w*.31,w/2-pad),by=Math.max(68,v<0?centerY-top:h-bottom-centerY);
      let xExtent=(p.id==='saturn'?2.18:1.13)*p.radius;
      let yExtent=(p.id==='saturn'?1.66:1.06)*p.radius;
      const limitX=depth+focal*(Math.abs(u)+xExtent)/bx;
      const limitY=depth+focal*(Math.abs(v)+yExtent)/by;
      dist=Math.max(dist,limitX,limitY);
    }
    const fit=Math.min(focal/dist,Math.min(w/(portrait?60:131),h/Math.max(66,91-(ar-1)*14)));
    const scale=fit*(portrait?.976:.974);
    return {yaw:0,pitch,roll,distance:focal/scale,scale,cx:w/2,cy:centerY,focal,fov,top,bottom,tiny,portrait,twoRows};
  }
  function nearFrame(p,w,h,home){
    const stacked=w<730&&h>=520;
    const deck=home.twoRows?158:home.tiny?77:105;
    const panel=stacked?0:home.tiny?Math.min(w*.37,285):clamp(w*.282,278,344);
    const right=stacked?0:home.tiny?30:64;
    const cx=stacked?w*.5:w*.5+(panel-right)*.5+Math.min(56,w*.042);
    const top=stacked?home.top:home.top-6;
    const info=stacked?Math.min(h*.268,224):0;
    const height=Math.max(80,h-top-deck-info-(stacked?18:22));
    const width=Math.min(w-panel-right-20,2*(w-cx-right));
    const extent=Math.min(height,width);
    const r=p.id==='saturn'?Math.min(.22*width,.32*height)*.87:p.id==='earth'?Math.min(extent*.319,width*.21):extent*(p.id==='sun'?.325:.375);
    return {cx,cy:top+height*.5,distance:Math.max(home.focal*p.radius/Math.max(28,r),p.radius*3.8)};
  }

  // 画面标注是可点击、可聚焦的原生按钮，随投影移动并避开彼此与球体。
  class Labels {
    constructor(stage,go){
      const wrap=document.createElement('div');wrap.className='sky-labels';
      for(const p of names){
        const tag=document.createElement('button');tag.type='button';tag.className='sky-label';
        tag.style.setProperty('--planet',p.accent);tag.dataset.id=p.id;tag.setAttribute('aria-label','查看'+p.name);
        tag.textContent=p.name;tag.hidden=true;
        tag.addEventListener('click',e=>{if(!e.detail)go(p.id);});
        p.tag=tag;p.screen={visible:false,x:0,y:0,r:0,depth:1};wrap.appendChild(tag);
      }
      this.ring=document.createElement('div');this.ring.className='marker';this.ring.hidden=true;
      wrap.appendChild(this.ring);stage.appendChild(wrap);
    }
    layout(f,selected){
      const {opts,w,h,home,hovered,focus}=f;
      const rects=[];
      const ratio=w/h,railY=(w<=980&&ratio>=.875&&ratio<=1.20?.62:.48)*h;
      const railX=w-(home.portrait||home.tiny?55:w<=1000?74:82);
      const railHalf=home.portrait||home.tiny?62:78;
      const vm=f.camera.matrixWorldInverse.elements;
      const showFocus=focus>.5||selected;
      const items=[...names].sort((p,q)=>Number(q.id===hovered)-Number(p.id===hovered)||p.screen.depth-q.screen.depth);
      for(const p of items){
        const t=p.tag,s=p.screen,hot=hovered===p.id;
        const lunar=p.id==='moon';
        const requested=hot||opts.labels&&(!lunar||selected==='earth'||s.r>11);
        if(!s.visible||!requested||p.alpha<.66||(showFocus&&!(lunar&&selected==='earth'&&focus>.93))||s.y<8||s.y>h||s.x<2||s.x>w-2){t.hidden=true;continue;}
        const above=s.y<home.cy-14;
        const compact=w<720||home.tiny;
        const span=(p.name.length===3?25:19)+(compact?-3:0),hh=10;
        const axisY=p.axis.x*vm[1]+p.axis.y*vm[5]+p.axis.z*vm[9];
        const gap=(compact?14:19)+(p.id==='sun'?5:0);
        const r=s.r*(p.id==='saturn'?Math.max(1,2.43*Math.sqrt(Math.max(0,1-axisY*axisY))):1);
        const far=r+gap;
        let target=null;
        const x=clamp(s.x,span+4,w-span-4);
        const y1=above?s.y-far:s.y+far,y2=2*s.y-y1;
        const side=s.x<w/2?-1:1;
        const offset=(p.id==='saturn'?2*s.r:r)+span+8;
        const list=[[x,y1],[x,y2],[x+side*offset,s.y],[x-side*offset,s.y],[x+side*offset*.8,y1],[x-side*offset*.8,y1]];
        const bottom=h-home.bottom+(home.portrait?(home.twoRows?0:-14):home.tiny?0:12);
        const top=home.top-6;
        const covered=names.some(q=>q!==p&&q.alpha>.65&&q.screen.visible&&q.screen.depth<s.depth&&Math.hypot(q.screen.x-s.x,q.screen.y-s.y)<q.screen.r-.18*s.r);
        if(covered){t.hidden=true;continue;}
        for(const [bx,by] of list){
          if(by<top+hh||by>bottom-hh||bx<span+6||bx>w-span-6)continue;
          if(bx+span>railX&&Math.abs(by-railY)<railHalf)continue;
          if(rects.some(([px,py,rw])=>Math.abs(px-bx)<span+rw+4&&Math.abs(py-by)<25))continue;
          if(names.some(q=>q!==p&&q.alpha>.5&&q.screen.visible&&Math.hypot(Math.max(0,Math.abs(q.screen.x-bx)-span),Math.max(0,Math.abs(q.screen.y-by)-8))<q.screen.r+4))continue;
          target=[bx,by];break;
        }
        if(!target){t.hidden=true;continue;}
        rects.push([target[0],target[1],span]);
        t.hidden=false;
        t.classList.toggle('lit',hot);
        t.style.transform=`translate3d(${Math.round(target[0])-28}px,${Math.round(target[1])-14}px,0)`;
      }
      const hp=lookup[hovered];
      const visible=hp&&!selected&&hp.screen.visible&&hp.alpha>.7;
      this.ring.hidden=!visible;
      if(visible){
        const s=hp.screen, d=s.r*2+17;
        this.ring.style.width=this.ring.style.height=d+'px';
        this.ring.style.transform=`translate3d(${s.x-d/2}px,${s.y-d/2}px,0)`;
        this.ring.style.setProperty('--planet',hp.accent);
      }
    }
  }

  // 在设置 src 前注册事件。某些浏览器能正常触发 load，但 decode() 一直不返回。
  function loadImage(src, limit){
    return new Promise(resolve=>{
      if(!src){resolve(null);return;}
      const img=new Image();
      const timer=setTimeout(()=>finish(img.complete),limit);
      function finish(ok){
        clearTimeout(timer);
        img.onload=img.onerror=null;
        resolve(ok && img.naturalWidth>0 && img.naturalHeight>0 ? img : null);
      }
      img.onload=()=>finish(true);
      img.onerror=()=>finish(false);
      img.src=src;
      if(img.complete && img.naturalWidth>0)finish(true);
    });
  }

  class Simulation {
    constructor(stage){
      this.stage=stage;
      this.camera=new T.PerspectiveCamera(18,1,.025,4000);
      this.home=composition(window.innerWidth,window.innerHeight);
      this.pose={yaw:0,pitch:this.home.pitch,zoom:1};
      this.goal={...this.pose};
      this.opts={labels:true,orbits:true,belt:true,cruise:false};
      this.reduced=motion.matches;
      // 公转是模拟本身：减少动态效果时保留慢速运行，关闭相机飞行、星光闪烁和日冕脉动。
      this.paused=false;this.reverse=false;this.rate=this.reduced?1:2;
      this.time=0;this.days=0;
      this.focus=0;this.selected=null;this.frame=null;this.fly=null;
      this.hovered=null;this.preview=null;
      this.pointers=new Map();this.listeners=new Set();this.dragged=false;
      this.labels=new Labels(stage,id=>this.go(id));
      this.dirty=true;this.last=0;this.ready=false;this.pixel=1;
      this.v=unit();this.dir=unit();this.illum=unit();this.center=unit();this.bearing=unit();
      this.raf=time=>this.tick(time);
      this.register();
      this.load().catch(e=>{
        console.error(e);
        window.SolarBoot.fail(window.SolarBoot.safe ? '兼容模式未能启动。请使用最新版 Edge 或 Chrome 重新打开完整文件。' : '无法绘制星图。请试用兼容模式。');
      });
    }
    async load(){
      const boot=window.SolarBoot;
      const maps=window.SOLAR_MAPS||{},lite=window.SOLAR_LITE||{};
      const keys=[...names.map(p=>p.id),'clouds','night','ring','sky','corona'];
      let count=0;
      this.lowRes=[];
      this.images=Object.fromEntries(await Promise.all(keys.map(async key=>{
        const small=lite[key];
        let img=boot.safe && small ? null : await loadImage(maps[key],4000);
        if(!img && small){
          img=await loadImage(small,2500);
          if(img)this.lowRes.push(key);
        }
        boot.progress(`载入星图 ${++count} / ${keys.length}`);
        return [key,img];
      })));
      delete window.SOLAR_MAPS;
      delete window.SOLAR_LITE;
      const missing=keys.filter(key=>!this.images[key]);
      if(missing.length){
        console.warn('未能读取的贴图：',missing.join(', '));
        const hint=document.documentElement.hasAttribute('data-portable')
          ? '贴图未能读取。请重新保存完整文件，并用最新版 Edge 或 Chrome 打开。'
          : '贴图未能读取。请打开单文件版，或将完整的 assets 文件夹放回原目录。';
        boot.fail(hint,true);return;
      }
      boot.progress('正在绘制星图');
      this.createView(boot.safe);
      try{
        this.resize();
        this.step(performance.now(),0);
      }catch(error){
        if(this.view.kind!=='webgl')throw error;
        console.warn('三维首帧绘制失败，改用兼容绘制。',error);
        this.createView(true);
        this.resize();
        this.step(performance.now(),0);
      }
      this.ready=true;
      this.last=performance.now();
      boot.done();
      this.notify();
      requestAnimationFrame(this.raf);
    }
    createView(software=false){
      const target=this.stage.querySelector('canvas');
      if(!software){
        const attrs={antialias:true,alpha:false,powerPreference:'high-performance'};
        let gl=null;
        try{gl=target.getContext('webgl2',attrs)||target.getContext('webgl',attrs);}catch{}
        if(gl){
          try{
            this.view=new O.GLView(target,gl,this.images);
            target.addEventListener('webglcontextlost',e=>{
              e.preventDefault();
              if(!this.stage.contains(target))return;
              this.createView(true);this.resize();this.invalidate();
            },{once:true});
            this.stage.dataset.engine=this.view.kind;
            return;
          }catch(err){console.warn('图形加速不可用，切换至兼容绘制。',err);}
        }
      }
      const next=target.cloneNode(false);target.replaceWith(next);
      this.view=new O.CPUView(next,this.images);this.stage.dataset.engine=this.view.kind;
    }
    state(){return {paused:this.paused,rate:this.rate,reverse:this.reverse,selected:this.selected,opts:{...this.opts},ready:this.ready};}
    subscribe(fn){this.listeners.add(fn);fn(this.state());return ()=>this.listeners.delete(fn);}
    notify(){for(const fn of this.listeners)fn(this.state());this.invalidate();}
    invalidate(){this.dirty=true;}
    pause(){this.paused=!this.paused;if(!this.paused)this.last=performance.now();this.notify();}
    changeRate(index){this.rate=clamp(index,0,speedSteps.length-1);this.notify();}
    rewind(){this.reverse=!this.reverse;this.notify();}
    restart(){
      this.days=0;this.time=0;this.reverse=false;this.rate=this.reduced?1:2; this.last=performance.now();
      positionAt(0);this.options({cruise:false});this.go(null);
    }
    options(values){Object.assign(this.opts,values);this.notify();}
    highlight(id){this.preview=id;this.invalidate();}
    resize(){
      const w=this.w=this.stage.clientWidth,h=this.h=this.stage.clientHeight;
      if(w<=0||h<=0)return;
      const home=composition(w,h);
      if(!this.selected){this.goal.pitch+=home.pitch-this.home.pitch;this.pose.pitch+=home.pitch-this.home.pitch;}
      this.home=home;
      this.camera.aspect=w/h;this.camera.fov=home.fov;this.camera.updateProjectionMatrix();
      this.pixel=Math.min(window.devicePixelRatio||1,2,Math.max(1,Math.sqrt(3600000/(w*h))));
      if(this.view)this.view.resize(w,h,this.pixel);
      this.fly=null;this.invalidate();
    }
    layoutFor(p){
      const {home,w,h}=this;
      if(!p)return {...home,focus:0,origin:ZERO,roll:home.roll};
      return {...nearFrame(p,w,h,home),focus:1,origin:p.pos,roll:p.id==='saturn'?-.052:-.033};
    }
    go(id){
      const p=lookup[id]||null;
      const from=this.frame;
      const old=this.selected;
      this.selected=p?.id||null;
      if(from&&!motion.matches){
        this.fly={at:performance.now(),duration:old&&id&&old!==id?1150:old===id?650:980,
          from:{...from,origin:from.origin.clone()},old,alpha:names.map(q=>q.alpha)};
      }
      let yaw=0,pitch=this.home.pitch;
      if(p&&p.id!=='sun'){
        yaw=azimuth(p)+(p.id==='saturn'?1.018:.79);
        pitch=p.id==='saturn'?.31:.18;
      }else if(p)pitch=.12;
      yaw=this.pose.yaw+shortAngle(this.pose.yaw,yaw);
      this.pose={yaw,pitch,zoom:1};this.goal={...this.pose};
      this.hovered=null;this.preview=null;this.opts.cruise=false;
      this.stage.classList.remove('pointing');
      this.notify();
    }
    recenter(){this.go(this.selected);}
    zoom(factor){
      const max=this.selected?2.65:clamp(this.home.distance/94,2.8,4.35);
      this.goal.zoom=clamp(this.goal.zoom*factor,this.selected?.45:.48,max);this.invalidate();
    }
    rotate(dx,dy){
      const roll=this.frame?.roll||0;
      const ax=dx*Math.cos(roll)+dy*Math.sin(roll),ay=dy*Math.cos(roll)-dx*Math.sin(roll);
      const k=clamp(3.5/Math.min(this.w,this.h),.0035,.0105);
      this.goal.yaw-=ax*k;
      this.goal.pitch=clamp(this.goal.pitch+ay*k,-1.554,1.554);
      if(this.opts.cruise)this.options({cruise:false});
      this.invalidate();
    }
    step(t,dt){
      const p=lookup[this.selected];
      if(!this.paused){
        const direction=this.reverse?-1:1,rate=speedSteps[this.rate];
        const lastAz=p?azimuth(p):0;
        this.days+=direction*dt*rate;
        this.time+=direction*dt*Math.pow(rate,.45);
        positionAt(this.days);
        if(p&&p.id!=='sun'){
          const change=shortAngle(lastAz,azimuth(p));
          this.pose.yaw+=change;this.goal.yaw+=change;
        }
      }
      if(this.opts.cruise&&!this.pointers.size)this.goal.yaw+=.058*dt;
      let changing=false;
      const damp=motion.matches?1:1-Math.exp(-dt*(this.pointers.size?25:13));
      for(const prop of ['zoom','pitch','yaw']){
        const a=this.pose[prop],b=this.goal[prop];
        if(Math.abs(a-b)>.00005){this.pose[prop]=mix(a,b,damp);changing=true;}else this.pose[prop]=b;
      }
      const end=this.layoutFor(p);
      let {pitch,yaw,zoom}=this.pose;
      let {distance,roll,cx,cy,focus}=end;
      this.center.copy(end.origin);
      distance/=zoom;
      let travel=1;
      if(this.fly){
        const {at,duration,from,old}=this.fly;
        const raw=clamp((t-at)/duration,0,1);
        travel=raw*raw*raw*(10+raw*(6*raw-15));
        if(raw>=1)this.fly=null;
        const k=travel;
        if(old!==this.selected&&old&&p){
          const peak=Math.pow(Math.sin(Math.PI*k),2);
          distance=Math.exp(mix(Math.log(from.distance),Math.log(distance),k))+peak*from.origin.distanceTo(end.origin)*1.06;
        }else distance=Math.exp(mix(Math.log(from.distance),Math.log(distance),k));
        yaw=from.yaw+shortAngle(from.yaw,yaw)*k;
        pitch=mix(from.pitch,pitch,k);roll=mix(from.roll,roll,k);focus=mix(from.focus,focus,k);
        cx=mix(from.cx,cx,k);cy=mix(from.cy,cy,k);
        this.center.lerpVectors(from.origin,end.origin,k);
      }
      const f=this.frame={w:this.w,h:this.h,camera:this.camera,home:this.home,days:this.days,time:this.time,
        origin:this.center,opts:this.opts,reduced:this.reduced,hovered:this.preview||this.hovered,roll,pitch,yaw,distance,cx,cy,focus,scale:this.home.focal/distance};
      const cam=this.camera;
      cam.position.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(distance).add(this.center);
      cam.lookAt(this.center);cam.rotateZ(roll);cam.updateMatrixWorld();
      cam.projectionMatrix.elements[8]=1-2*cx/this.w;
      cam.projectionMatrix.elements[9]=2*cy/this.h-1;
      cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
      const pMat=cam.matrixWorldInverse.elements;
      for(const b of names){
        const display=(!p||b===p||p.id==='earth'&&b.id==='moon')?1:0;
        const old=this.fly?.alpha[b.i]??display;
        b.alpha=mix(old,display,display>old?(p?smooth(0,.56,travel):smooth(.29,.97,travel)):smooth(.012,.57,travel));
        b.turn=b.id==='moon'?b.offset-b.anomaly:b.offset+b.visualSpin*this.time;
        b.orbitOpacity=(!b.parent?1:.37)*(1-smooth(.0,.56,focus));
        const view=this.dir.subVectors(cam.position,b.pos).normalize();
        const sun=this.illum.copy(b.pos).multiplyScalar(-1).normalize();
        // 总览时适当补亮背光侧，进入特写后保留日夜分界对应的真实方向。
        const phase=sun.dot(view);
        const fill=mix(.46+.38*phase,phase,focus);
        b.light.copy(sun).addScaledVector(view,-phase);
        if(b.light.lengthSq()<.00001)b.light.set(-1,1,0);
        b.light.normalize().multiplyScalar(Math.sqrt(Math.max(0,1-fill*fill))).addScaledVector(view,fill).normalize();
        const loc=this.v.copy(b.pos).project(cam);
        const s=b.screen;
        s.depth=-(b.pos.x*pMat[2]+b.pos.y*pMat[6]+b.pos.z*pMat[10]+pMat[14]);
        s.r=b.radius*this.home.focal/Math.max(.1,s.depth);
        s.x=(1+loc.x)*this.w*.5;s.y=(1-loc.y)*this.h*.5;
        const pad=s.r*(b.id==='saturn'?2.4:b.id==='sun'?4.5:1.15);
        s.visible=s.depth>.1&&s.x+pad>0&&s.y+pad>0&&s.x-pad<this.w&&s.y-pad<this.h;
      }
      this.labels.layout(f,this.selected);
      this.view.render(f);this.dirty=changing||!!this.fly;
    }
    tick(t){
      const elapsed=t-this.last;
      if(!document.hidden&&this.w>0&&this.h>0){
        const interval=this.view.kind==='canvas'?1000/36:activeInterval;
        if(!this.last||this.dirty||elapsed>interval-.8&&(!this.paused||this.opts.cruise)){
          this.step(t,this.last?Math.min(.5,Math.max(.001,elapsed*.001)):0);
          this.last=t;
        }
      }else this.last=0;
      requestAnimationFrame(this.raf);
    }
    pick(ev){
      const label=ev.target.closest('.sky-label');
      if(label)return label.dataset.id;
      const x=ev.clientX,y=ev.clientY;
      let best=null,score=Infinity;
      for(const p of names){
        const s=p.screen;
        if(!s?.visible||p.alpha<.72||p.id===this.selected)continue;
        const dx=x-s.x,dy=y-s.y;
        const d=Math.hypot(dx,dy);
        let hit=d<Math.max(s.r+4,ev.pointerType==='touch'?17:12);
        if(!hit&&p.id==='saturn'&&d<2.45*s.r){
          const axis=this.bearing.copy(p.axis).transformDirection(this.camera.matrixWorldInverse);
          const a=Math.atan2(-axis.y,axis.x)+Math.PI/2;
          const rx=dx*Math.cos(a)+dy*Math.sin(a),ry=dy*Math.cos(a)-dx*Math.sin(a);
          hit=Math.hypot(rx,ry/Math.max(.05,Math.abs(axis.z)))<2.45*s.r;
        }
        if(hit){const rank=d<s.r?s.depth*.0001:1+d/s.r;if(rank<score){score=rank;best=p.id;}}
      }
      return best;
    }
    register(){
      const stage=this.stage;
      const down=this.pointers;
      const getPinch=()=>{const [a,b]=down.values();return Math.hypot(a.x-b.x,a.y-b.y);};
      const point=(id)=>{
        if(id===this.hovered)return;
        this.hovered=id;this.stage.classList.toggle('pointing',!!id);this.invalidate();
      };
      stage.addEventListener('pointerdown',e=>{
        if(e.button!==0||!this.ready)return;
        const x=e.clientX,y=e.clientY;
        down.set(e.pointerId,{x,y,sx:x,sy:y,id:this.pick(e)});
        stage.setPointerCapture(e.pointerId);
        if(down.size===1)this.dragged=false;
        if(down.size===2){this.dragged=true;this.pinch=getPinch();}
      });
      stage.addEventListener('pointermove',e=>{
        const a=down.get(e.pointerId);
        if(!a){if(e.pointerType!=='touch'&&!down.size)point(this.pick(e));return;}
        const x=e.clientX,y=e.clientY;
        if(Math.hypot(x-a.sx,y-a.sy)>(e.pointerType==='touch'?6:3))this.dragged=true;
        if(this.dragged){
          point(null);stage.classList.add('dragging');
          if(down.size===2){
            a.x=x;a.y=y;
            const next=getPinch();
            if(this.pinch>8&&next>8)this.zoom(next/this.pinch);
            this.pinch=next;
          }else if(down.size===1)this.rotate(x-a.x,y-a.y);
        }
        a.x=x;a.y=y;
      });
      const release=e=>{
        const a=down.get(e.pointerId);if(!a)return;
        down.delete(e.pointerId);
        if(!down.size)stage.classList.remove('dragging');
        if(e.type==='pointerup'&&!this.dragged&&a.id&&Math.hypot(e.clientX-a.sx,e.clientY-a.sy)<9)this.go(a.id);
        if(e.pointerType==='touch')point(null);
      };
      stage.addEventListener('pointerup',release);stage.addEventListener('pointercancel',release);stage.addEventListener('lostpointercapture',release);
      stage.addEventListener('pointerleave',()=>point(null));
      stage.addEventListener('wheel',e=>{
        e.preventDefault();const dy=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?200:1);
        this.zoom(Math.exp(-clamp(dy,-250,250)*(e.ctrlKey?.006:.00158)));
      },{passive:false});
      window.addEventListener('resize',()=>this.resize());
      document.addEventListener('visibilitychange',()=>{this.last=0;this.invalidate();});
      window.addEventListener('blur',()=>{down.clear();stage.classList.remove('dragging');point(null);});
      motion.addEventListener?.('change',e=>{this.reduced=e.matches;if(e.matches){this.fly=null;this.rate=Math.min(this.rate,1);this.options({cruise:false});}this.invalidate();});
      window.addEventListener('keydown',e=>{
        if(e.altKey||e.metaKey||e.ctrlKey||e.defaultPrevented||e.target?.matches('input,textarea,select'))return;
        if(e.code==='Space'&&!e.target?.closest(clickable)){e.preventDefault();this.pause();}
        if(e.key==='+'||e.key==='='){this.zoom(1.25);e.preventDefault();}
        if(e.key==='-'){this.zoom(.8);e.preventDefault();}
        if(e.key==='Home'){this.go(null);e.preventDefault();}
        if(e.key==='ArrowLeft')this.rotate(38,0);
        if(e.key==='ArrowRight')this.rotate(-38,0);
        if(e.key==='ArrowUp')this.rotate(0,30);
        if(e.key==='ArrowDown')this.rotate(0,-30);
      });
    }
  }
  O.app=new Simulation(document.getElementById('universe'));
})(window.Orrery,window.THREE);

