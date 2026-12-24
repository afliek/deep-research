
'use strict';
// 无 WebGL 时沿用相同的 Three.js 相机、星历和光源；球面贴图改在 CPU 上采样。
((O,T)=>{
  const {names,lookup,linearRandom,clamp,smooth,tau,asteroids}=O;
  const X=new T.Vector3(1,0,0),Y=new T.Vector3(0,1,0),Z=new T.Vector3(0,0,1);
  function canvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}
  class Images {
    constructor(images){this.images=images;this.maps={};this.tiles={};}
    get(id){
      if(!this.maps[id]){
        const source=this.images[id];
        // 地表、灯光和云层共用像素索引，即使某一层回退到低分辨率，也要先对齐。
        const grid=id==='clouds'||id==='night' ? this.images.earth : source;
        const w=id==='ring'?2048:Math.min(1536,grid.width),h=id==='ring'?1:w/2;
        const c=canvas(w,h),ctx=c.getContext('2d',{willReadFrequently:true});
        ctx.imageSmoothingQuality='high';ctx.drawImage(source,0,0,w,h);
        this.maps[id]={data:ctx.getImageData(0,0,w,h).data,w,h};
      }
      return this.maps[id];
    }
    // 面向观察者的单位半球，反向映射到随天体自转的经纬网。
    globe(p,view,light,r,time,tiny=false){
      const d=tiny?128:Math.round(clamp(r*2.2,28,488)/4)*4;
      let tile=this.tiles[p.id];
      if(!tile||tile.canvas.width!==d){
        const c=canvas(d,d),ctx=c.getContext('2d');
        tile=this.tiles[p.id]={canvas:c,ctx,buffer:ctx.createImageData(d,d)};
      }
      const {data,w,h}=this.get(p.id),out=tile.buffer.data;
      const inverse=new T.Quaternion().setFromAxisAngle(Y,-p.turn).multiply(p.basis.clone().invert()).multiply(view);
      const a=X.clone().applyQuaternion(inverse),b=Y.clone().applyQuaternion(inverse),c=Z.clone().applyQuaternion(inverse);
      const l=light.clone().applyQuaternion(view.clone().invert());
      const kind=p.i,earth=kind===3,cloud=earth&&this.get('clouds'),night=earth&&this.get('night');
      const hue=p.tint;
      const k=2/d;
      for(let y=0,i=0;y<d;y++){
        const ny=1-(y+.5)*k;
        for(let x=0;x<d;x++,i+=4){
          const nx=(x+.5)*k-1,nz2=1-nx*nx-ny*ny;
          if(nz2<0){out[i+3]=0;continue;}
          const nz=Math.sqrt(nz2),v=a.y*nx+b.y*ny+c.y*nz;
          const u=Math.atan2(a.z*nx+b.z*ny+c.z*nz,-a.x*nx-b.x*ny-c.x*nz)/tau;
          const tx=Math.floor((u+1)*w)%w,ty=Math.min(h-1,Math.floor(Math.acos(clamp(v,-1,1))*h/Math.PI)),j=(tx+ty*w)*4;
          let red=data[j],green=data[j+1],blue=data[j+2];
          const edge=1-nz;
          if(!kind){
            const fine=data[((tx*3)%w+(ty*3)%h*w)*4+1];
            const heat=(.98*green+.125*blue+.41*(fine-127))/255;
            const hot=smooth(.13,.78,heat);
            red=255;green=(64+178*hot+39*smooth(.7,.98,heat))*(.72+.3*Math.sqrt(nz));
            blue=(111*hot+100*smooth(.68,.98,heat))*(.46+.62*Math.sqrt(nz));
          }else{
            const sun=nx*l.x+ny*l.y+nz*l.z;
            const exposure=Math.pow(Math.max(0,(sun+.09)/1.09),.44);
            const lit=smooth(-.15,.23,sun);
            const bright=lit*(.36+.84*exposure)+(1-lit)*.14;
            const rim=((.31+.69*lit)*edge*edge+(.13+.82*lit)*Math.pow(edge,7))*p.haze*255;
            let cr=0,cg=0,cb=0;
            if(earth){
              const f=((tx+Math.floor(time*.00086*w))%w+w)%w;
              const vapor=cloud.data[(f+ty*w)*4]/255;
              const clouds=smooth(.04,.88,vapor)*.9+vapor*.1;
              const water=blue-red>31;
              red=(water?.65:1.07)*red*(1-clouds)+255*clouds;
              green=(water?1.09:1.19)*green*(1-clouds)+255*clouds;
              blue=(water?1.33:1.14)*blue*(1-clouds)+255*clouds;
              const city=Math.max(0,night.data[j]-13)*2.05*(1-lit)*(1-.68*clouds);
              cr=city;cg=city*.73+edge*lit*18;cb=city*.33+edge*lit*54+8;
            }else if(kind===5){
              const grey=(red*2+green*5+blue)/8;
              const base=1.24*grey-32;
              red=base+(red-grey)*1.85+9;green=base+(green-grey)*1.77;blue=base+(blue-grey)*1.77-7;
            }else if(kind===6){red=red*1.35-54;green=green*1.35-62;blue=blue*1.34-66;}
            else if(kind===2){red=red*1.7-149;green=green*1.63-133;blue=blue*1.59-105;}
            else if(kind===8){green*=1.21;blue*=1.23;}
            else if(kind===1||kind===9){red=red*1.32-38;green=green*1.32-38;blue=blue*1.32-38;}
            red=red*bright*1.035+rim*hue.x+cr;
            green=green*bright+2+rim*hue.y+cg;
            blue=blue*bright+4+(1-lit)*8+rim*hue.z+cb;
          }
          out[i]=red;out[i+1]=green;out[i+2]=blue;out[i+3]=255*clamp(nz2*d*.36,0,1);
        }
      }
      tile.ctx.putImageData(tile.buffer,0,0);
      return tile.canvas;
    }
    ring(ctx,r,p,view,front){
      const {data,w}=this.get('ring');
      const axis=p.axis.clone().applyQuaternion(view.clone().invert());
      const angle=Math.atan2(-axis.y,axis.x)+Math.PI/2;
      const steps=Math.round(clamp(r*3.25,180,640));
      ctx.save();ctx.rotate(angle);ctx.scale(1,Math.max(.018,Math.abs(axis.z)));
      const start=front===(axis.z>0)?0:Math.PI;
      ctx.lineWidth=r*1.54/steps;
      for(let n=0;n<steps;n++){
        const i=Math.floor(n/steps*w)*4;
        if(data[i+3]<12)continue;
        ctx.strokeStyle=`rgba(${data[i]*1.68},${data[i+1]*1.54},${data[i+2]*1.39},${data[i+3]/238})`;
        ctx.beginPath();ctx.arc(0,0,r*(1.08+1.37*n/steps),start,start+Math.PI);ctx.stroke();
      }
      ctx.restore();
    }
    draw(ctx,p,view,light,r,time,tiny=false,quiet=false){
      if(p.id==='saturn')this.ring(ctx,r,p,view,false);
      if(p.id==='sun'){
        ctx.save();ctx.rotate(quiet?0:-time*.009);ctx.globalCompositeOperation='lighter';
        const w=r*10;
        ctx.drawImage(this.images.corona,-w/2,-w/2,w,w);ctx.restore();
      }else if(p.haze>.05){
        const aura=ctx.createRadialGradient(0,0,r*.87,0,0,r*1.105);
        aura.addColorStop(0,p.accent+'4d');aura.addColorStop(.55,p.accent+'25');aura.addColorStop(1,p.accent+'00');
        ctx.fillStyle=aura;ctx.fillRect(-1.12*r,-1.12*r,r*2.24,r*2.24);
      }
      ctx.drawImage(this.globe(p,view,light,r,time,tiny),-r,-r*p.flatten,r*2,r*2*p.flatten);
      if(p.id==='saturn')this.ring(ctx,r,p,view,true);
    }
  }
  class CPUView {
    constructor(target,images){
      this.kind='canvas';this.canvas=target;this.ctx=target.getContext('2d',{alpha:false});
      this.skins=new Images(images);this.sky=images.sky;
      const rand=linearRandom(3313);
      this.stars=Array.from({length:2050},()=>[rand(),rand(),.24+Math.pow(rand(),4)*.85,rand()*tau]);
      this.orbits=names.filter(p=>p.orbit).map(p=>({p,pts:Array.from({length:321},(_,j)=>p.orbit.point(j/320*tau,new T.Vector3()))}));
      this.proj=new T.Matrix4();
    }
    resize(w,h,dpr){
      this.dpr=Math.min(dpr,1.5);this.canvas.width=w*this.dpr;this.canvas.height=h*this.dpr;
    }
    render(f){
      const ctx=this.ctx,{w,h,camera,opts,focus,time,home,yaw,roll,pitch,scale,days,hovered}=f;
      const m=this.proj.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).elements;
      let x=0,y=0,depth=0;
      function project(a,b,c){
        depth=m[3]*a+m[7]*b+m[11]*c+m[15];
        if(depth<.05)return false;
        x=(1+(m[0]*a+m[4]*b+m[8]*c+m[12])/depth)*w*.5;
        y=(1-(m[1]*a+m[5]*b+m[9]*c+m[13])/depth)*h*.5;
        return true;
      }
      ctx.setTransform(this.dpr,0,0,this.dpr,0,0);
      ctx.globalAlpha=1;ctx.fillStyle='#02050e';ctx.fillRect(0,0,w,h);
      ctx.save();ctx.globalAlpha=1-.21*focus;
      const span=Math.max(w,h*1.35)*4,offset=span*((.414-yaw*.68/tau)%1),vp=span*(.245-(home.pitch-pitch)*.088);
      ctx.translate(w/2,h/2);ctx.rotate(-.48+roll-home.roll);
      const start=offset<0?-offset-span:-offset;
      ctx.drawImage(this.sky,start,-vp,span,span/2);
      ctx.drawImage(this.sky,start+(start<-span/2?span:-span),-vp,span,span/2);
      ctx.restore();
      ctx.fillStyle='#e5edff';
      for(const a of this.stars){
        ctx.globalAlpha=.46+Math.sin((f.reduced?0:time*.8)+a[3])*.18;
        let sx=w*((a[0]+yaw*.385+1000)%1),sy=h*((a[1]+(home.pitch-pitch)*.41+1000)%1);
        ctx.fillRect(sx,sy,a[2],a[2]);
      }
      if(opts.orbits&&focus<.998){
        for(const {p,pts} of this.orbits){
          if(p.orbitOpacity<.01)continue;
          const origin=p.parent?lookup[p.parent].pos:lookup.sun.pos;
          ctx.globalAlpha=p.orbitOpacity*(hovered===p.id?.52:.32);
          ctx.strokeStyle=hovered===p.id?p.accent:'#8499bf';ctx.lineWidth=hovered===p.id?1.15:.86;
          ctx.beginPath();let line=false;
          for(const pt of pts){
            if(!project(pt.x+origin.x,pt.y+origin.y,pt.z+origin.z)){line=false;continue;}
            if(line)ctx.lineTo(x,y);else ctx.moveTo(x,y);
            line=true;
          }
          ctx.stroke();
        }
      }
      if(opts.belt&&focus<.998){
        ctx.fillStyle='#b6b8c1';
        const angles=Array.from({length:5},(_,i)=>{const a=days*(.00365+i*.000078);return [Math.cos(a),Math.sin(a)];});
        for(const rock of asteroids){
          const [co,si]=angles[rock[6]];
          if(!project(rock[0]*co+rock[2]*si,rock[1],rock[2]*co-rock[0]*si)||x<0||x>w||y<0||y>h)continue;
          const d=clamp(rock[3]*.123*scale*f.distance/depth,.74,4.5);
          ctx.globalAlpha=(1-focus)*(.16+rock[4]*.4)*Math.min(d*.71,.86);ctx.fillRect(x,y,d,d);
        }
      }
      ctx.globalAlpha=1;
      const bodies=names.filter(p=>p.alpha>.002&&p.screen.visible).sort((a,b)=>b.screen.depth-a.screen.depth);
      for(const p of bodies){
        const s=p.screen;
        ctx.save();ctx.globalAlpha=p.alpha;ctx.translate(s.x,s.y);
        this.skins.draw(ctx,p,camera.quaternion,p.light,s.r,time,false,f.reduced);
        ctx.restore();
      }
    }
    dispose(){}
  }
  O.CPUView=CPUView;
  O.Portraits=Images;
})(window.Orrery,window.THREE);

