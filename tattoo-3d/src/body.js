import * as THREE from 'three';


// glatte Interpolation (Catmull-Rom/Hermite) durch Stuetzpunkte [y, v...] mit absteigendem y
export function smooth(pts,y,k){
  const n=pts.length; if(y>=pts[0][0])return pts[0][k]; if(y<=pts[n-1][0])return pts[n-1][k];
  let i=0; while(i<n-2&&y<pts[i+1][0])i++;
  const y0=pts[i][0],y1=pts[i+1][0],h=y0-y1,t=(y0-y)/h;
  const p0=pts[i][k],p1=pts[i+1][k];
  const m=(a)=>{const pa=pts[Math.max(0,a-1)],pb=pts[Math.min(n-1,a+1)];return (pb[k]-pa[k])/(pb[0]-pa[0])*-1;};
  const m0=-((pts[Math.min(n-1,i+1)][k]-pts[Math.max(0,i-1)][k])/(pts[Math.min(n-1,i+1)][0]-pts[Math.max(0,i-1)][0]))*h*-1;
  const m1=-((pts[Math.min(n-1,i+2)][k]-pts[i][k])/(pts[Math.min(n-1,i+2)][0]-pts[i][0]))*h*-1;
  const t2=t*t,t3=t2*t;
  // Tangenten bezueglich t (t waechst, wenn y sinkt): d v/d t = dv/dy * (-h)
  const d0=((pts[Math.min(n-1,i+1)][k]-pts[Math.max(0,i-1)][k])/(pts[Math.min(n-1,i+1)][0]-pts[Math.max(0,i-1)][0]))*(-h);
  const d1=((pts[Math.min(n-1,i+2)][k]-pts[i][k])/(pts[Math.min(n-1,i+2)][0]-pts[i][0]))*(-h);
  return (2*t3-3*t2+1)*p0+(t3-2*t2+t)*d0+(-2*t3+3*t2)*p1+(t3-t2)*d1;
}

// Oberkörper, Hals, Kopf und Tanktop. Schulter des rechten Arms liegt bei (0,0,0).
export function buildBody(scene, skin){
  const group=new THREE.Group(); scene.add(group);
  const TX=20;   // Torso-Mitte (x)
  const prof=[   // y, halbe Breite, halbe Tiefe
    [16,5,5.2],[12,5.3,5.5],[9.5,6.8,6.5],[8,10.5,7.5],[6.5,15,8.8],[5,18,9.5],[3,19.6,10],[0,18.2,10.6],
    [-6,15.8,11.2],[-15,14,11.5],[-25,13.2,10.8],[-35,13,10.5],[-45,13.3,10.8],[-52,13.3,10.8]
  ];
  function at(y){return [smooth(prof,y,1),smooth(prof,y,2)];}
  const NN=192, ys=[]; for(let y=16;y>=-52-1e-6;y-=0.25)ys.push(y);
  const RR=ys.length, pos=new Float32Array(RR*NN*3);
  for(let j=0;j<RR;j++){const [rx,rz]=at(ys[j]);
    for(let i=0;i<NN;i++){const a=i/NN*Math.PI*2,o=(j*NN+i)*3;pos[o]=TX+rx*Math.cos(a);pos[o+1]=ys[j];pos[o+2]=rz*Math.sin(a);}}
  const idx=[];
  for(let j=0;j<RR-1;j++)for(let i=0;i<NN;i++){
    const a=j*NN+i,b=j*NN+(i+1)%NN,c=(j+1)*NN+i,d=(j+1)*NN+(i+1)%NN; idx.push(a,b,c,b,d,c);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(pos,3)); g.setIndex(idx); g.computeVertexNormals();
  const nor=g.attributes.normal;
  const torso=new THREE.Mesh(g,skin); group.add(torso);

  // Tanktop: Dreiecke des Torsos, die vom Stoff bedeckt sind
  function covered(x,y,z){
    if(y<-44)return false;
    const xm=Math.abs(x-TX);
    const xmA=y>=6?10.5:(y>-12?10.5+(6-y)/18*5:15.5);
    if(xm>xmA)return false;
    if(xm<6){
      const u=xm/6, yn=z>0?-4+11*u*u:3+4*u*u;
      return y<yn;
    }
    return y<9.5;
  }
  const sidx=[], used=new Map(), spos=[], snor=[];
  function sv(k){
    if(used.has(k))return used.get(k);
    spos.push(pos[k*3]+nor.getX(k)*0.35,pos[k*3+1]+nor.getY(k)*0.35,pos[k*3+2]+nor.getZ(k)*0.35);
    snor.push(nor.getX(k),nor.getY(k),nor.getZ(k)); const n=spos.length/3-1; used.set(k,n); return n;
  }
  for(let t=0;t<idx.length;t+=3){
    const a=idx[t],b=idx[t+1],c=idx[t+2];
    const cx=(pos[a*3]+pos[b*3]+pos[c*3])/3, cy=(pos[a*3+1]+pos[b*3+1]+pos[c*3+1])/3, cz=(pos[a*3+2]+pos[b*3+2]+pos[c*3+2])/3;
    if(covered(cx,cy,cz))sidx.push(sv(a),sv(b),sv(c));
  }
  const sg=new THREE.BufferGeometry();
  sg.setAttribute('position',new THREE.Float32BufferAttribute(spos,3));
  sg.setAttribute('normal',new THREE.Float32BufferAttribute(snor,3)); sg.setIndex(sidx);
  const shirt=new THREE.Mesh(sg,new THREE.MeshStandardMaterial({color:0x353d4d,roughness:0.95,metalness:0}));
  group.add(shirt);

  // Unterer Abschluss (Haut)
  const cap=new THREE.Mesh(new THREE.CircleGeometry(1,40),skin); cap.scale.set(13.3,10.8,1); cap.rotation.x=Math.PI/2; cap.position.set(TX,-52,0); group.add(cap);
  // Kopf + Nase (zeigt, wo vorn ist)
  const head=new THREE.Mesh(new THREE.SphereGeometry(1,32,24),skin); head.scale.set(7.6,10.4,9); head.position.set(TX,26,0.6); group.add(head);
  const nose=new THREE.Mesh(new THREE.ConeGeometry(1.2,3,14),skin); nose.rotation.x=Math.PI/2; nose.position.set(TX,25,10.8); group.add(nose);
  return {group,shirt};
}
