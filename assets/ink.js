import { spill } from './trail.js';

export function start(signal) {
  const layer = document.createElement('div');
  layer.className = 'pointer-trail';
  layer.setAttribute('aria-hidden','true');
  const canvas = document.createElement('canvas');
  canvas.className = 'ink-stroke';
  canvas.setAttribute('aria-hidden','true');
  document.body.prepend(layer,canvas);
  const ctx = canvas.getContext('2d');
  let points = [], tail, dirty, frame = 0;
  function resize() {
    canvas.width = innerWidth; canvas.height = innerHeight;
    points = []; tail = dirty = null;
  }
  resize();
  window.addEventListener('resize',resize,{signal});
  const controls = 'a,button,input,textarea,select,label,h1,h2,h3,p,.result-card,.rate-row,.json-pane,.cron-studio,.modal,.theme-popover,.drag-handle,.ts-current,.food-container,.example-tag,.ts-tabs,[role="button"]';
  // 不再只取每帧最后一个点。保留弯道里的合并采样，按路程而不是事件数量采样。
  window.addEventListener('pointermove',event => {
    if (event.pointerType === 'touch' || event.buttons) { tail = null; return; }
    // 经过内容仍连续采样，只逐渐减淡墨量，不按元素的矩形边界截断。
    const ink = event.target.closest(controls) ? .13 : 1;
    const samples = event.getCoalescedEvents?.();
    for (const p of samples?.length ? samples : [event]) {
      const x=p.clientX, y=p.clientY, t=p.timeStamp;
      const dx=x-(tail?.x ?? x), dy=y-(tail?.y ?? y), d=Math.hypot(dx,dy);
      const down=!tail || t-tail.t>100 || d>140;
      if (!down && d<.9) continue;
      const dt=down ? 1 : Math.max(1,t-tail.t), speed=d/dt;
      const load=p.pointerType==='pen' && p.pressure ? p.pressure : 1/(1+speed*.85);
      const target=(3+13*load)*(.7+.5*Math.abs((dx*.34-dy*.94)/(d||1)));
      const w=down ? 1.4 : tail.w+(target-tail.w)*(1-Math.exp(-d/13));
      const strength=down ? ink : ink+(tail.strength-ink)*Math.exp(-d/10);
      tail={x,y,t,w,strength,down,s:down?0:tail.s+d,tx:down?0:dx/d,ty:down?0:dy/d}; points.push(tail);
    }
    if (!frame && points.length) frame=requestAnimationFrame(paint);
  },{passive:true,signal});
  function paint(now) {
    frame=0;
    if (dirty) ctx.clearRect(dirty.x,dirty.y,dirty.w,dirty.h);
    points=points.filter(p=>now-p.t<620).slice(-180);
    if (!points.length) { dirty=null; return; }
    const xs=points.map(p=>p.x), ys=points.map(p=>p.y);
    const x=Math.min(...xs)-22,y=Math.min(...ys)-22;
    dirty={x,y,w:Math.max(...xs)-x+22,h:Math.max(...ys)-y+22};
    const dark=document.documentElement.dataset.theme==='dark';
    ctx.strokeStyle=dark?'#d1d2ba':'#364646'; ctx.lineCap='round'; ctx.lineJoin='round';
    // 毫束沿行笔方向错落成半圆，中央先触纸，两侧较短，不留下斜切的齐边。
    for (let f=0;f<11;f++) {
      const u=(f-5)/5;
      let prev=null;
      for (const p of points) {
        const life=Math.max(0,1-(now-p.t)/620), taper=Math.min(1,life*3.6,p.s/12+.16);
        const w=p.w*taper;
        const stray=(u*.72+.07*Math.sin(p.s*.037+f*.8))*w;
        const tip=(Math.sqrt(1-u*u)-.55)*w*.79;
        const px=p.x-p.ty*stray+p.tx*tip, py=p.y+p.tx*stray+p.ty*tip;
        const dry=Math.sin(p.s*.052+f*2.37)+.45*Math.sin(p.s*.137-f);
        if (prev && !p.down && (Math.abs(u)<.45 || dry>-.65)) {
          ctx.globalAlpha=p.strength*(.34+.34*(1-Math.abs(u)))*Math.min(1,life*1.7);
          ctx.lineWidth=Math.max(.48,w*(.14+.19*(1-Math.abs(u))));
          ctx.beginPath(); ctx.moveTo(prev[0],prev[1]); ctx.lineTo(px,py); ctx.stroke();
        }
        prev=[px,py];
      }
    }
    frame=requestAnimationFrame(paint);
  }
  window.addEventListener('click',event=>{
    if (event.detail && event.button===0 && !event.target.closest(controls) && !window.getSelection()?.toString()) spill(layer,event,signal);
  },{passive:true,signal});
  signal.addEventListener('abort',()=>{cancelAnimationFrame(frame);canvas.remove();layer.remove();},{once:true});
}
