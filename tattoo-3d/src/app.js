import * as THREE from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {ICONS} from './icons.js';
import {buildBody,smooth} from './body.js';
import {CLOCK_SVG} from './clock.js';

/* ================= Arm-Geometrie (cm) ================= */
const N = 96;                // Segmente um den Arm
const ELBOW_Y = -30, WRIST_Y = -57.5, TOP_Y = 4.0;
const PROFILE = [ // y, Radius
  [0,7.4],[-6,6.3],[-14,5.4],[-24,4.9],[-29,4.55],[-32,4.6],[-37,5.1],[-45,4.2],[-52,3.3],[-57.5,2.9]
];
function radiusAt(y){return smooth(PROFILE,y,1);}
function aspectAt(y){ // wrist/forearm flacher
  const k=Math.min(1,Math.max(0,(-y-38)/18));
  const s=k*k*(3-2*k);
  return {ax:1+0.22*s, az:0.97-0.2*s};
}
const ringY=[], ringRX=[], ringRZ=[];
(function(){
  const dome=14;
  for(let k=0;k<dome;k++){
    const phi=Math.PI/2*(1-k/dome);
    ringY.push(TOP_Y*Math.sin(phi));
    const r=Math.max(0.01,7.4*Math.cos(phi));
    ringRX.push(r); ringRZ.push(r*0.97);
  }
  for(let y=0;y>=WRIST_Y-1e-6;y-=0.25){
    const r=radiusAt(y), a=aspectAt(y);
    ringY.push(y); ringRX.push(r*a.ax); ringRZ.push(r*a.az);
  }
})();
const R=ringY.length;
const ringS=[]; // Bogenlaenge je Ring
const ringPos=new Float32Array(R*N*3);
for(let j=0;j<R;j++){
  const S=new Float32Array(N+1);
  let prev=null;
  for(let i=0;i<=N;i++){
    const th=(i%N)/N*Math.PI*2;
    const x=ringRX[j]*Math.cos(th), z=ringRZ[j]*Math.sin(th);
    if(i<N){const o=(j*N+i)*3;ringPos[o]=x;ringPos[o+1]=ringY[j];ringPos[o+2]=z;}
    if(prev){S[i]=S[i-1]+Math.hypot(x-prev[0],z-prev[1]);}
    prev=[x,z];
  }
  ringS.push(S);
}
function buildArmGeometry(){
  const idx=[];
  for(let j=0;j<R-1;j++)for(let i=0;i<N;i++){
    const a=j*N+i,b=j*N+(i+1)%N,c=(j+1)*N+i,d=(j+1)*N+(i+1)%N;
    idx.push(a,b,c, b,d,c);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(ringPos.slice(),3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/* ================= Szene ================= */
const host=document.getElementById('view');
const renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
renderer.setPixelRatio(Math.min(2,window.devicePixelRatio||1));
host.appendChild(renderer.domElement);
const scene=new THREE.Scene();
scene.background=new THREE.Color(0xf1ede7);
const camera=new THREE.PerspectiveCamera(32,1,1,900);
scene.add(camera);
scene.add(new THREE.HemisphereLight(0xffffff,0x9a8878,1.0));
const key=new THREE.DirectionalLight(0xffffff,1.6); key.position.set(0.4,0.5,1); camera.add(key);
const controls=new OrbitControls(camera,renderer.domElement);
controls.enableDamping=true; controls.dampingFactor=0.12;
controls.minDistance=15; controls.maxDistance=420;

const skin=new THREE.MeshStandardMaterial({color:0xe3b999,roughness:0.78,metalness:0});
const armGroup=new THREE.Group(); scene.add(armGroup);
const armMesh=new THREE.Mesh(buildArmGeometry(),skin); armGroup.add(armMesh);
let abd=0;
function setAbduct(deg){abd=deg; armGroup.rotation.z=-deg*Math.PI/180; armGroup.updateMatrixWorld(true); const el=document.getElementById('abd'); if(el)el.value=deg;}
function setView(name){
  const t=new THREE.Vector3(6,-24,0), d=215;
  if(name==='inn'){
    setAbduct(65);
    const c=armGroup.localToWorld(new THREE.Vector3(0,-26,0));
    const dir=new THREE.Vector3(1,0,0).transformDirection(armGroup.matrixWorld);
    camera.position.copy(c).addScaledVector(dir,130).add(new THREE.Vector3(0,0,80));
    controls.target.copy(c); controls.update(); return;
  }
  if(name==='top'){camera.position.set(-35,80,38); controls.target.set(0,0,0); controls.update(); return;}
  const p={out:[-d,-24,0],front:[6,-24,d],back:[6,-24,-d],iso:[-150,15,160]}[name]||[-150,15,160];
  camera.position.set(p[0],p[1],p[2]); controls.target.copy(t); controls.update();
}
setView('iso');
// Handgelenk-Kappe
{
  const cap=new THREE.Mesh(new THREE.CircleGeometry(1,40),skin);
  cap.scale.set(ringRX[R-1],ringRZ[R-1],1); cap.rotation.x=Math.PI/2; cap.position.y=WRIST_Y-0.02; armGroup.add(cap);
}
// Hand (Handflaeche nach vorn, Daumen aussen = -x)
{
  const palm=new THREE.Mesh(new THREE.SphereGeometry(1,32,24),skin);
  palm.scale.set(4.5,5.6,2.3); palm.position.set(0,-62,0); armGroup.add(palm);
  const fingers=[[-3.1,-66.2,7.6,-3.5],[-1.0,-67,8.5,-1],[1.1,-66.6,7.8,1.5],[3.1,-65.6,6.3,4.5]];
  fingers.forEach(f=>{
    const g=new THREE.Group(); g.position.set(f[0],f[1],0.1); g.rotation.z=f[3]*Math.PI/180;
    const m=new THREE.Mesh(new THREE.CapsuleGeometry(0.95,f[2],6,14),skin); m.position.y=-f[2]/2-0.4; m.scale.z=0.9; g.add(m); armGroup.add(g);
  });
  const th=new THREE.Group(); th.position.set(-3.6,-60,0.6); th.rotation.z=-38*Math.PI/180;
  const tm=new THREE.Mesh(new THREE.CapsuleGeometry(1.05,5.6,6,14),skin); tm.position.y=-3.8; th.add(tm); armGroup.add(th);
}
const body=buildBody(scene,skin);

function resize(){
  const w=host.clientWidth,h=host.clientHeight;
  renderer.setSize(w,h,false); renderer.domElement.style.width=w+'px'; renderer.domElement.style.height=h+'px';
  camera.aspect=w/h; camera.updateProjectionMatrix();
}
window.addEventListener('resize',resize); resize();

/* ================= Tattoo-Decals ================= */
const items=[]; let sel=null, uid=0;
const decalGroup=new THREE.Group(); armGroup.add(decalGroup);
const armPos=armMesh.geometry.attributes.position, armNor=armMesh.geometry.attributes.normal;

function ringIndexFor(y){ // naechster Ring (y absteigend)
  if(y>=ringY[0])return 0; if(y<=ringY[R-1])return R-1;
  let lo=0,hi=R-1;
  while(hi-lo>1){const m=(lo+hi)>>1; if(ringY[m]>y)lo=m;else hi=m;}
  return (ringY[lo]-y<y-ringY[hi])?lo:hi;
}
function wrapC(d,C){return ((d+C/2)%C+C)%C-C/2;}
function centerS(j,theta){
  const f=((theta%(2*Math.PI))+2*Math.PI)%(2*Math.PI)/(2*Math.PI)*N;
  const i0=Math.floor(f)%N, t=f-Math.floor(f);
  const S=ringS[j]; return S[i0]*(1-t)+S[i0+1]*t;
}
function buildDecal(it){
  const w=it.w,h=it.h,c=Math.cos(it.roll),s=Math.sin(it.roll);
  const half=Math.hypot(w,h)/2*1.08+0.4;
  const j0=Math.max(0,ringIndexFor(it.y+half)-1), j1=Math.min(R-1,ringIndexFor(it.y-half)+1);
  const nr=j1-j0+1;
  const U=new Float32Array(nr*N),V=new Float32Array(nr*N),OK=new Uint8Array(nr*N);
  const flip=it.flip?-1:1;
  for(let jj=0;jj<nr;jj++){
    const j=j0+jj, C=ringS[j][N], sc=centerS(j,it.theta);
    for(let i=0;i<N;i++){
      let X=-wrapC(ringS[j][i]-sc,C)*flip;
      const Y=ringY[j]-it.y;
      const Xr=X*c+Y*s, Yr=-X*s+Y*c;
      U[jj*N+i]=Xr/w+0.5; V[jj*N+i]=Yr/h+0.5;
      OK[jj*N+i]=Math.abs(wrapC(ringS[j][i]-sc,C))<C/2-0.2?1:0;
    }
  }
  const map=new Int32Array(nr*N).fill(-1);
  const pos=[],uv=[],nor=[],idx=[];
  const off=0.05+it.layer*0.012;
  function vert(jj,i){
    const k=jj*N+i; if(map[k]>=0)return map[k];
    const g=(j0+jj)*N+i;
    pos.push(armPos.getX(g)+armNor.getX(g)*off,armPos.getY(g)+armNor.getY(g)*off,armPos.getZ(g)+armNor.getZ(g)*off);
    nor.push(armNor.getX(g),armNor.getY(g),armNor.getZ(g));
    uv.push(U[k],V[k]);
    return map[k]=pos.length/3-1;
  }
  function tri(a,b,d){ // a,b,d = [jj,i]
    const ka=a[0]*N+a[1],kb=b[0]*N+b[1],kd=d[0]*N+d[1];
    if(!(OK[ka]&&OK[kb]&&OK[kd]))return;
    const us=[U[ka],U[kb],U[kd]],vs=[V[ka],V[kb],V[kd]];
    if(Math.max(...us)<0||Math.min(...us)>1||Math.max(...vs)<0||Math.min(...vs)>1)return;
    if(Math.max(...us)-Math.min(...us)>1.5||Math.max(...vs)-Math.min(...vs)>1.5)return;
    idx.push(vert(...a),vert(...b),vert(...d));
  }
  for(let jj=0;jj<nr-1;jj++)for(let i=0;i<N;i++){
    const i2=(i+1)%N;
    tri([jj,i],[jj,i2],[jj+1,i]);
    tri([jj,i2],[jj+1,i2],[jj+1,i]);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(idx);
  return g;
}

function mkTexture(canvas){
  const t=new THREE.CanvasTexture(canvas);
  t.colorSpace=THREE.SRGBColorSpace; t.anisotropy=8;
  t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping; t.needsUpdate=true; return t;
}
// Auswahl-Overlay (blauer Rahmen)
const rc=document.createElement('canvas'); rc.width=rc.height=256;
{const x=rc.getContext('2d');x.fillStyle='rgba(43,124,255,0.10)';x.fillRect(0,0,256,256);x.strokeStyle='rgba(43,124,255,0.95)';x.lineWidth=6;x.setLineDash([16,10]);x.strokeRect(3,3,250,250);}
const rectTex=mkTexture(rc);
const selMesh=new THREE.Mesh(new THREE.BufferGeometry(),new THREE.MeshBasicMaterial({map:rectTex,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-6,polygonOffsetUnits:-6}));
selMesh.visible=false; selMesh.frustumCulled=false; selMesh.renderOrder=999; armGroup.add(selMesh);

function refreshItem(it){
  it.h=it.w/it.aspect;
  const g=buildDecal(it);
  if(it.mesh.geometry)it.mesh.geometry.dispose();
  it.mesh.geometry=g;
  if(it===sel){selMesh.geometry=g;}
  it.mesh.material.opacity=it.op;
  it.mesh.visible=it.visible && (!it.ref||refsVisible);
  if(it===sel)selMesh.visible=it.mesh.visible;
  updateReadout();
}
function makeItem(o){
  const it=Object.assign({id:++uid,s:1,sx:1,roll:0,op:0.95,flip:false,visible:true,theta:Math.PI,y:-15},o);
  it.baseW=it.baseW||it.w; it.w=it.baseW*it.s*it.sx; it.h=it.w/it.aspect;
  it.layer=items.length;
  const mat=new THREE.MeshStandardMaterial({map:mkTexture(it.canvas),transparent:true,roughness:0.85,metalness:0,
    depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,
    color:it.ref?0xffffff:0xffffff});
  it.mesh=new THREE.Mesh(new THREE.BufferGeometry(),mat);
  it.mesh.frustumCulled=false; it.mesh.renderOrder=10+it.layer; it.mesh.userData.item=it;
  decalGroup.add(it.mesh); items.push(it);
  refreshItem(it); renderList();
  return it;
}
function removeItem(it){
  decalGroup.remove(it.mesh); it.mesh.geometry.dispose(); it.mesh.material.map.dispose(); it.mesh.material.dispose();
  items.splice(items.indexOf(it),1);
  if(sel===it)select(null);
  renderList();
}

/* ============ Bild -> Tinte (hell = transparent) ============ */
function toInk(src,maxPx){
  const iw=src.naturalWidth||src.width, ih=src.naturalHeight||src.height;
  const sc=Math.min(1,maxPx/Math.max(iw,ih)); const cw=Math.round(iw*sc), ch=Math.round(ih*sc);
  const pad=Math.round(Math.max(cw,ch)*0.05);
  const c=document.createElement('canvas'); c.width=cw+2*pad; c.height=ch+2*pad;
  const x=c.getContext('2d'); x.fillStyle='#fff'; x.fillRect(0,0,c.width,c.height); x.drawImage(src,pad,pad,cw,ch);
  const d=x.getImageData(0,0,c.width,c.height), a=d.data;
  for(let i=0;i<a.length;i+=4){
    const lum=0.299*a[i]+0.587*a[i+1]+0.114*a[i+2];
    const al=Math.max(0,Math.min(255,(255-lum-8)*1.12));
    a[i]=21;a[i+1]=21;a[i+2]=28;a[i+3]=al;
  }
  x.putImageData(d,0,0);
  return c;
}
function loadImage(url){return new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=url;});}
async function iconCanvas(key){
  const ic=ICONS[key]; const svg=ic.svg();
  const sc=6;
  const s2=svg.replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" ').replace(/width="\d+" height="\d+"/,'width="'+ic.w*sc+'" height="'+ic.h*sc+'"');
  const img=await loadImage('data:image/svg+xml;charset=utf-8,'+encodeURIComponent(s2));
  return toInk(img,1400);
}
async function clockCanvas(){
  const img=await loadImage('data:image/svg+xml;charset=utf-8,'+encodeURIComponent(CLOCK_SVG));
  // zuschneiden auf Inhalt
  const c=document.createElement('canvas'); c.width=1200;c.height=900; const x=c.getContext('2d'); x.fillStyle='#fff';x.fillRect(0,0,1200,900); x.drawImage(img,0,0,1200,900);
  const crop=document.createElement('canvas'); crop.width=1060; crop.height=560; crop.getContext('2d').drawImage(c,70,255,1060,560,0,0,1060,560);
  return toInk(crop,1400);
}
async function textCanvas(text,font){
  try{await document.fonts.load("200px '"+font+"'");}catch(e){}
  const size=240, m=document.createElement('canvas').getContext('2d'); m.font=size+"px '"+font+"'";
  const w=Math.max(60,Math.ceil(m.measureText(text).width)+120), h=Math.round(size*1.7);
  const c=document.createElement('canvas'); c.width=w;c.height=h; const x=c.getContext('2d');
  x.fillStyle='#fff';x.fillRect(0,0,w,h); x.fillStyle='#000'; x.font=size+"px '"+font+"'"; x.textBaseline='middle'; x.textAlign='center'; x.fillText(text,w/2,h/2);
  return toInk(c,2000);
}
function refCanvas(label,wpx,hpx,dark){
  const c=document.createElement('canvas'); c.width=wpx;c.height=hpx; const x=c.getContext('2d');
  x.fillStyle=dark?'rgba(60,60,70,0.0)':'rgba(120,100,80,0.28)';
  x.beginPath(); x.ellipse(wpx/2,hpx/2,wpx/2-4,hpx/2-4,0,0,7); x.fill();
  x.strokeStyle='rgba(90,75,60,0.8)'; x.lineWidth=5; x.setLineDash([14,10]); x.stroke();
  x.setLineDash([]); x.fillStyle='rgba(60,45,35,0.95)'; x.font='bold '+Math.round(hpx*0.18)+'px sans-serif'; x.textAlign='center'; x.textBaseline='middle';
  const lines=label.split('\n'); lines.forEach((l,i)=>x.fillText(l,wpx/2,hpx/2+(i-(lines.length-1)/2)*hpx*0.22));
  return c;
}

/* ============ Orientierungshilfen: Linien, Marker, Beschriftung, Maßband ============ */
const gLines=new THREE.Group(), gLabels=new THREE.Group(), gRuler=new THREE.Group(), gMarks=new THREE.Group();
armGroup.add(gLines,gLabels,gRuler,gMarks);
function surf(theta,y,off){const j=ringIndexFor(y),c=Math.cos(theta),sn=Math.sin(theta);return new THREE.Vector3((ringRX[j]+off)*c,y,(ringRZ[j]+off)*sn);}
function makeLabel(text,color,h,textColor){
  const c=document.createElement('canvas'); const x=c.getContext('2d'); const fs=54; x.font='bold '+fs+'px system-ui,sans-serif';
  const lines=text.split('\n'); const w=Math.ceil(Math.max(...lines.map(l=>x.measureText(l).width)))+44, hh=fs*1.25*lines.length+24;
  c.width=w;c.height=hh; x.font='bold '+fs+'px system-ui,sans-serif';
  x.fillStyle=color; x.beginPath(); x.roundRect(2,2,w-4,hh-4,26); x.fill();
  x.fillStyle=textColor||'#fff'; x.textBaseline='middle'; x.textAlign='center';
  lines.forEach((l,i)=>x.fillText(l,w/2,12+fs*1.25*(i+0.5)));
  const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace;
  const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:t,transparent:true,depthTest:true}));
  sp.scale.set(h*w/hh,h,1); sp.renderOrder=2000; return sp;
}
function stripe(pts,color,r,closed){
  const curve=new THREE.CatmullRomCurve3(pts,!!closed);
  return new THREE.Mesh(new THREE.TubeGeometry(curve,Math.max(40,pts.length*3),r,6,!!closed),new THREE.MeshBasicMaterial({color}));
}
function ringPts(y,off,a0=0,a1=Math.PI*2,n=72){const p=[];for(let i=0;i<=n;i++)p.push(surf(a0+(a1-a0)*i/n,y,off));return p;}
const SIDES=[[0,0x2e9e5b,'#2e9e5b','Innen (zum Körper)','Innen · Kleinfingerseite'],
             [Math.PI/2,0x2b7cff,'#2b7cff','Vorne · Bizeps','Vorne = Handflächenseite'],
             [Math.PI,0xf08a24,'#f08a24','Außen','Außen · Daumenseite'],
             [Math.PI*1.5,0x8e4dd8,'#8e4dd8','Hinten · Trizeps','Hinten = Handrücken']];
SIDES.forEach(([th,col,css,upper,lower],k)=>{
  const pts=[];for(let y=2;y>=-56;y-=2)pts.push(surf(th,y,0.1));
  gLines.add(stripe(pts,col,0.09));
  const st=(k%2)*6; // versetzt, damit sich Beschriftungen nicht ueberlappen
  const l1=makeLabel(upper,css,2.3); l1.position.copy(surf(th,-11-st,4.5)); gLabels.add(l1);
  const l2=makeLabel(lower,css,2.3); l2.position.copy(surf(th,-43-st,4.0)); gLabels.add(l2);
});
// Schulter, Ellbogen, Handgelenk
gMarks.add(stripe(ringPts(ELBOW_Y,0.12),0xd9302c,0.12,true));
gMarks.add(stripe(ringPts(WRIST_Y+2,0.12),0x8a7f75,0.1,true));
gMarks.add(stripe(ringPts(-6,0.12,0,Math.PI*2),0x8a7f75,0.07,true));
{
  const olec=new THREE.Mesh(new THREE.SphereGeometry(0.7,16,12),new THREE.MeshBasicMaterial({color:0xd9302c})); olec.position.copy(surf(Math.PI*1.5,-31.6,0.1)); gMarks.add(olec);
  const fold=new THREE.Mesh(new THREE.SphereGeometry(0.7,16,12),new THREE.MeshBasicMaterial({color:0x2b7cff})); fold.position.copy(surf(Math.PI/2,-29.4,0.1)); gMarks.add(fold);
  const crease=[];for(let i=0;i<=16;i++){const a=Math.PI*0.2+Math.PI*0.6*i/16;crease.push(surf(a,-29.4+0.35*Math.sin(Math.PI*i/16),0.12));}
  gMarks.add(stripe(crease,0x2b7cff,0.13));
  const lo=makeLabel('Ellbogenspitze\n(hinten)','#d9302c',2.8); lo.position.copy(surf(Math.PI*1.5,-31.6,5.2)); gLabels.add(lo);
  const lf=makeLabel('Ellenbeuge\n(vorne)','#2b7cff',2.8); lf.position.copy(surf(Math.PI/2,-29.4,5.2)); gLabels.add(lf);
  const le=makeLabel('Ellbogen','#d9302c',2.6); le.position.copy(surf(Math.PI,-30,4.8)); gLabels.add(le);
  const ls=makeLabel('Schulter\n(Deltamuskel)','#555',3.0); ls.position.copy(surf(Math.PI,1,7)); gLabels.add(ls);
  const lw=makeLabel('Handgelenk','#6b625a',2.6); lw.position.copy(surf(Math.PI,WRIST_Y+2,4.6)); gLabels.add(lw);
}
// Maßband: Ringe alle 10 cm ab Schulterhöhe
for(let k=0;k<=5;k++){
  const y=-10*k; const j=ringIndexFor(y);
  const pts=[];for(let i=0;i<=96;i++){const a=i/96*Math.PI*2;pts.push(new THREE.Vector3((ringRX[j]+0.1)*Math.cos(a),y,(ringRZ[j]+0.1)*Math.sin(a)));}
  gRuler.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),new THREE.LineBasicMaterial({color:0x6b6358,transparent:true,opacity:0.55})));
  const l=makeLabel(k===0?'0 cm (Schulterhöhe)':(10*k)+' cm','#d8d2c8',1.9,'#3a342c'); l.position.copy(surf(Math.PI*0.5+0.6,y,1.6)); gRuler.add(l);
}

/* ================= UI ================= */
const $=id=>document.getElementById(id);
let refsVisible=true;
const FONT_LABELS={'Nothing You Could Do':'Nothing You Could Do (wie agape)','Zeyada':'Zeyada','Allura':'Allura','Great Vibes':'Great Vibes','Pinyon Script':'Pinyon Script'};
const DEFAULT_W={frame:8,anchor:4,sun:7,lavender:2.8,branch:3.6,dove:7,moon:3.4,sparkle:3.6,hands:8.5};

function zoneName(theta){
  const d=((theta*180/Math.PI)%360+360)%360;
  if(d<45||d>=315)return 'Innenseite (zum Körper)';
  if(d<135)return 'Vorne (Bizeps / Handflächenseite)';
  if(d<225)return 'Außenseite';
  return 'Hinten (Trizeps / Handrücken)';
}
function updateReadout(){
  const el=$('readout'); if(!sel){el.textContent='Nichts ausgewählt.';return;}
  const dy=sel.y-ELBOW_Y;
  const pos=dy>=0?(dy.toFixed(1)+' cm oberhalb Ellbogen'):((-dy).toFixed(1)+' cm unterhalb Ellbogen');
  const sh=-sel.y; const shT=sh>=0?(sh.toFixed(1)+' cm unterhalb Schulterhöhe'):((-sh).toFixed(1)+' cm oberhalb Schulterhöhe');
  el.innerHTML='<b>'+sel.name+'</b><br>'+zoneName(sel.theta)+'<br>'+shT+'<br>'+pos+'<br>Größe: '+sel.w.toFixed(1)+' × '+sel.h.toFixed(1)+' cm';
}
function select(it){
  sel=it;
  selMesh.visible=!!it&&it.mesh.visible;
  if(it)selMesh.geometry=it.mesh.geometry;
  $('ctrl').style.display=it?'block':'none';
  if(it){
    $('sc').value=it.s;$('sx').value=it.sx;$('rot').value=Math.round(it.roll*180/Math.PI);$('op').value=it.op;
    const isText=it.kind==='text';
    $('textctl').style.display=isText?'block':'none';
    if(isText){$('tx').value=it.text;$('font').value=it.font;}
  }
  renderList(); updateReadout();
}
function renderList(){
  const l=$('list'); l.innerHTML='';
  items.slice().reverse().forEach(it=>{
    const b=document.createElement('div'); b.className='li'+(it===sel?' on':'');
    const eye=document.createElement('input'); eye.type='checkbox'; eye.checked=it.visible; eye.title='sichtbar';
    eye.onclick=e=>{e.stopPropagation();it.visible=eye.checked;refreshItem(it);};
    const n=document.createElement('span'); n.textContent=(it.ref?'◌ ':'')+it.name;
    b.append(eye,n); b.onclick=()=>select(it); l.appendChild(b);
  });
}
function addBtn(label,fn){const b=document.createElement('button');b.textContent=label;b.onclick=fn;$('adders').appendChild(b);}
function placeNew(){return {theta:Math.PI,y:-16};}
Object.keys(ICONS).forEach(k=>addBtn(ICONS[k].label,async()=>{
  const c=await iconCanvas(k); const w0=(DEFAULT_W[k]||5);
  select(makeItem(Object.assign({kind:'icon',name:ICONS[k].label,canvas:c,aspect:c.width/c.height,w:w0*1.1,baseW:w0*1.1},placeNew())));
}));
addBtn('Zerbrochene Uhr 21:04',async()=>{
  const c=await clockCanvas();
  select(makeItem(Object.assign({kind:'icon',name:'Uhr 21:04',canvas:c,aspect:c.width/c.height,w:14,baseW:14},placeNew())));
});
addBtn('elpida',async()=>{
  const c=await textCanvas('elpida','Nothing You Could Do');
  select(makeItem(Object.assign({kind:'text',text:'elpida',font:'Nothing You Could Do',name:'elpida',canvas:c,aspect:c.width/c.height,w:9,baseW:9,roll:70*Math.PI/180},{theta:0.1,y:-22})));
});
addBtn('pistis',async()=>{
  const c=await textCanvas('pistis','Nothing You Could Do');
  select(makeItem(Object.assign({kind:'text',text:'pistis',font:'Nothing You Could Do',name:'pistis',canvas:c,aspect:c.width/c.height,w:8,baseW:8,roll:70*Math.PI/180},{theta:0.3,y:-12})));
});
$('addtext').onclick=async()=>{
  const v=$('newtext').value.trim(); if(!v)return;
  const c=await textCanvas(v,'Nothing You Could Do');
  select(makeItem(Object.assign({kind:'text',text:v,font:'Nothing You Could Do',name:'„'+v+'“',canvas:c,aspect:c.width/c.height,w:Math.max(4,v.length*1.5),baseW:Math.max(4,v.length*1.5)},placeNew())));
};
$('upload').onchange=function(){
  const f=this.files[0]; if(!f)return;
  const r=new FileReader(); r.onload=async()=>{
    const img=await loadImage(r.result); const c=toInk(img,1400);
    select(makeItem(Object.assign({kind:'icon',name:f.name.replace(/\.[^.]+$/,''),canvas:c,aspect:c.width/c.height,w:9,baseW:9},placeNew())));
  }; r.readAsDataURL(f); this.value='';
};
function bind(id,fn){$(id).oninput=function(){if(!sel)return;fn(parseFloat(this.value));applyScale();refreshItem(sel);};}
function applyScale(){ if(!sel)return; sel.w=sel.baseW*sel.s*sel.sx; }
bind('sc',v=>sel.s=v); bind('sx',v=>sel.sx=v); bind('rot',v=>sel.roll=v*Math.PI/180); bind('op',v=>sel.op=v);
$('tx').oninput=async function(){
  if(!sel||sel.kind!=='text')return; sel.text=this.value||' ';
  const c=await textCanvas(sel.text,sel.font); setCanvas(sel,c);
};
$('font').onchange=async function(){
  if(!sel||sel.kind!=='text')return; sel.font=this.value; const c=await textCanvas(sel.text,sel.font); setCanvas(sel,c);
};
function setCanvas(it,c){
  const oldA=it.aspect; it.canvas=c; it.aspect=c.width/c.height;
  it.baseW=it.baseW*(it.aspect/oldA); // Hoehe bleibt gleich
  it.mesh.material.map.dispose(); it.mesh.material.map=mkTexture(c); it.mesh.material.needsUpdate=true;
  it.w=it.baseW*it.s*it.sx; refreshItem(it);
}
$('flip').onclick=()=>{if(sel){sel.flip=!sel.flip;refreshItem(sel);}};
$('del').onclick=()=>{if(sel)removeItem(sel);};
$('dup').onclick=()=>{
  if(!sel)return; const o={};['kind','name','canvas','aspect','baseW','s','sx','roll','op','flip','theta','y','text','font','ref'].forEach(k=>o[k]=sel[k]);
  o.w=sel.w; o.y-=2; o.theta+=0.2; o.ref=false; select(makeItem(o));
};
function nudge(dx,dy){ // dx in cm entlang Umfang, dy in cm
  if(!sel)return; const j=ringIndexFor(sel.y); const C=ringS[j][N];
  sel.theta+=(-dx/C)*2*Math.PI; sel.y+=dy; refreshItem(sel);
}
$('nl').onclick=()=>nudge(-0.5,0);$('nr').onclick=()=>nudge(0.5,0);$('nu').onclick=()=>nudge(0,0.5);$('nd').onclick=()=>nudge(0,-0.5);
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>setView(b.dataset.view));
$('showtorso').onchange=function(){body.group.visible=this.checked;};
$('showshirt').onchange=function(){body.shirt.visible=this.checked;};
$('showmark').onchange=function(){gLines.visible=gMarks.visible=this.checked;};
$('showlabels').onchange=function(){gLabels.visible=this.checked;};
$('showruler').onchange=function(){gRuler.visible=this.checked;};
$('abd').oninput=function(){setAbduct(parseFloat(this.value));};
$('showref').onchange=function(){refsVisible=this.checked;items.forEach(it=>{if(it.ref)refreshItem(it);});};
document.addEventListener('keydown',e=>{if(e.target.tagName==='INPUT'||e.target.tagName==='SELECT')return;if((e.key==='Delete'||e.key==='Backspace')&&sel)removeItem(sel);});

/* ================= Picking & Drag ================= */
const ray=new THREE.Raycaster(), ptr=new THREE.Vector2();
function setRay(e){
  const r=renderer.domElement.getBoundingClientRect();
  ptr.set(((e.clientX-r.left)/r.width)*2-1,-((e.clientY-r.top)/r.height)*2+1);
  ray.setFromCamera(ptr,camera);
}
function armHit(e){
  setRay(e); const h=ray.intersectObject(armMesh,false)[0]; if(!h)return null;
  const p=armMesh.worldToLocal(h.point.clone()), j=ringIndexFor(p.y);
  let th=Math.atan2(p.z/ringRZ[j],p.x/ringRX[j]); if(th<0)th+=2*Math.PI;
  return {theta:th,y:p.y};
}
let drag=null, downPos=null, moved=false;
const dom=renderer.domElement;
dom.addEventListener('pointerdown',e=>{
  downPos=[e.clientX,e.clientY]; moved=false;
  setRay(e);
  const meshes=items.filter(i=>i.mesh.visible).map(i=>i.mesh);
  const hits=ray.intersectObjects(meshes,false);
  // nur Treffer, die vor dem Arm liegen
  const ah=ray.intersectObject(armMesh,false)[0];
  const hit=hits.find(h=>!ah||h.distance<=ah.distance+0.5);
  if(hit){
    const it=hit.object.userData.item; select(it);
    const a=armHit(e);
    drag={it,dth:a?wrapPi(it.theta-a.theta):0,dy:a?it.y-a.y:0};
    controls.enabled=false; dom.setPointerCapture(e.pointerId);
  }
});
function wrapPi(d){return ((d+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI;}
dom.addEventListener('pointermove',e=>{
  if(downPos&&Math.hypot(e.clientX-downPos[0],e.clientY-downPos[1])>4)moved=true;
  if(!drag)return;
  const a=armHit(e); if(!a)return;
  drag.it.theta=a.theta+drag.dth; drag.it.y=a.y+drag.dy; refreshItem(drag.it);
});
dom.addEventListener('pointerup',e=>{
  if(drag){drag=null;controls.enabled=true;}
  else if(!moved){ // Klick ins Leere
    setRay(e);
    const meshes=items.filter(i=>i.mesh.visible).map(i=>i.mesh);
    if(!ray.intersectObjects(meshes,false).length)select(null);
  }
  downPos=null;
});
dom.addEventListener('pointercancel',()=>{drag=null;controls.enabled=true;});

/* ================= Startzustand ================= */
(async function init(){
  try{await Promise.all(['Nothing You Could Do','Zeyada','Allura'].map(f=>document.fonts.load("100px '"+f+"'")));}catch(e){}
  const o=document.getElementById('font');
  Object.keys(FONT_LABELS).forEach(f=>{const op=document.createElement('option');op.value=f;op.textContent=FONT_LABELS[f];o.appendChild(op);});
  // Vorhandene Tattoos (grob) - zum Verschieben an die echte Stelle
  const refs=[
    ['Schlange\n+ Figur',3.1,-53,9,6.5],['Rose',1.9,-47,6.5,6],['Schwalbe',2.5,-41,7,5],
    ['Schmetterling',3.2,-37,6,5],['Kreuz',3.9,-34,4.5,5.5],['Biene',4.4,-52,4.5,4],['Schlange',4.0,-45,5,10]
  ];
  for(const [label,th,y,w,h] of refs){
    const c=refCanvas(label,300,Math.round(300*h/w),false);
    makeItem({kind:'ref',ref:true,name:label.replace('\n',' ')+' (vorhanden)',canvas:c,aspect:w/h,w:w,baseW:w,theta:th,y:y,op:1});
  }
  const ag=await textCanvas('agape','Nothing You Could Do');
  makeItem({kind:'ref',ref:true,name:'agape (vorhanden)',canvas:ag,aspect:ag.width/ag.height,w:8,baseW:8,theta:2.7,y:-39,roll:-1.1,op:0.7});
  // Vorschlag
  const fr=await iconCanvas('frame'), an=await iconCanvas('anchor');
  makeItem({kind:'icon',name:'Rahmen',canvas:fr,aspect:fr.width/fr.height,w:8,baseW:8,theta:Math.PI,y:-15});
  makeItem({kind:'icon',name:'Anker',canvas:an,aspect:an.width/an.height,w:3.6,baseW:3.6,theta:Math.PI,y:-15});
  const el=await textCanvas('elpida','Nothing You Could Do');
  makeItem({kind:'text',text:'elpida',font:'Nothing You Could Do',name:'elpida',canvas:el,aspect:el.width/el.height,w:9,baseW:9,theta:0.1,y:-22,roll:70*Math.PI/180});
  select(null); renderList();
  $('loading').style.display='none';
})();

function loop(){controls.update();renderer.render(scene,camera);requestAnimationFrame(loop);}
loop();
window.__dbg={items,setView,select,camera};
