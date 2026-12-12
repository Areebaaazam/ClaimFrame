// Decorative 3D preview; the study controls and result remain ordinary HTML.
// Keep each piece in a distinct screen-space lane at every rotation.
function stackPose(hero,count,i,time,angle,drift=0){
   const lift=Math.sin(time*1.13)*.075;
   if(hero)return [0,(i-1)*.82+lift,0,1.49-i*.27,.105,angle+i*.20];
   if(i<0)return [0,-count*.375+lift,0,1.39,.097,angle];
   return [(i%2?1:-1)*drift*1.35,(i+1-count/2)*.75+lift,0,
      Math.max(.73,1.18-i*.12),.098,angle+i*.15+drift*.65];
}
const STACK_PITCH=-.125;
(()=>{

 const prefs=matchMedia("(prefers-reduced-motion: reduce)"), control=document.querySelector("#motion-toggle");
 let still=prefs.matches, sceneTime=0, raf=0, last=0;
 const scenes=[["#hero-model",3,1],["#lab-model",2,0],["#own-model",0,0]].flatMap(([key,count,hero])=>{
   const canvas=document.querySelector(key);
   if(!canvas)return [];
   const ctx=canvas.getContext("2d");
   if(!ctx)return [];
   return [{canvas,ctx,host:canvas.parentElement,hero,groups:Array(count).fill(false),visible:true,drift:Array(count).fill(0),x:0,goal:0,pointer:null}];
 });
 if(!scenes.length)return;
 const TAU=Math.PI*2,pal=[["#efd4be","#bf9879","#7c3540"],["#b59378","#7d3741","#4f2229"],["#8d694d","#6a2f37","#431f24"]];
 const faces=[[0,1,2,3,0],[4,7,6,5,1],[0,4,5,1,1],[1,5,6,2,2],[2,6,7,3,1],[3,7,4,0,2]];
 function shape(s,x,y,z,rad,thick,angle,alpha,tone){
   const p=[[-1,-1],[1,-1],[1,1],[-1,1]],rot=Math.cos(angle),sin=Math.sin(angle),pts=[];
   for(const h of [-thick,thick])for(const [u,v] of p){
     const dx=u*rad,dz=v*rad;
     pts.push([x+dx*rot-dz*sin,y+h,z+dx*sin+dz*rot]);
   }
   const shot=pts.map(s);
   return faces.map(([a,b,c,d,k])=>{const poly=[shot[a],shot[b],shot[c],shot[d]];return {poly,depth:poly.reduce((v,n)=>v+n[2],0)/4,alpha,tone:tone[k]};});
 }
 function dimensions(s){
   const box=s.canvas.getBoundingClientRect(),w=box.width,h=box.height;
   if(w<1||h<1)return null;
   const d=Math.min(1.85,devicePixelRatio||1),cw=Math.round(w*d),ch=Math.round(h*d);
   if(s.canvas.width!==cw||s.canvas.height!==ch){s.canvas.width=cw;s.canvas.height=ch;}
   s.ctx.setTransform(cw/w,0,0,ch/h,0,0);
   return [w,h];
 }
 function draw(s,dt){
   const size=dimensions(s);if(!size)return false;
   const groups=s.groups,count=groups.length;
   const [w,h]=size,ctx=s.ctx,scale=Math.min(w*(s.hero ? .212 : .162),h*(s.hero ? .325 : .67/(count*.75+.83)));
   ctx.clearRect(0,0,w,h);
   const cx=w*.5,cy=h*(s.hero ? .47 : .42),time=sceneTime,angle=time*(s.hero ? .34 : .17)+s.x;
   const cos=Math.cos(STACK_PITCH),sin=Math.sin(STACK_PITCH);
   const project=([x,y,z])=>[cx+x*scale,cy+(y*cos-z*sin)*scale,y*sin+z*cos];
   ctx.save();ctx.lineWidth=1;
   const orbitR=s.hero?2.04:1.87,orbitY=(s.hero?1.34:count*.375+.54)+Math.sin(time*1.13)*.075;
   ctx.beginPath();
   for(let i=0;i<=64;i++){
     const a=i/64*TAU,p=project([Math.cos(a)*orbitR,orbitY,Math.sin(a)*orbitR]);
     i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]);
   }
   ctx.strokeStyle="#cab09b46";ctx.setLineDash([3,6]);ctx.stroke();ctx.setLineDash([]);
   const rays=[];
   if(s.hero){
     for(let i=0;i<3;i++)rays.push(...shape(project,...stackPose(true,3,i,time,angle),1,pal[i]));
   }else{
     while(s.drift.length<count)s.drift.push(0);
     for(let i=0;i<count;i++){
       const off=groups[i]?1:0,d0=s.drift[i];
       const d=still?off:d0+(off-d0)*(1-Math.exp(-dt*8));s.drift[i]=d;
       rays.push(...shape(project,...stackPose(false,count,i,time,angle,d),1-d*.84,pal[(i+1)%pal.length]));
     }
     const remain=groups.some(x=>!x);
     rays.push(...shape(project,...stackPose(false,count,-1,time,angle),remain?1:.52,pal[0]));
   }
   rays.sort((a,b)=>a.depth-b.depth);
   for(const {poly,tone,alpha} of rays){
     ctx.globalAlpha=alpha;
     ctx.beginPath();ctx.moveTo(poly[0][0],poly[0][1]);for(let i=1;i<poly.length;i++)ctx.lineTo(poly[i][0],poly[i][1]);ctx.closePath();
     ctx.fillStyle=tone;ctx.fill();
     ctx.strokeStyle="#f5e3d5b0";ctx.lineWidth=.67;ctx.stroke();
   }
   ctx.globalAlpha=1;
   for(let i=0;i<3;i++){
     const p=project([orbitR*Math.cos(angle+i*TAU/3),orbitY,orbitR*Math.sin(angle+i*TAU/3)]);
     ctx.beginPath();ctx.arc(p[0],p[1],i===0?3.4:2,0,TAU);
     ctx.fillStyle=i===0?"#f1dac7":"#aa9584";ctx.fill();
   }
   ctx.restore();return true;
 }
 function tick(now){
   raf=0;const dt=last?Math.min(.045,(now-last)/1000):0;last=now;
   if(!still)sceneTime+=dt;
   let active=false;
   for(const s of scenes)if(s.visible){
     s.x+=(s.goal-s.x)*(still?1:Math.min(1,dt*11));try{active=draw(s,dt)||active;}catch{}
   }
   if(active&&!still&&!document.hidden)raf=requestAnimationFrame(tick);
   else last=0;
 }
 function wake(){if(!raf&&!document.hidden)raf=requestAnimationFrame(tick);}
 function setPause(value){
   still=value;last=0;document.body.classList.toggle("motion-paused",still);
   if(control){control.setAttribute("aria-pressed",String(still));control.textContent=still?"Play motion":"Pause motion";}
   wake();
 }
 scenes.forEach(s=>{
   s.host.classList.add("has-canvas");
   new ResizeObserver(wake).observe(s.canvas);
   new IntersectionObserver(([entry])=>{s.visible=entry.isIntersecting;wake();},{rootMargin:"45px"}).observe(s.canvas);
   s.canvas.addEventListener("pointerdown",e=>{if(e.pointerType==="touch"||e.button!==0)return;s.pointer={id:e.pointerId,x:e.clientX};s.canvas.setPointerCapture(e.pointerId);});
   s.canvas.addEventListener("pointermove",e=>{if(s.pointer?.id!==e.pointerId)return;s.goal+=(e.clientX-s.pointer.x)*.008;s.pointer.x=e.clientX;wake();});
   for(const ev of ["pointerup","pointercancel","lostpointercapture"])s.canvas.addEventListener(ev,()=>{s.pointer=null;});
 });
 window.addEventListener("claimframe:state",e=>{
   const scene=scenes.find(s=>s.canvas.id===(e.detail.target??"lab-model"));
   if(scene)scene.groups=e.detail.excluded.slice(0,5);
   wake();
 });
 prefs.addEventListener("change",e=>setPause(e.matches));
 control?.addEventListener("click",()=>setPause(!still));
 document.addEventListener("visibilitychange",()=>{last=0;wake();});
 setPause(still);
})();
