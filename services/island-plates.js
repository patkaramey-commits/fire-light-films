// The scene uses a 480-unit coordinate system for the illustrated props.
const tau = Math.PI * 2;
const {cos, sin, PI} = Math;
const rgba = (rgb,alpha) => 'rgba(' + rgb + ',' + alpha + ')';
const gold = '255,212,138';
const silver = '228,242,250';
const ice = '138,228,255';

function glow(g,x,y,r,color,strength) {
  const grad = g.createRadialGradient(x,y,0,x,y,r);
  grad.addColorStop(0,rgba(color,strength));
  grad.addColorStop(.45,rgba(color,strength*.42));
  grad.addColorStop(1,rgba(color,0));
  g.fillStyle = grad;
  g.fillRect(x-r,y-r,r*2,r*2);
}
function disk(g,x,y,r,color) {
  g.fillStyle=color;
  g.beginPath();
  g.arc(x,y,r,0,tau);
  g.fill();
}
function polygon(g,points,fill,edge,width=.7) {
  g.beginPath();
  for (const [x,y] of points) g.lineTo(x,y);
  if (fill) { g.closePath(); g.fillStyle=fill; g.fill(); }
  if (edge) { g.strokeStyle=edge; g.lineWidth=width; g.stroke(); }
}

// A small perspective camera for the local meshes. Face depth determines paint
// order and projection. Coordinates are local to the island, before its world transform.
function model(cx,cy,yaw,pitch,focal=230) {
  const ca=cos(yaw),sa=sin(yaw),cb=cos(pitch),sb=sin(pitch);
  return (x,y,z) => {
    const xx=ca*x+sa*z, zz=ca*z-sa*x;
    const depth=sb*y+cb*zz, k=focal/(focal-depth);
    return [cx+xx*k,cy+(cb*y-sb*zz)*k,depth];
  };
}

function crystal(g,image,x,y,r,time) {
  const proj=model(x,y,time*.85,.28+.12*cos(time));
  const top=proj(0,-r,0),bottom=proj(0,r*.58,0);
  const ring = Array.from({length:5},(_,i)=>proj(cos(i*tau/5)*r,0,sin(i*tau/5)*r));
  const faces=[];
  ring.forEach((p,i)=>{
    const q=ring[(i+1)%ring.length];
    for (const tip of [top,bottom]) faces.push([tip,p,q]);
  });
  const z=face=>face[0][2]+face[1][2]+face[2][2];
  faces.sort((a,b)=>z(a)-z(b)).forEach((face,i)=>{
    g.save();
    const glint = (.5+.5*cos(time*2+i*1.4));
    polygon(g,face,rgba(i%2?gold:ice,.21+.27*glint),rgba(silver,.7));
    g.clip();
    if (image.naturalWidth) {
      // Each facet refracts a different offset of the illustration.
      g.globalAlpha = .32;
      g.translate(x+sin(i+time)*7,y+cos(i+time)*6);
      g.scale(1.28,1.28);
      g.drawImage(image,-x,-y,480,480*image.naturalHeight/image.naturalWidth);
    }
    g.restore();
  });
  glow(g,ring[1][0],ring[1][1],r*.64,gold,.55+.38*sin(time*4));
}

function design(g,im,t) {
  crystal(g,im,244,26,22,t);
  crystal(g,im,242,267,21,-t*.7);
  glow(g,162,113,51,gold,.19+.17*sin(t*1.7));
  const projection=model(344,207,-.6,-1.08);
  const a=t*.75;
  for (let j=0;j<4;j++) {
    const u=a+PI*.5*j;
    const swatch=(x,z)=>projection(cos(u)*x-sin(u)*z,-4+sin(t*2+j)*3,sin(u)*x+cos(u)*z);
    polygon(g,[swatch(1,1),swatch(16,1),swatch(16,16),swatch(1,16)],['#ffd48a','#cb6755','#5b909f','#f4e9d7'][j],rgba(silver,.7));
  }
}

// Reel flanges, recessed holes and hubs rotate on the axis of the camera.
function reel(g,x,y,r,rx,ry,skew,roll,t) {
  g.save();
  g.translate(x,y);
  g.rotate(roll);
  g.transform(rx,skew,0,ry,0,0);
  const metal=g.createLinearGradient(-r,-r,r,r);
  ['#60584d','#ebddc4','#938677','#c1b6a0','#534f49'].forEach((c,i)=>metal.addColorStop(i/4,c));
  disk(g,0,0,r+1,'#332c28');
  disk(g,0,0,r,metal);
  disk(g,0,0,r*.94,'#5f554d');
  disk(g,0,0,r*.91,metal);
  for(let i=0;i<6;i++) {
    const a=t+i*PI/3, cx=cos(a)*r*.59,cy=sin(a)*r*.59;
    disk(g,cx,cy,r*.258,'#f1dab3');
    disk(g,cx,cy-.7,r*.252,'#171514');
    disk(g,cx+1,cy+1,r*.192,'#292625');
    disk(g,cx*.44,cy*.44,r*.045,'#392f25');
  }
  disk(g,0,0,r*.20,'#423b31');
  disk(g,0,0,r*.15,metal);
  disk(g,0,0,r*.075,'#151311');
  g.restore();
}

function cinema(g,im,t) {
  reel(g,235,28,24,.78,1,.23,-.06,t*1.12);
  reel(g,275,47,24,.78,1,.28,-.06,t*1.12);
  reel(g,404,177,38,.82,1,.31,-.09,-t*.88);
  reel(g,249,283,31,1,.51,.025,-.04,t*.62);
  glow(g,89,166,31,gold,.53+.15*sin(t*19));
  const lamp = model(88,96,.34+.25*sin(t),.12);
  const beam = g.createLinearGradient(90,168,90,78);
  beam.addColorStop(0,rgba(gold,.8));beam.addColorStop(1,rgba(gold,0));
  polygon(g,[[85,165],[32,78],[144,78],[94,165]],beam);
  glow(g,90,96,21,gold,.21+.18*sin(t*2.4));
  polygon(g,[lamp(-5,-9,4),lamp(13,-3,4),lamp(-5,12,4)],'#fff6e8');
  glow(g,318,106,16,'116,181,235',.23+.16*sin(t*1.4));
}

function photo(g,im,t) {
  // Revolving silver reflector, projected from an eight-rib conical mesh.
  const proj=model(428,116,-.22,.36);
  const tip=proj(0,-31,0);
  const edge=a=>proj(49*cos(a),4,43*sin(a));
  const ribs = Array.from({length:10},(_,i)=>{
    const a=i*tau/10+t*.38;
    return [tip,edge(a),edge(a+tau/10)];
  });
  ribs.sort((a,b)=>a[1][2]+a[2][2]-b[1][2]-b[2][2]).forEach(face=>{
    const shade=Math.max(.12,Math.min(.96,1-(face[1][0]-376)/95));
    polygon(g,face,'rgba(202,213,228,.88)',rgba(silver,.8));
    polygon(g,face,rgba('255,246,232',shade));
  });
  // Studio lamps move through a slow lighting cue with no hard flash.
  const key = Math.pow(.5+.5*cos(t*2),4);
  glow(g,377,188,70,'255,246,232',.12+.55*key);
  glow(g,220,155,69,gold,.25*(1-key));
  glow(g,260,224,12,ice,.12+.56*key);
  const iris = model(262,224,-.56,-.14);
  for(let i=0;i<8;i++){
    const a=i*tau/8+t*.3;
    const p=(ang,r)=>iris(r*cos(ang),r*sin(ang),0);
    polygon(g,[p(a,11),p(a+.8,11),p(a+1.1,4+3*key),p(a+.3,4+3*key)],'rgba(44,48,52,.72)',rgba(ice,.55),.45);
  }
}

function ai(g,im,t) {
  const proj=model(242,107,t*.48,-.32);
  const r=60+4*sin(t);
  glow(g,242,109,r+18,ice,.26);
  const sphere=(a,b)=>proj(r*cos(a)*sin(b),r*cos(b),r*sin(a)*sin(b));
  for(let i=0;i<16;i++){
    const a=tau*i/16;
    for (let j=1;j<=9;j++){
      const b=PI*j/10;
      const p=sphere(a,b), q=sphere(a+tau/16,b), n=sphere(a,b-PI/10);
      const intensity=.3+.63*(p[2]/r*.5+.5);
      polygon(g,[n,p,q],null,rgba(ice,intensity*.84),1);
      disk(g,p[0],p[1],intensity*2.2,rgba(silver,intensity));
    }
  }
  const y=114+sin(t*1.6)*52;
  glow(g,244,y,25,ice,.6);
  glow(g,243,218,22,ice,.4+.35*sin(t*2.7));
  for(let i=0;i<14;i++){
    const a=t*.8+i*tau/14;
    disk(g,242+103*cos(a),104+35*sin(a)-18*cos(a),1.4+.8*sin(a),rgba(ice,.88));
  }
}

const props=[design,cinema,photo,ai];

// One transparent surface per plate. Draw the visible detail at a capped
// resolution instead of sampling a full-viewport simulation for every island.
export function mountPlate(host,index,small=false) {
  if (!props[index]) return;
  const im=host.querySelector('img');
  const canvas=document.createElement('canvas');
  canvas.className='plate-effects';
  const g=canvas.getContext('2d');
  if (!g) return;
  const w=small?240:(matchMedia('(max-width: 760px)').matches?480:720);
  const h=[558,556,562,574][index];
  canvas.width=w; canvas.height=Math.round(h*w/480);
  g.scale(w/480,w/480);
  host.append(canvas);
  return time=>{
    g.clearRect(0,0,480,h+1);
    props[index](g,im,time);
  };
}

