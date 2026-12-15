import * as THREE from './three.module.js';
let renderer,scene,cam,cat,parts={},look={fur:'orange',eye:'blue',hair:null,wings:null,earshape:null,tailshape:null};
const FUR={orange:0xf59a4e,grey:0x9aa3ad,black:0x3a3a44,white:0xf5f2ea,cream:0xf3e2c2,brown:0x8a5a33,pink:0xf6a8c1,blue:0x7fb2e5,purple:0xb79ced,mint:0x8fd8b6};
const EYE={red:0xe5484d,orange:0xf08c00,yellow:0xf2c94c,green:0x37b24d,cyan:0x22b8cf,blue:0x2f7de1,purple:0x9b5de5,amber:0xd97706};
function mat(c,r=.6){return new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:.04});}
export function initDress3D(el){
  if(renderer)return;
  renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});
  renderer.setSize(300,300);el.appendChild(renderer.domElement);
  scene=new THREE.Scene();cam=new THREE.PerspectiveCamera(42,1,.1,100);cam.position.set(0,2.3,7.2);
  scene.add(new THREE.HemisphereLight(0xffffff,0x446644,1.25));
  const sun=new THREE.DirectionalLight(0xffffff,1.6);sun.position.set(3,6,4);scene.add(sun);
  const rim=new THREE.DirectionalLight(0xaaccff,1);rim.position.set(-4,3,-5);scene.add(rim);
  const ground=new THREE.Mesh(new THREE.CircleGeometry(3.4,36),mat(0x8fca7a,.9));
  ground.rotation.x=-Math.PI/2;scene.add(ground);
  cat=new THREE.Group();scene.add(cat);
  parts.furMat=mat(FUR.orange,.55);parts.eyeMat=mat(EYE.blue,.3);
  const sph=(r,m,x,y,z,sx=1,sy=1,sz=1,parent=cat)=>{const o=new THREE.Mesh(new THREE.SphereGeometry(r,36,28),m);
    o.position.set(x,y,z);o.scale.set(sx,sy,sz);parent.add(o);return o;};
  parts.body=sph(.85,parts.furMat,0,1,0,1,.92,.9);
  sph(.62,mat(0xfff3df,.7),0,.92,.48,1,1.05,.55); // belly
  parts.head=sph(.72,parts.furMat,0,2.08,.15,1,.95,.95);
  sph(.34,mat(0xfff3df,.7),0,1.88,.68,1.15,.7,.6); // muzzle
  parts.ears=[];
  for(const d of[-1,1]){
    const ear=new THREE.Group();ear.position.set(d*.45,2.72,.08);ear.rotation.z=-d*.22;cat.add(ear);
    const outer=new THREE.Mesh(new THREE.ConeGeometry(.3,.66,24),parts.furMat);ear.add(outer);
    const inner=new THREE.Mesh(new THREE.ConeGeometry(.17,.42,24),mat(0xf7c8d0,.6));
    inner.position.set(0,-.04,.13);ear.add(inner);parts.ears.push({ear,outer});
    sph(.115,parts.eyeMat,d*.27,2.18,.8);
    sph(.045,mat(0x1a1a1a,.25),d*.27,2.18,.9);
    sph(.032,mat(0xffffff,.2),d*.23,2.24,.91);
    // whiskers
    for(let i=0;i<3;i++){const w=new THREE.Mesh(new THREE.CylinderGeometry(.008,.008,.55,6),mat(0x888888,.5));
      w.position.set(d*.52,1.92+i*.07,.72);w.rotation.z=Math.PI/2+d*(.18-i*.16);cat.add(w);}
    sph(.23,parts.furMat,d*.46,.3,.48,1,.58,1.45); // front paws
    sph(.26,parts.furMat,d*.62,.42,-.25,.8,1,1.1); // haunches
    const arm=sph(.2,parts.furMat,d*.82,1.25,.25,.65,1.5,.65);arm.rotation.z=d*.35;
  }
  sph(.075,mat(0xe56b8c,.4),0,1.97,.92,1.25,.8,.7); // nose
  const mouth=new THREE.Mesh(new THREE.TorusGeometry(.09,.016,8,20,Math.PI),mat(0x8a4b3a,.5));
  mouth.position.set(0,1.88,.9);mouth.rotation.z=Math.PI;cat.add(mouth);
  parts.tail=new THREE.Mesh(new THREE.TorusGeometry(.68,.15,16,32,Math.PI*1.15),parts.furMat);
  parts.tail.position.set(-.78,1.12,-.2);parts.tail.rotation.z=2.15;cat.add(parts.tail);
  sph(.17,parts.furMat,-1.32,1.72,-.2); // tail tip
  // tiger stripes
  for(let i=0;i<3;i++){const st=new THREE.Mesh(new THREE.TorusGeometry(.86-i*.04,.035,8,36),mat(0xc96a2b,.7));
    st.position.set(0,.72+i*.3,-.05);st.rotation.x=Math.PI/2;st.scale.set(1,.92,1);cat.add(st);}
  for(const d of[-1,1]){ // brown boots
    const boot=sph(.26,mat(0x7a4a2b,.7),d*.46,.24,.52,1,.75,1.5);
    sph(.14,mat(0xffffff,.35),d*.27,2.18,.76); // eye white behind iris
  }
  const trim=new THREE.Mesh(new THREE.TorusGeometry(.8,.045,10,40),
    new THREE.MeshStandardMaterial({color:0xe8b84b,metalness:.6,roughness:.35}));
  trim.position.set(0,1.42,0);trim.rotation.x=Math.PI/2;cat.add(trim);
  // shirt, cape, sword
  const shirt=sph(.88,mat(0x4e9a51,.75),0,1.2,0,1,.62,.92);
  const belt=new THREE.Mesh(new THREE.TorusGeometry(.82,.07,12,36),mat(0x6b4423,.6));
  belt.position.set(0,.86,0);belt.rotation.x=Math.PI/2;cat.add(belt);
  const capeGeo=new THREE.PlaneGeometry(1.35,1.9,16,16);
  const pos=capeGeo.attributes.position;
  for(let i=0;i<pos.count;i++){const px=pos.getX(i),py=pos.getY(i);
    pos.setZ(i,-Math.abs(px)*.85+Math.sin(py*2.2)*.06);}
  capeGeo.computeVertexNormals();
  const cape=new THREE.Mesh(capeGeo,
    new THREE.MeshStandardMaterial({color:0x3e6fd9,side:THREE.DoubleSide,roughness:.85}));
  cape.position.set(0,1.22,-.78);cape.rotation.x=.14;cape.visible=false;cat.add(cape);
  const sword=new THREE.Group();
  const blade=new THREE.Mesh(new THREE.BoxGeometry(.09,1.15,.03),
    new THREE.MeshStandardMaterial({color:0xc89b6a,metalness:.05,roughness:.7}));
  blade.position.y=.68;sword.add(blade);
  const guard=new THREE.Mesh(new THREE.BoxGeometry(.36,.07,.08),
    new THREE.MeshStandardMaterial({color:0xd4af37,metalness:.85,roughness:.3}));
  sword.add(guard);
  const grip=new THREE.Mesh(new THREE.CylinderGeometry(.045,.045,.3,12),mat(0x5b3a29,.7));
  grip.position.y=-.18;sword.add(grip);
  sword.position.set(.86,1.05,.42);sword.rotation.z=-.5;cat.add(sword);
  // hair styles
  parts.hairs={};
  const curly=new THREE.Group();const hm=mat(0x5b3a29,.75);
  for(let i=-2;i<=2;i++)sph(.25,hm,i*.29,2.82,.28,1,1,1,curly);
  curly.visible=false;cat.add(curly);parts.hairs['2_curly']=curly;
  const mohawk=new THREE.Mesh(new THREE.ConeGeometry(.3,1.05,18),mat(0xe5484d,.6));
  mohawk.position.set(0,3.1,.1);mohawk.visible=false;cat.add(mohawk);parts.hairs['5_mohawk']=mohawk;
  const ahoge=new THREE.Mesh(new THREE.TorusGeometry(.24,.055,10,24,Math.PI*1.2),hm);
  ahoge.position.set(.1,2.95,.25);ahoge.rotation.z=-.4;ahoge.visible=false;cat.add(ahoge);parts.hairs['1_ahoge']=ahoge;
  const wreath=new THREE.Mesh(new THREE.TorusGeometry(.55,.11,12,32),mat(0x7fbf5a,.65));
  wreath.position.set(0,2.72,.22);wreath.rotation.x=1.15;wreath.visible=false;cat.add(wreath);parts.hairs['6_wreath']=wreath;
  // wings
  parts.wings=new THREE.Group();
  for(const d of[-1,1]){const w=sph(.82,new THREE.MeshStandardMaterial({color:0xbfe3ff,transparent:true,opacity:.92,roughness:.35}),
    d*1.08,1.78,-.48,1.25,.45,.13,parts.wings);w.rotation.z=d*.5;}
  parts.wings.visible=false;cat.add(parts.wings);
  let drag=false,px=0;parts.ry=.35;
  renderer.domElement.addEventListener('pointerdown',e=>{drag=true;px=e.clientX;});
  addEventListener('pointerup',()=>drag=false);
  addEventListener('pointermove',e=>{if(drag){parts.ry+=(e.clientX-px)*.012;px=e.clientX;}});
  const clock=new THREE.Clock();
  (function loop(){requestAnimationFrame(loop);const t=clock.getElapsedTime();
    if(cat.visible){cat.rotation.y=parts.ry+Math.sin(t*.5)*.07;
      cat.position.y=Math.sin(t*2.4)*.05;
      parts.body.scale.y=.92+Math.sin(t*2.4)*.02;
      parts.tail.rotation.z=2.15+Math.sin(t*3)*.16;
      parts.head.position.y=2.08+Math.sin(t*2.4)*.035;
      renderer.render(scene,cam);}})();
}
export function updateDress3D(next){
  Object.assign(look,next);if(!renderer)return;
  parts.furMat.color.setHex(FUR[look.fur]||FUR.orange);
  parts.eyeMat.color.setHex(EYE[look.eye]||EYE.blue);
  for(const k in parts.hairs)parts.hairs[k].visible=(look.hair===k);
  parts.wings.visible=!!look.wings;
  for(const {outer} of parts.ears){
    outer.scale.set(look.earshape==='1_round'?1.25:1,look.earshape==='3_long'?1.45:look.earshape==='2_folded'?.55:1,1);
  }
  parts.tail.scale.setScalar(look.tailshape==='1_fluffy'?1.35:look.tailshape==='2_thin'?.7:1);
}
