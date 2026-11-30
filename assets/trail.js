// 一个落点对应一小块浓度场。纸纹使扩散速度局部不同，中心不随边缘移动。
export function spill(layer, event, signal) {
  const canvas = document.createElement('canvas');
  const n = 128, size = 196;
  canvas.width = canvas.height = n;
  canvas.className = 'ink-bloom';
  canvas.style.cssText = `position:absolute;width:${size}px;height:${size}px;left:${event.clientX-size/2}px;top:${event.clientY-size/2}px`;
  if (layer.childElementCount >= 3) layer.firstElementChild.remove();
  layer.append(canvas);

  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(n,n);
  const distance = new Float32Array(n*n), cloud = new Float32Array(n*n);
  const phase = Array.from({length:5},()=>Math.random()*Math.PI*2);
  const rgb = document.documentElement.dataset.theme==='dark' ? [201,205,193] : [52,68,67];
  for (let y=0;y<n;y++) for (let x=0;x<n;x++) {
    const i=y*n+x, dx=x+.5-n/2, dy=y+.5-n/2, r=Math.hypot(dx,dy);
    // 两个尺度的扭曲让淡墨形成絮状分支；落点附近不施加位移。
    const warp=Math.min(1,r/26);
    const ax=dx+warp*(7*Math.sin(dy*.10+phase[0])+3*Math.cos((dx+dy)*.21+phase[1]));
    const ay=dy+warp*(7*Math.cos(dx*.105+phase[2])+3*Math.sin((dx-dy)*.24+phase[3]));
    distance[i]=Math.hypot(ax,ay);
    cloud[i]=.5+.25*Math.sin(ax*.24+1.8*Math.sin(ay*.13+phase[4]))+.25*Math.cos(ay*.21+1.6*Math.sin(ax*.19));
    image.data.set(rgb,4*i);
  }

  const start=performance.now();
  function diffuse(now) {
    if (!canvas.isConnected || signal.aborted) return;
    const t=(now-start)/1000;
    if (t>=2) { canvas.remove(); return; }
    const radius=4+53*(1-Math.exp(-2.15*t));
    const core=3+12*Math.sqrt(t), fade=Math.min(1,t*30,(2-t)*1.4);
    for (let i=0;i<distance.length;i++) {
      const d=distance[i], pigment=cloud[i];
      const reach=Math.max(0,1-d/(radius*(.82+.25*pigment)));
      const center=Math.max(0,1-d/core);
      image.data[4*i+3]=fade*(135*center*center + (50+72*pigment)*reach*reach*(3-2*reach));
    }
    ctx.putImageData(image,0,0);
    requestAnimationFrame(diffuse);
  }
  requestAnimationFrame(diffuse);
}
