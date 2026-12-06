const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
const pointerTilt=matchMedia('(hover: hover) and (pointer: fine)');

const ink={
  via:'#233b32', copper:'#3c624f', signal:'#cbfb6a', secondary:'#55a28a',
  substrate:'#10251e', silk:'#71998a'
};

function localPoint(side,along,distance,z=0.16) {
  return [[along,-distance,z],[distance,along,z],[along,distance,z],[-distance,along,z]][side];
}

const tracks=[];
for(let side=0;side<4;side++) {
  for(let i=0;i<11;i++) {
    const pin=(i-5)*0.32;
    const even=i%2===0;
    const edge=(side%2===0?3.94:5.16)-(i%3)*0.15;
    const spread=pin*(side%2===0?2.25:1.8);
    const elbow=2.82+(even?0.15:0.04);
    tracks.push({
      side,
      i,
      points:[
        localPoint(side,pin,2.39),
        localPoint(side,pin,elbow),
        localPoint(side,spread,elbow+Math.abs(spread-pin)*0.54),
        localPoint(side,spread,edge)
      ]
    });
  }
}

const rectangles=[[-4.48,-2.64,0.33,0.59],[-4.46,2.2,0.32,0.64],[4.43,-2.05,0.36,0.52],
  [4.37,2.25,0.44,0.65],[-3.28,-3.47,0.25,0.13],[3.62,3.38,0.28,0.14],
  [-4.18,3.19,0.28,0.14],[3.58,-3.27,0.35,0.16]];

function drawBoard(ctx,width,height,{x,y,magnification,activity}) {
  const zoom=Math.min(width/13.35,height/9.85)*magnification;
  const angle=0.59+x*0.12;
  const fold=0.57+y*0.08;
  const cos=Math.cos(angle),sin=Math.sin(angle);
  function point([a,b,z=0]) {
    return [width*0.515+(cos*a-sin*b)*zoom,height*0.53+((sin*a+cos*b)*fold-z*0.89)*zoom];
  }
  function path(points,close=false) {
    ctx.beginPath();
    points.forEach((vertex,i)=>{
      const [px,py]=point(vertex);
      if(i) ctx.lineTo(px,py); else ctx.moveTo(px,py);
    });
    if(close) ctx.closePath();
  }
  function line(points,color,pixels=1) {
    path(points);
    ctx.strokeStyle=color;
    ctx.lineWidth=pixels;
    ctx.stroke();
  }
  function fill(points,color,stroke) {
    path(points,true);
    ctx.fillStyle=color;
    ctx.fill();
    if(stroke) {
      ctx.strokeStyle=stroke;
      ctx.lineWidth=0.8;
      ctx.stroke();
    }
  }
  const corners=(a,b,w,h,z)=>[[a-w,b-h,z],[a+w,b-h,z],[a+w,b+h,z],[a-w,b+h,z]];
  function plate(a,b,w,h,z,color,edge) {fill(corners(a,b,w,h,z),color,edge);}
  function block(a,b,w,h,base,top,colors,edge) {
    const floor=corners(a,b,w,h,base),lid=corners(a,b,w,h,top);
    fill([floor[1],floor[2],lid[2],lid[1]],colors[1],edge);
    fill([floor[2],floor[3],lid[3],lid[2]],colors[2],edge);
    fill(lid,colors[0],edge);
  }
  function dot(vertex,r,color) {
    const [px,py]=point(vertex);
    ctx.beginPath();
    ctx.ellipse(px,py,r,r*0.65,0,0,2*Math.PI);
    ctx.fillStyle=color;
    ctx.fill();
  }
  function label(value,a,b,z,size,color) {
    const [px,py]=point([a,b,z]);
    ctx.save();
    ctx.translate(px,py);
    ctx.transform(cos,sin*fold,-sin,cos*fold,0,0);
    ctx.font='600 '+zoom*size+'px "IBM Plex Mono", monospace';
    ctx.fillStyle=color;
    ctx.fillText(value,0,0);
    ctx.restore();
  }
  function light(x,y,r,stops) {
    const gradient=ctx.createRadialGradient(x,y,0,x,y,r);
    stops.forEach(([at,color])=>gradient.addColorStop(at,color));
    return gradient;
  }
  function finish(a,b) {
    const [startX,startY]=point(a),[endX,endY]=point(b);
    return ctx.createLinearGradient(startX,startY,endX,endY);
  }

  ctx.clearRect(0,0,width,height);
  ctx.lineCap='round';
  ctx.lineJoin='round';
  const [cx,cy]=point([0,0,0]);
  ctx.fillStyle=light(cx,cy,zoom*6.9,[[0,'#32664b60'],[0.58,'#183e2d33'],[1,'#0b151200']]);
  ctx.fillRect(0,0,width,height);
  block(0,0,5.48,4.2,-0.18,0.14,[ink.substrate,'#0c1d17','#11271d'],'#365344');
  plate(0,0,5.33,4.05,0.15,'#101f19','#466758');
  plate(0,0,5.18,3.91,0.151,'#11241c','#263e33');

  for(let v=-4;v<=4;v+=0.5) {
    line([[-5.17,v,0.152],[5.17,v,0.152]],'#719c7820',0.55);
  }
  for(let u=-5;u<=5;u+=0.5) {
    line([[u,-3.91,0.152],[u,3.91,0.152]],'#719c7820',0.55);
  }

  for(const {side,i,points} of tracks) {
    const highlighted=(side+i)%5===0;
    line(points,highlighted?ink.secondary:ink.copper,highlighted?1.25:0.8);
    const end=points.at(-1);
    dot(end,highlighted?2.7:1.95,highlighted?'#568a6c':ink.via);
    dot(end,highlighted?1.1:0.75,'#121c18');
  }
  for(const a of [-4.94,4.94]) for(const b of [-3.62,3.62]) {
    dot([a,b,0.17],zoom*0.17,'#7c9c75');
    dot([a,b,0.17],zoom*0.108,'#1f3228');
    dot([a,b,0.17],zoom*0.064,'#040d0c');
  }
  for(const [a,b,w,h] of rectangles) {
    plate(a,b,w*1.25,h*1.32,0.16,'#315042','#436354');
    block(a,b,w,h,0.16,0.23,['#3f5449','#111e18','#24392e'],'#688276');
    line([[a-w,b+h*0.64,0.24],[a+w,b+h*0.64,0.24]],'#b3c4a1',1);
  }
  label('MWM / REV 01',-4.92,2.9,0.16,0.25,ink.silk);
  label('224-A',3.45,-3.53,0.16,0.23,ink.silk);

  for(let side=0;side<4;side++) for(let i=0;i<11;i++) {
    const a=(i-5)*0.32;
    const lit=(i+side)%5===0;
    line([localPoint(side,a,2.45,0.17),localPoint(side,a,2.21,0.29),localPoint(side,a,2.04,0.37)],lit?'#c4dc96':'#7e9683',zoom*0.085);
    line([localPoint(side,a,2.5,0.17),localPoint(side,a,2.29,0.17)],lit?'#c3ee7a':'#698576',1);
  }

  const metal=finish([-2.2,-2.2,0.56],[2.3,2.3,0.56]);
  metal.addColorStop(0,'#79998c');
  metal.addColorStop(0.26,'#40554c');
  metal.addColorStop(0.49,'#243a33');
  metal.addColorStop(0.76,'#1c2e27');
  metal.addColorStop(1,'#576e5d');
  block(0,0,2.24,2.24,0.20,0.56,[metal,'#243e33','#142d23'],'#8da892');
  plate(0,0,2.08,2.08,0.57,'#29392f','#16261d');

  const silicon=finish([-1.93,-1.93,0.68],[2.23,1.8,0.68]);
  silicon.addColorStop(0,'#35493d');
  silicon.addColorStop(0.56,'#121f19');
  silicon.addColorStop(1,'#24372a');
  block(0,0,1.94,1.94,0.57,0.68,[silicon,'#192a21','#12281e'],'#92b59c');
  for(let i=0;i<13;i++) {
    const a=-1.8+i*0.3;
    line([[a,-1.68,0.681],[a,1.68,0.681]],'#bbebae14',0.7);
    line([[-1.68,a,0.681],[1.68,a,0.681]],'#bbebae14',0.7);
  }
  plate(0,0,1.69,1.69,0.685,'#14231bcc','#5f876780');
  for(let a=0;a<3;a++) for(let b=0;b<3;b++) {
    const bright=(a+b)%2===0;
    plate(-1.39+a*0.14,-1.38+b*0.14,0.044,0.044,0.69,bright?ink.signal:'#44624b');
  }
  label('MWM–16',-1.44,0.15,0.70,0.68,'#e0ffbd');
  label('RIPPLE CORE',-1.40,0.72,0.70,0.27,'#acccac');
  line([[-1.44,1.19,0.70],[1.45,1.19,0.70]],'#668671',0.8);
  label('16b',0.80,1.49,0.70,0.20,'#9ec5aa');
  const active=activity==='RUNNING'||activity==='READY';
  dot([-1.41,1.42,0.71],zoom*0.12,active?'#9ada5660':'#56654b');
  dot([-1.41,1.42,0.71],zoom*0.058,active?ink.signal:'#859685');
  return point;
}


function drawSignals(ctx,project,phase,activity,highlight) {
  const intensity=highlight?6.8:activity==='RUNNING'?5.6:3.7;
  ctx.lineCap='round';
  for(const {side,i,points} of tracks) {
    if((side+i)%5!==0) continue;
    const direction=side%2===0?1:-1;
    const shift=(phase*0.6+i*0.119+side*0.183)%1;
    const progress=direction===1?shift:1-shift;
    function onTrack(t) {
      const scaled=Math.min(0.99999,Math.max(0,t))*(points.length-1);
      const index=Math.floor(scaled);
      const a=points[index],b=points[index+1],fraction=scaled-index;
      return project([a[0]+(b[0]-a[0])*fraction,a[1]+(b[1]-a[1])*fraction,0.17]);
    }
    const [px,py]=onTrack(progress);
    ctx.beginPath();
    ctx.moveTo(...onTrack(progress-direction*0.10));
    ctx.lineTo(...onTrack(progress-direction*0.05));
    ctx.lineTo(px,py);
    ctx.strokeStyle='#a3ed6460';
    ctx.lineWidth=intensity*0.58;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(px,py,intensity,intensity*0.65,0,0,2*Math.PI);
    ctx.fillStyle='#b9fc6940';
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(px,py,intensity*0.43,intensity*0.28,0,0,2*Math.PI);
    ctx.fillStyle=ink.signal;
    ctx.fill();
  }
}

class SiliconBoard extends HTMLElement {
  connectedCallback() {
    const canvas=this.querySelector('canvas');
    const ctx=canvas.getContext('2d');
    const cached=document.createElement('canvas');
    const material=cached.getContext('2d');
    if(!ctx||!material) return;
    const listeners=new AbortController();
    this.listeners=listeners;
    const events={signal:listeners.signal};
    const status=document.querySelector('#status');
    let width=0,height=0,x=0,y=0,targetX=0,targetY=0,visible=false;
    let magnification=1,closeup=false,project,lastPose;
    let frame=0,last=0,clock=0,lastCycles=0;
    const render=(time=0)=>{
      frame=0;
      if(!visible||document.hidden||!width||!height) return;
      const motion=!reducedMotion.matches;
      const stage=this.dataset.demoStage;
      const activity=stage==='4'?'READY':stage?'RUNNING':status?.dataset.state??'';
      const current=Number(this.dataset.demoCycles)||0;
      if(current>lastCycles) clock+=Math.min(current-lastCycles,720)*0.0015;
      lastCycles=current;
      if(motion&&time-last<30) {
        frame=requestAnimationFrame(render);
        return;
      }
      if(motion) {
        x+=(targetX-x)*0.14;
        y+=(targetY-y)*0.14;
      } else {
        x=y=0;
      }
      const targetZoom=closeup?1.56:1;
      magnification=motion?magnification+(targetZoom-magnification)*0.16:targetZoom;
      last=time;
      if(!lastPose||lastPose.activity!==activity||Math.abs(lastPose.x-x)>0.001||
        Math.abs(lastPose.y-y)>0.001||Math.abs(lastPose.magnification-magnification)>0.001) {
        lastPose={x,y,magnification,activity};
        project=drawBoard(material,width,height,lastPose);
      }
      ctx.clearRect(0,0,width,height);
      ctx.drawImage(cached,0,0,width,height);
      if(motion) drawSignals(ctx,project,time*(stage==='2'?0.00068:0.00029)+clock,activity,stage==='2'&&this.dataset.demoCarry==='1');
      if(motion) frame=requestAnimationFrame(render);
    };
    const wake=()=>{
      if(!frame&&visible&&!document.hidden) frame=requestAnimationFrame(render);
    };
    this.resize=new ResizeObserver(([entry])=>{
      const {width:w,height:h}=entry.contentRect;
      width=w;
      height=h;
      const ratio=Math.min(devicePixelRatio,1.75);
      canvas.width=cached.width=Math.round(w*ratio);
      canvas.height=cached.height=Math.round(h*ratio);
      ctx.setTransform(ratio,0,0,ratio,0,0);
      material.setTransform(ratio,0,0,ratio,0,0);
      lastPose=null;
      wake();
    });
    this.visibility=new IntersectionObserver(([entry])=>{
      visible=entry.isIntersecting;
      wake();
    });
    this.resize.observe(canvas);
    this.visibility.observe(this);
    this.statusObserver=new MutationObserver(wake);
    if(status) this.statusObserver.observe(status,{attributes:true,attributeFilter:['data-state']});
    this.statusObserver.observe(this,{attributes:true,attributeFilter:['data-demo-stage','data-demo-cycles','data-demo-carry']});
    this.addEventListener('pointermove',event=>{
      if(!pointerTilt.matches||reducedMotion.matches) return;
      const box=this.getBoundingClientRect();
      targetX=((event.clientX-box.left)/box.width-0.5)*2;
      targetY=((event.clientY-box.top)/box.height-0.5)*2;
    },events);
    this.addEventListener('pointerleave',()=>{targetX=targetY=0;},events);
    const toggle=this.querySelector('.board-zoom');
    toggle.addEventListener('click',()=>{
      closeup=!closeup;
      toggle.setAttribute('aria-pressed',String(closeup));
      wake();
    },events);
    reducedMotion.addEventListener('change',wake,events);
    document.addEventListener('visibilitychange',wake,events);
    this.stop=()=>cancelAnimationFrame(frame);
  }
  disconnectedCallback() {
    this.listeners?.abort();
    this.stop?.();
    this.resize?.disconnect();
    this.visibility?.disconnect();
    this.statusObserver?.disconnect();
  }
}
customElements.define('mwm-board',SiliconBoard);
