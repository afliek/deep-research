
'use strict';
// 数值中的 a、radius 是展览模型单位，period、spin 分别为恒星公转周期与自转周期（地球日）。
// 椭圆主轴与初始相位按展示效果取向，不能用来推算某一日期的真实天象。
window.Orrery = (() => {
  const rad = Math.PI / 180, tau = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const mix = (a, b, k) => a + (b - a) * k;
  const smooth = (a,b,t) => {const f=clamp((t-a)/(b-a),0,1);return f*f*(3-2*f);};
  const names = [
    {
      id:'sun', name:'太阳', en:'Sun', type:'G 型主序星', accent:'#ffbd65',
      radius:7.66, spin:25.05, tilt:7.25, pole:4, offset:0.1,
      intro:'阳光从这里出发，大约 8 分 20 秒后抵达地球。太阳的核心每秒都在将氢聚变为氦。',
      facts:[['平均直径','139.27 万千米'],['年龄','约 46 亿年'],['赤道自转周期','约 25 天'],['光球层温度','约 5,500 °C']]
    },
    {
      id:'mercury', name:'水星', en:'Mercury', type:'类地行星', accent:'#e0d7c8',
      a:15.25, e:.20563, inc:3, node:17, peri:124, phase:-9, period:87.969,
      radius:1.20, spin:58.646, tilt:.034, pole:-8, offset:1.6,
      intro:'离太阳最近的行星几乎没有大气层来储存热量。太阳落下后，地表温度可从 430 °C 降到零下 180 °C。',
      facts:[['平均直径','4,879 千米'],['平均日距','5,791 万千米'],['公转周期','87.97 天'],['自转周期','58.65 天']]
    },
    {
      id:'venus', name:'金星', en:'Venus', type:'类地行星', accent:'#ffce8a',
      a:21.4, e:.00677, inc:2, node:36, peri:-15, phase:-130, period:224.701,
      radius:2.07, spin:-243.025, tilt:2.64, pole:-50, offset:-.3,
      intro:'金星被厚厚的硫酸云笼罩，地表比水星更热。它缓慢地逆向自转，转一圈比绕太阳一周还要久。',
      facts:[['平均直径','12,104 千米'],['平均日距','1.082 亿千米'],['公转周期','224.7 天'],['自转周期','243 天（逆行）']]
    },
    {
      id:'earth', name:'地球', en:'Earth', type:'类地行星', accent:'#78bcff',
      a:28, e:.01671, inc:0, node:0, peri:-48, phase:52, period:365.256,
      radius:2.37, spin:.99727, tilt:23.44, pole:22, offset:3.89,
      intro:'海洋覆盖了约 71% 的地表。拖动视角转向背光面，可以看到城市灯火沿海岸与河流勾勒出的大陆轮廓。',
      facts:[['平均直径','12,742 千米'],['平均日距','1.496 亿千米'],['公转周期','365.26 天'],['自转周期','23 小时 56 分']]
    },
    {
      id:'mars', name:'火星', en:'Mars', type:'类地行星', accent:'#ff926b',
      a:34.8, e:.09341, inc:1.2, node:37, peri:-8, phase:99, period:686.980,
      radius:1.60, spin:1.02596, tilt:25.19, pole:150, offset:2.5,
      intro:'铁氧化物让火星呈现锈红色。赤道附近的水手谷绵延逾 4,000 千米，西侧矗立着巨大的奥林帕斯山。',
      facts:[['平均直径','6,779 千米'],['平均日距','2.279 亿千米'],['公转周期','686.98 天'],['自转周期','24 小时 37 分']]
    },
    {
      id:'jupiter', name:'木星', en:'Jupiter', type:'气态巨行星', accent:'#f3c69e',
      a:48.3, e:.0484, inc:.8, node:-15, peri:45, phase:137, period:4332.59,
      radius:5.65, spin:.41354, tilt:3.13, pole:30, offset:1.5,
      intro:'不同纬度的强风将云层拉成深浅相间的条带。南半球的大红斑是一场持续了至少 150 年的巨型风暴。',
      facts:[['平均直径','139,820 千米'],['平均日距','7.786 亿千米'],['公转周期','11.86 年'],['自转周期','9 小时 56 分']]
    },
    {
      id:'saturn', name:'土星', en:'Saturn', type:'气态巨行星', accent:'#e9cea1',
      a:60.5, e:.0541, inc:1.1, node:25, peri:-94, phase:-41, period:10759.22,
      radius:4.66, spin:.444, tilt:26.73, pole:167, offset:.4,
      intro:'土星环由无数冰块与岩屑组成。环面上那道明显的暗缝叫卡西尼环缝，隔开了明亮的 A 环与 B 环。',
      facts:[['平均直径','116,460 千米'],['平均日距','14.34 亿千米'],['公转周期','29.46 年'],['自转周期','约 10 小时 40 分']]
    },
    {
      id:'uranus', name:'天王星', en:'Uranus', type:'冰巨行星', accent:'#99e7ee',
      a:71.3, e:.0472, inc:.5, node:40, peri:136, phase:58, period:30688.5,
      radius:2.85, spin:-.71833, tilt:82.23, pole:168, offset:.5,
      intro:'天王星几乎是横躺着绕太阳运行的。极区每次迎来夏季，连续的白昼可以维持约 42 个地球年。',
      facts:[['平均直径','50,724 千米'],['平均日距','28.72 亿千米'],['公转周期','84.02 年'],['自转周期','17 小时 14 分（逆行）']]
    },
    {
      id:'neptune', name:'海王星', en:'Neptune', type:'冰巨行星', accent:'#809fff',
      a:84.1, e:.0086, inc:.9, node:-50, peri:60, phase:-139, period:60182,
      radius:2.87, spin:.67125, tilt:28.32, pole:42, offset:.9,
      intro:'这里的阳光只有地球附近的约九百分之一。尽管如此，海王星的高空仍能刮起时速超过 2,000 千米的强风。',
      facts:[['平均直径','49,244 千米'],['平均日距','44.95 亿千米'],['公转周期','164.8 年'],['自转周期','16 小时 7 分']]
    },
    {
      id:'moon', name:'月球', en:'Moon', type:'地球的天然卫星', accent:'#d1d3da', parent:'earth',
      a:4.45, e:.0549, inc:12, node:45, peri:67, phase:-23, period:27.32166,
      radius:.625, spin:27.32166, tilt:6.68, pole:120, offset:1.2,
      intro:'月球的自转周期与绕地公转周期几乎相同，因此始终以近乎同一面朝向地球。暗色月海是古老的玄武岩平原。',
      facts:[['平均直径','3,475 千米'],['平均地月距离','38.44 万千米'],['绕地周期','27.32 天'],['自转周期','27.32 天']]
    }
  ];
  const lookup = Object.fromEntries(names.map((p,i)=>[p.id,Object.assign(p,{i})]));
  // 一对固定的三维基矢，供公转与轨道绘制共用同一椭圆。
  function ellipse(body){
    const w=(body.peri-body.node)*rad, inc=body.inc*rad, n=body.node*rad;
    const axis=(a)=>new THREE.Vector3(
      Math.cos(n)*Math.cos(a)-Math.sin(n)*Math.sin(a)*Math.cos(inc),
      Math.sin(a)*Math.sin(inc),
      Math.sin(n)*Math.cos(a)+Math.cos(n)*Math.sin(a)*Math.cos(inc));
    const u=axis(w).multiplyScalar(body.a), v=axis(w+Math.PI/2).multiplyScalar(body.a*Math.sqrt(1-body.e*body.e));
    function point(e,out){return out.copy(u).multiplyScalar(Math.cos(e)-body.e).addScaledVector(v,Math.sin(e));}
    function anomaly(days){
      const m=(body.phase-body.peri)*rad-tau*(days%body.period)/body.period;
      let e=m;
      for(let i=0;i<5;i++)e-=(e-body.e*Math.sin(e)-m)/(1-body.e*Math.cos(e));
      return e;
    }
    return {point,anomaly};
  }
  const air=[0,.03,.17,.36,.11,.085,.09,.20,.215,.012];
  const scattering=[0xffb872,0xd5e1f1,0xffdb99,0x419fff,0xff945c,0xffdfba,0xffdfbc,0x98e8f8,0x598aff,0xdddcd7];
  for(const p of names){
    p.haze=air[p.i];
    p.tint=new THREE.Vector3().fromArray(new THREE.Color(scattering[p.i]).convertLinearToSRGB().toArray());
    p.flatten=p.id==='jupiter'?.945:p.id==='saturn'?.915:1;
    p.light=new THREE.Vector3(0,1,0);
    p.alpha=1;
    p.pos=new THREE.Vector3();
    p.axis=new THREE.Vector3(Math.sin(p.tilt*rad)*Math.cos(p.pole*rad),Math.cos(p.tilt*rad),Math.sin(p.tilt*rad)*Math.sin(p.pole*rad));
    p.basis=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),p.axis);
    if(p.a)p.orbit=ellipse(p);
    p.turn=p.offset;
    p.visualSpin=Math.sign(p.spin)*.096/Math.pow(Math.abs(p.spin),.38);
  }
  function positionAt(days){
    for(const p of names){
      if(!p.orbit)continue;
      p.anomaly=p.orbit.anomaly(days);
      p.orbit.point(p.anomaly,p.pos);
      if(p.parent)p.pos.add(lookup[p.parent].pos);
    }
  }
  function linearRandom(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
  function asteroids(){
    const rand=linearRandom(563257), points=[];
    for(let i=0;i<7600;i++){
      const radius=40.8+(rand()+rand()+rand()-1.5)*3.45;
      if(radius>40.85 && radius<41.32 && rand()<.81)continue;
      const a=rand()*tau, height=(rand()+rand()+rand()-1.5)*(rand()<.93?.94:2.8);
      const size=.36+rand()*.51+Math.pow(rand(),7)*1.25;
      points.push([Math.cos(a)*radius,height,Math.sin(a)*radius,size,rand(),rand(),Math.floor(rand()*5)]);
    }
    return points;
  }
  positionAt(0);
  names.forEach(p=>p.initial=p.pos.clone());
  return {names,lookup,rad,tau,clamp,mix,smooth,positionAt,linearRandom,asteroids:asteroids()};
})();

