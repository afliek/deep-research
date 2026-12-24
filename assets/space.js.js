
'use strict';
/* Three.js 渲染层。贴图字节、照明曲线和自发光色板均在显示色域下标定。 */
((O,T) => {
  const {names,lookup,rad,tau,asteroids,linearRandom} = O;
  const u = value => ({value});
  const v3 = () => new T.Vector3();
  const vertex = `
    varying vec2 tex;
    varying vec3 worldNormal;
    varying vec3 worldPosition;
    void main(){
      tex=uv;
      worldPosition=(modelMatrix*vec4(position,1.)).xyz;
      worldNormal=normalize((normalMatrix*normal)*mat3(viewMatrix));
      gl_Position=projectionMatrix*viewMatrix*vec4(worldPosition,1.);
    }`;

  const sunFragment = `
    varying vec3 worldNormal;
    varying vec3 worldPosition;
    varying vec2 tex;
    uniform sampler2D surface;
    uniform float time, fade;
    void main(){
      vec3 N=normalize(worldNormal);
      float mu=max(0.,dot(N,normalize(cameraPosition-worldPosition)));
      vec2 wobble=vec2(sin(time*.10+tex.y*17.),cos(time*.124+tex.x*37.70));
      vec3 ch=texture2D(surface,tex).rgb;
      vec2 f=texture2D(surface,tex*vec2(2.,2.)+wobble*.005+vec2(time*.001,0.)).gb;
      vec2 w=(f-.5)*.006;
      vec3 base=texture2D(surface,tex+w).rgb;
      vec3 veins=texture2D(surface,tex*vec2(5.,4.)-wobble*.009+vec2(.15,time*.0014)-w).rgb;
      float grain=veins.g-.51;
      float fire=(base.g*.41+ch.g*.59)*.93+base.b*.115+grain*.41+(f.x-.5)*.30;
      float hot=smoothstep(.135,.78,fire);
      float filaments=pow(max(0.,1.-abs(f.x+.18*grain-.58)*5.),3.);
      vec3 c=mix(vec3(1.,.259,.005),vec3(1.,.935,.42),hot);
      c+=vec3(.07,.18,.40)*smoothstep(.67,.99,fire);
      c+=vec3(.06,.08,.12)*filaments;
      c.g+=.033*sin(time*.32+base.g*2.);
      c*=vec3(.96,.66,.38)+vec3(.07,.37,.64)*pow(mu,.48);
      c+=vec3(1.,.46,.095)*pow(1.-mu,5.)*(.54+veins.g);
      gl_FragColor=vec4(c,fade);
    }`;

  const planetFragment = `
    varying vec3 worldNormal;
    varying vec3 worldPosition;
    varying vec2 tex;
    uniform sampler2D surface, clouds, night, rings;
    uniform vec3 sunlight, pole, tint;
    uniform int kind;
    uniform float time, fade, haze, overview;
    float luminance(vec3 c){return dot(c,vec3(.24,.63,.13));}
    vec3 sat(vec3 c,float scale){return mix(vec3(luminance(c)),c,scale);}
    void main(){
      vec3 N=normalize(worldNormal);
      vec3 V=normalize(cameraPosition-worldPosition);
      float facing=clamp(dot(N,V),0.,1.);
      float side=1.-facing;
      float sun=dot(N,sunlight);
      float lit=smoothstep(-.15,.23,sun);
      float exposure=pow(max(0.,(sun+.09)/1.09),.45);
      vec3 c=texture2D(surface,tex).rgb;
      vec3 glow=vec3(0.);
      float ocean=0.,cloud=0.;
      // 岩面细节与浅色的撞击坑边缘。
      if(kind==1||kind==4||kind==9){
        vec2 offset=vec2(.00086,.00172);
        vec3 tap=texture2D(surface,tex+offset).rgb;
        c=clamp(c+(c-tap)*.54,0.,1.);
        if(kind==1)c=(c-.46)*1.21+.49;
        if(kind==4)c=sat(c,1.04)*vec3(1.,1.05,1.01);
        if(kind==9)c=(c-.48)*1.21+.46;
      }
      if(kind==2){
        c=(c-vec3(.88,.74,.51))*1.9+vec3(.9,.69,.38);
      }
      if(kind==3){
        ocean=smoothstep(.035,.25,c.b-c.r);
        c*=mix(vec3(1.07,1.19,1.13),vec3(.62,1.04,1.27),ocean);
        c+=vec3(.008,.016,.035)*ocean;
        vec2 uvCloud=tex+vec2(.00086*time,sin(tex.x*12.56+time*.015)*.0009);
        float cover=texture2D(clouds,uvCloud).r;
        cloud=smoothstep(.045,.87,cover)*.89+cover*.1;
        float cloudShadow=texture2D(clouds,uvCloud-vec2(.001,-.0015)).r;
        c=mix(c*(1.-cloudShadow*.24),vec3(1.),cloud);
        vec3 city=texture2D(night,tex).rgb;
        glow+=vec3(1.,.718,.33)*pow(max(0.,city.r-.049),.72)*1.94*(1.-smoothstep(-.29,.025,sun))*(1.-.68*cloud);
        glow+=vec3(.002,.009,.032)*(1.-lit);
        float shine=pow(max(0.,dot(N,normalize(sunlight+V))),91.);
        glow+=vec3(1.,.96,.84)*shine*ocean*.32*(1.-cloud)*lit;
        glow+=vec3(.47,.17,.055)*pow(max(0.,1.-abs(sun)*5.),3.)*pow(side,1.9);
      }
      if(kind==5){
        c=sat((c-.6)*1.24+.607,1.42)*vec3(1.064,.994,.951);
      }
      if(kind==6){
        c=sat((c-.7)*1.55+.7,1.23);
        // 光线与环面的交点决定土星环在云顶留下的暗带。
        float d=dot(sunlight,pole);
        float t=-dot(N,pole)/(d+(d>=0.?.00001:-.00001));
        float k=(length(N+t*sunlight)-1.08)/1.37;
        float shadow=texture2D(rings,vec2(clamp(k,0.,1.),.5)).a;
        if(t>0.&&k>0.&&k<1.)c*=1.-.64*shadow;
      }
      if(kind==7)c=(c-.7)*1.34+.73;
      if(kind==8)c=sat(c,1.08)*vec3(1.06,1.21,1.23);
      c=max(c,vec3(.005));
      vec3 day=c*(.34+.82*exposure+overview*.04)*vec3(1.033,1.01,.994);
      vec3 dark=c*vec3(.095,.115,.165)*(.88+overview*.65)+vec3(.003,.008,.018);
      vec3 result=mix(dark,day,lit);
      float rim=pow(side,2.25)*(.32+.68*lit)+pow(side,7.)*(.15+.78*lit);
      result+=tint*rim*haze;
      result+=tint*pow(side,11.)*.095;
      if(kind==3)result+=vec3(.018,.076,.177)*pow(side,1.45)*lit;
      gl_FragColor=vec4(result+glow,fade);
    }`;

  const atmosphereFragment = `
    varying vec3 worldNormal,worldPosition;
    uniform vec3 sunlight,tint;
    uniform float fade,haze;
    void main(){
      vec3 V=normalize(cameraPosition-worldPosition);
      vec3 N=normalize(worldNormal);
      float illum=smoothstep(-.55,.76,dot(N,sunlight));
      float limb=clamp(-dot(N,V)*3.17,0.,1.);
      float density=pow(limb,5.3)*(.16+.84*illum);
      gl_FragColor=vec4(tint,fade*haze*1.85*density);
    }`;
  const ringVertex = `
    varying vec3 local;
    void main(){
      local=mat3(modelMatrix)*position;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`;
  const ringFragment = `
    varying vec3 local;
    uniform float radius,fade;
    uniform sampler2D rings;
    uniform vec3 sunlight,pole;
    void main(){
      vec3 q=local/radius;
      float d=length(q);
      float r=(d-1.08)/1.37;
      vec4 profile=texture2D(rings,vec2(r,.5));
      float t=dot(q,sunlight);
      float shadow=(1.-smoothstep(.94,1.045,length(q-sunlight*t)))*step(t,0.);
      float sun=abs(dot(sunlight,pole));
      float grad=fwidth(r);
      float ice=1.+.025*sin(949.*r)*(1.-smoothstep(.001,.0038,grad))+.009*sin(1624.*r)*(1.-smoothstep(.0006,.0022,grad));
      vec3 color=profile.rgb*vec3(1.67,1.54,1.41)*ice+vec3(.019,.018,.014);
      color*=(.85+sun*.20)*(1.-shadow*.78);
      gl_FragColor=vec4(color,min(profile.a*1.13,.985)*fade);
    }`;

  function texture(img){
    const t=new T.Texture(img);
    t.wrapS=T.RepeatWrapping;
    t.wrapT=T.ClampToEdgeWrapping;
    t.anisotropy=4;
    t.needsUpdate=true;
    return t;
  }
  function plane(scene,mat,order,size=2,columns=1,rows=1){
    const m=new T.Mesh(new T.PlaneGeometry(size,size,columns,rows),mat);
    m.frustumCulled=false;m.renderOrder=order;scene.add(m);return m;
  }
  function makeSky(scene,map){
    const uniforms={sky:u(map),ratio:u(1),angle:u(v3()),exposure:u(1)};
    const sky=new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,
      vertexShader:`
        uniform vec3 angle;
        uniform float ratio;
        varying vec2 skyUV,ndc;
        void main(){
          ndc=position.xy;
          vec2 q=position.xy*vec2(ratio,1.)*.50;
          float c=cos(angle.z),s=sin(angle.z);
          q=mat2(c,s,-s,c)*q;
          vec3 d=normalize(vec3(q,1.0));
          float a=atan(d.x,d.z);
          float b=asin(clamp(d.y,-1.,1.));
          skyUV=vec2(.414+(a+angle.x)/6.283185,.51+(b+angle.y)/3.141593);
          gl_Position=vec4(position.xy,1.,1.);
        }`,
      fragmentShader:`
        varying vec2 skyUV,ndc;
        uniform sampler2D sky;
        uniform float exposure;
        void main(){
          vec3 c=texture2D(sky,skyUV).rgb;
          float vignette=smoothstep(.3,2.,dot(ndc,ndc));
          float edge=smoothstep(.62,1.,abs(ndc.y));
          c*=exposure*(1.-.23*vignette-.19*edge);
          gl_FragColor=vec4(c+vec3(.001,.002,.006),1.);
        }`});
    plane(scene,sky,-1000,2,48,32);
    return uniforms;
  }
  function sparkles(scene){
    const n=1840,sz=[],pos=[],rgb=[],rnd=linearRandom(7434);
    const hues=[[.72,.83,1],[.68,.79,1],[1,.91,.76],[.83,.92,1],[.94,.97,1]];
    for(let i=0;i<n;i++){
      pos.push(rnd()*2-1,rnd()*2-1,rnd()*tau);
      sz.push(i<32?6+rnd()*8:1.2+Math.pow(rnd(),4)*3.6);
      const col=hues[Math.floor(rnd()*hues.length)], strength=.52+.48*rnd();
      rgb.push(col[0]*strength,col[1]*strength,col[2]*strength);
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setAttribute('magnitude',new T.Float32BufferAttribute(sz,1));
    geo.setAttribute('hue',new T.Float32BufferAttribute(rgb,3));
    const uniforms={drift:u(new T.Vector2()),time:u(0),pixel:u(1),exposure:u(1)};
    const material=new T.ShaderMaterial({uniforms,transparent:true,blending:T.AdditiveBlending,depthTest:false,depthWrite:false,
      vertexShader:`
        attribute float magnitude;
        attribute vec3 hue;
        uniform float pixel,time,exposure;
        uniform vec2 drift;
        varying vec3 col;
        varying float size;
        void main(){
          size=magnitude;
          vec2 xy=mod(position.xy+1.+drift,2.)-1.;
          gl_Position=vec4(xy,1.,1.);
          gl_PointSize=magnitude*pixel;
          col=hue*exposure*(.82+.18*sin(time*(.33+position.z*.16)+position.z*29.));
        }`,
      fragmentShader:`
        varying vec3 col;
        varying float size;
        void main(){
          vec2 q=abs(gl_PointCoord-.5)*2.;float d=length(q);
          float g=exp(-d*d*(size>5.?64.:6.));
          if(size>5.)g+=.18*exp(-d*2.8)+.17*exp(-min(q.x,q.y)*21.-d*2.7);
          gl_FragColor=vec4(col,g);
        }`});
    const stars=new T.Points(geo,material);stars.frustumCulled=false;stars.renderOrder=-50;scene.add(stars);
    return uniforms;
  }
  function makeCorona(scene,map){
    const uniforms={flare:u(map),time:u(0),fade:u(1)};
    const mat=new T.ShaderMaterial({uniforms,transparent:true,depthTest:true,depthWrite:false,blending:T.AdditiveBlending,
      vertexShader:`varying vec2 tex;
        void main(){
          tex=uv;
          vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);
          center.xy+=position.xy;
          gl_Position=projectionMatrix*center;
        }`,
      fragmentShader:`
        varying vec2 tex;
        uniform sampler2D flare;
        uniform float time,fade;
        void main(){
          vec2 uv=tex-.5;
          float d=length(uv)*10.;
          float phi=time*.009;
          vec2 q=mat2(cos(phi),sin(phi),-sin(phi),cos(phi))*uv;
          float a=atan(uv.x,uv.y);
          float loop=sin(11.*a+time*.48)*cos(28.*a-time*.75);
          vec3 c=texture2D(flare,.5+q*(1.+.011*loop)).rgb;
          vec3 low=texture2D(flare,.5+vec2(q.y,q.x)*(.992+.012*sin(time*.22+a*5.))).rgb;
          c=c*(.86+.10*loop)+low*.20;
          float streak=exp(-abs(uv.y)*155.-abs(uv.x)*7.)+exp(-abs(uv.y)*860.-abs(uv.x)*8.);
          c+=vec3(.24,.098,.017)*streak;
          gl_FragColor=vec4(c,fade*(1.-smoothstep(4.,5.,d)));
        }`});
    const halo=plane(scene,mat,8,lookup.sun.radius*10);
    return {uniforms,halo};
  }
  // 每个公转轨道是一条屏幕空间抗锯齿窄带，不依赖驱动是否支持宽线。
  function orbitLine(scene,p){
    const N=512,coords=[],tangents=[],sides=[],phases=[],triangles=[];
    const pos=v3(),tan=v3();
    for(let i=0;i<=N;i++){
      const f=tau*i/N;
      p.orbit.point(f,pos);p.orbit.point(f+.0005,tan).sub(pos).normalize();
      for(const side of [1,-1]){
        coords.push(...pos.toArray());tangents.push(...tan.toArray());sides.push(side);phases.push(f);
      }
      if(i<N){const j=2*i;triangles.push(j,j+1,j+2,j+1,j+3,j+2);}
    }
    const g=new T.BufferGeometry();g.setIndex(triangles);
    for(const [key,arr,size] of [['position',coords,3],['tangentDir',tangents,3],['side',sides,1],['phase',phases,1]]){
      g.setAttribute(key,new T.Float32BufferAttribute(arr,size));
    }
    const uniforms={size:u(new T.Vector2()),anomaly:u(0),centerDepth:u(1),scale:u(p.a),alpha:u(1),hover:u(0),width:u(1),tint:u(p.tint)};
    const m=new T.ShaderMaterial({uniforms,transparent:true,side:T.DoubleSide,depthWrite:false,
      vertexShader:`
        attribute vec3 tangentDir;
        attribute float side,phase;
        uniform vec2 size;
        uniform float centerDepth,scale,width;
        varying float crosswise,orbital,nearby;
        void main(){
          vec4 clip=projectionMatrix*modelViewMatrix*vec4(position,1.);
          vec4 vel=projectionMatrix*modelViewMatrix*vec4(tangentDir,0.);
          vec2 d=normalize((vel.xy*clip.w-clip.xy*vel.w)*size);
          clip.xy+=vec2(-d.y,d.x)*side*width*clip.w*2./size;
          gl_Position=clip;
          crosswise=side;orbital=phase;
          nearby=clamp((centerDepth-clip.w)/scale*.50+.50,0.,1.);
        }`,
      fragmentShader:`
        uniform float anomaly,alpha,hover;
        uniform vec3 tint;
        varying float crosswise,orbital,nearby;
        void main(){
          float dist=mod(orbital-anomaly,6.283185);
          float glint=.8*exp(-dist*1.58)+.2*exp(-(6.283185-dist)*6.1);
          float line=1.-smoothstep(.06,.96,abs(crosswise));
          vec3 col=mix(vec3(.435,.516,.653),vec3(.65,.735,.83),nearby);
          col=mix(col,tint,glint*.42+hover*.46);
          float strength=.248+.077*nearby+.17*glint+.25*hover;
          gl_FragColor=vec4(col,line*strength*alpha);
        }`});
    m.forceSinglePass=true;
    const mesh=new T.Mesh(g,m);mesh.frustumCulled=false;mesh.renderOrder=2;scene.add(mesh);
    return {uniforms,mesh};
  }
  function belt(scene){
    const pos=[],size=[],color=[],index=[];
    for(const [x,y,z,s,light,warmth,group] of asteroids){
      pos.push(x,y,z);size.push(s);index.push(group);
      const a=.30+light*.46;
      color.push(a*(.87+.13*warmth),a*.90,a*(1.02-.20*warmth));
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setAttribute('magnitude',new T.Float32BufferAttribute(size,1));
    geo.setAttribute('shade',new T.Float32BufferAttribute(color,3));
    geo.setAttribute('band',new T.Float32BufferAttribute(index,1));
    const uniforms={days:u(0),pixel:u(1),scale:u(1),depth:u(100),opacity:u(1)};
    const mat=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,depthTest:true,
      vertexShader:`
        attribute float magnitude,band;
        attribute vec3 shade;
        uniform float days,pixel,scale,depth,opacity;
        varying vec4 col;
        void main(){
          float a=days*(.00365+.000078*band);
          float c=cos(a),s=sin(a);
          vec3 v=vec3(c*position.x+s*position.z,position.y,c*position.z-s*position.x);
          vec4 clip=projectionMatrix*modelViewMatrix*vec4(v,1.);
          float p=scale*magnitude*depth/max(clip.w,1.);
          gl_Position=clip;
          gl_PointSize=pixel*clamp(p,1.,7.);
          col=vec4(shade,opacity*clamp(p*.54,.21,.78));
        }`,
      fragmentShader:`
        varying vec4 col;
        void main(){
          vec2 p=gl_PointCoord-.5;
          float d=length(p);
          float light=.98-p.y*.60-p.x*.49;
          gl_FragColor=vec4(col.rgb*light,col.a*(1.-smoothstep(.23,.55,d)));
        }`});
    const stones=new T.Points(geo,mat);stones.renderOrder=3;stones.frustumCulled=false;scene.add(stones);
    return {uniforms,stones};
  }
  function makeBody(scene,p,tex,sphere){
    const sun=p.id==='sun';
    const uniforms={surface:u(tex[p.id]),rings:u(tex.ring),clouds:u(tex.clouds),night:u(tex.night),
      pole:u(p.axis),sunlight:u(p.light),tint:u(p.tint),haze:u(p.haze),kind:u(p.i),time:u(0),fade:u(1),overview:u(1)};
    const material=new T.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader:sun?sunFragment:planetFragment,transparent:true,depthWrite:true});
    const group=new T.Group();group.quaternion.copy(p.basis);scene.add(group);
    const globe=new T.Mesh(sphere,material);globe.scale.setScalar(p.radius);globe.scale.y*=p.flatten;
    group.add(globe);
    let atm=null;
    if(p.haze>.04&&!sun){
      atm=new T.Mesh(sphere,new T.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader:atmosphereFragment,
        side:T.BackSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
      atm.scale.copy(globe.scale).multiplyScalar(1.055);atm.renderOrder=5;group.add(atm);
    }
    if(p.id==='saturn'){
      const mat=new T.ShaderMaterial({uniforms:{...uniforms,radius:u(p.radius)},extensions:{derivatives:true},vertexShader:ringVertex,fragmentShader:ringFragment,
        transparent:true,depthWrite:false,side:T.DoubleSide});
      mat.forceSinglePass=true;
      const ring=new T.Mesh(new T.RingGeometry(1.08,2.45,320),mat);
      ring.rotation.x=-Math.PI/2;ring.scale.setScalar(p.radius);ring.renderOrder=12;group.add(ring);
    }
    return {group,globe,atm,uniforms,line:!sun?orbitLine(scene,p):null};
  }

  class GLView {
    constructor(canvas,context,images){
      this.kind='webgl';
      const renderer=this.renderer=new T.WebGLRenderer({canvas,context,antialias:true,alpha:false,powerPreference:'high-performance'});
      renderer.setClearColor(0x030611,1);
      const scene=this.scene=new T.Scene();
      const tex=Object.fromEntries(Object.entries(images).map(([k,t])=>[k,texture(t)]));
      tex.ring.wrapS=T.ClampToEdgeWrapping;
      tex.sun.wrapT=T.RepeatWrapping;
      this.textures=tex;
      this.sky=makeSky(scene,tex.sky);
      this.stars=sparkles(scene);
      this.glow=makeCorona(scene,tex.corona);
      this.belt=belt(scene);
      this.lods=[[28,18],[48,28],[80,48],[128,80]].map(([n,m])=>new T.SphereGeometry(1,n,m));
      this.bodies=names.map(p=>makeBody(scene,p,tex,this.lods[1]));
    }
    resize(w,h,pixel){
      this.renderer.setPixelRatio(pixel);
      this.renderer.setSize(w,h,false);
      this.pixel=pixel;
      this.sky.ratio.value=w/h;
      this.stars.pixel.value=pixel;
      this.belt.uniforms.pixel.value=pixel;
      this.bodies.forEach(b=>b.line?.uniforms.size.value.set(w,h));
    }
    render(frame){
      const {camera,yaw,pitch,roll,home,focus,days,time,scale,distance,opts,hovered}=frame;
      const fog=1-focus*.22;
      this.sky.angle.value.set(-yaw*.68,-(pitch-home.pitch)*.55,-.48+roll-home.roll);
      this.sky.exposure.value=fog;
      this.stars.drift.value.set(yaw*.77,-(pitch-home.pitch)*.82);
      this.stars.time.value=frame.reduced?0:time;this.stars.exposure.value=fog;
      this.glow.uniforms.time.value=frame.reduced?0:time;
      this.glow.uniforms.fade.value=lookup.sun.alpha;
      this.glow.halo.visible=lookup.sun.alpha>.001;
      this.belt.stones.visible=opts.belt&&focus<.999;
      this.belt.uniforms.scale.value=O.clamp(scale*.143,.75,4.0);
      this.belt.uniforms.depth.value=distance;
      this.belt.uniforms.opacity.value=(1-focus)*.86;
      this.belt.uniforms.days.value=days;
      for(const p of names){
        const {group,globe,atm,uniforms,line}=this.bodies[p.i];
        group.visible=p.alpha>.001;
        const r=p.screen.r*this.pixel,geometry=this.lods[r<22?0:r<88?1:r<175?2:3];
        globe.geometry=geometry;if(atm)atm.geometry=geometry;
        group.position.copy(p.pos);
        globe.rotation.y=p.turn;
        uniforms.fade.value=p.alpha;uniforms.time.value=time;uniforms.overview.value=1-focus;
        if(line){
          line.mesh.visible=opts.orbits&&p.orbitOpacity>.001;
          if(!line.mesh.visible)continue;
          if(p.parent)line.mesh.position.copy(lookup[p.parent].pos);
          const a=line.uniforms;
          a.alpha.value=p.orbitOpacity;
          a.centerDepth.value=distance;
          a.anomaly.value=p.anomaly;
          a.hover.value=hovered===p.id?1:0;
          a.width.value=(p.parent?.76:.96)+(hovered===p.id?.21:0);
        }
      }
      this.renderer.render(this.scene,camera);
    }
    dispose(){
      this.scene.traverse(obj=>{obj.geometry?.dispose();obj.material?.dispose();});
      this.lods.forEach(g=>g.dispose());Object.values(this.textures).forEach(t=>t.dispose());this.renderer.dispose();
    }
  }
  O.GLView=GLView;
})(window.Orrery,window.THREE);

