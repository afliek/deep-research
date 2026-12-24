
'use strict';
// 点击声音开关才创建音频上下文。几层独立呼吸的长音加短促的行星提示音。
window.Orrery.sound=(()=>{
  let ctx,bus,active=false,timer;
  function build(){
    const Audio=window.AudioContext||window.webkitAudioContext;
    ctx=new Audio();bus=ctx.createGain();bus.gain.value=0;
    const filter=ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=850;
    bus.connect(filter).connect(ctx.destination);
    const tones=[73.416,110,146.832,220.19,277.183,329.628,440.09,554.36];
    tones.forEach((freq,i)=>{
      const osc=ctx.createOscillator(),amp=ctx.createGain();
      osc.type='sine';osc.frequency.value=freq;
      const level=i<3?.089:.059/(i-2);
      amp.gain.value=level;
      const lfo=ctx.createOscillator(),depth=ctx.createGain();
      lfo.frequency.value=.023+i*.0097;depth.gain.value=level*.77;
      lfo.connect(depth).connect(amp.gain);lfo.start();
      const stereo=ctx.createStereoPanner();stereo.pan.value=Math.sin(i*2)*.46;
      osc.connect(amp).connect(stereo).connect(bus);osc.start();
    });
  }
  async function change(on){
    clearTimeout(timer);
    if(!ctx)build();
    if(on)await ctx.resume();
    active=on;
    bus.gain.cancelScheduledValues(ctx.currentTime);
    bus.gain.setTargetAtTime(on?.51:0,ctx.currentTime,on?.6:.12);
    if(!on)timer=setTimeout(()=>ctx.suspend(),620);
    return on;
  }
  function chime(index){
    if(!ctx||!active)return;
    const osc=ctx.createOscillator(),gain=ctx.createGain();
    const t=ctx.currentTime;
    osc.frequency.value=[220,329.63,369.99,440,493.88,554.37,659.25,739.99,880,440][index]||220;
    osc.connect(gain).connect(bus);
    gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(.074,t+.09);gain.gain.exponentialRampToValueAtTime(.0001,t+2.1);
    osc.start();osc.stop(t+2.2);
  }
  document.addEventListener('visibilitychange',()=>{if(active){if(document.hidden)ctx.suspend();else ctx.resume();}});
  return {change,chime};
})();

