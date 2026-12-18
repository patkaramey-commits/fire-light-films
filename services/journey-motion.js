import { mountPlate } from './island-plates.js';
import { atmosphere } from './atmosphere.js';

const clamp = n => Math.max(0,Math.min(1,n));
const plates=['01-brand-strategy','02-films-video','03-photo-shoots','04-ai-powered'];
const $ = id => document.getElementById(id);

function titles(stage) {
  const titles = [...stage.querySelectorAll('h1,h2')];
  for (const title of titles) {
    const text=title.textContent;
    const split=node=>{
      for(const child of [...node.childNodes]) {
        if(child.nodeType===1) { split(child); continue; }
        const pieces=child.nodeValue.split(/(\s+)/).map(word=>{
          if(!word.trim()) return word;
          const mask=document.createElement('span');
          mask.className='word-mask';
          mask.setAttribute('aria-hidden','true');
          const ink=document.createElement('span');
          ink.textContent=word;
          mask.append(ink);
          return mask;
        });
        child.replaceWith(...pieces);
      }
    };
    split(title);
    title.setAttribute('aria-label',text);
  }
  // Derive lines from actual font metrics so the stagger survives reflow.
  const lines=()=>{
    for (const heading of titles) {
      const words=[...heading.querySelectorAll('.word-mask')];
      const tops=words.map(word=>word.offsetTop);
      let line=0;
      words.forEach((word,i)=>{
        if(i>0 && tops[i]>tops[i-1]+6) line++;
        word.firstChild.style.animationDelay=(line*82+i*34)+'ms';
      });
    }
  };
  document.fonts.ready.then(lines);
  addEventListener('resize',lines);
  $('intro').classList.add('exposed');
}

function filmstrip(chapters,goTo) {
  const track=$('track'), reel=track.firstElementChild;
  const items=chapters.map((chapter,i)=>{
    const button=document.createElement('button');
    button.type='button';
    button.setAttribute('aria-label',chapter.querySelector('h2').textContent);
    const thumb=new Image();
    thumb.draggable=false;
    thumb.src='/services/assets/island-'+plates[i]+'.webp'; thumb.alt='';
    button.append(thumb);
    button.addEventListener('click',()=>goTo(i+1));
    reel.append(button);
    return button;
  });
  let selected=-1;
  // Horizontal gestures belong to this strip. Vertical ones reach Lenis.
  let drag=null, suppressClick=false, delta=0, wheelTime=0;
  const move=direction=>goTo(1+Math.max(0,Math.min(items.length-1,selected+direction)));
  track.addEventListener('wheel',e=>{
    if (e.ctrlKey || Math.abs(e.deltaX)<=Math.abs(e.deltaY)) return;
    e.preventDefault();
    e.stopPropagation();
    if(e.timeStamp-wheelTime>160) delta=0;
    wheelTime=e.timeStamp;
    if(delta===null) return;
    delta+=e.deltaX*(e.deltaMode===1 ? 16 : 1);
    if(Math.abs(delta)>22) { move(Math.sign(delta)); delta=null; }
  },{passive:false});
  track.addEventListener('pointerdown',e=>{
    if(!e.isPrimary || e.button!==0) return;
    drag={start:e.clientX,id:e.pointerId};
    suppressClick=false;
  });
  track.addEventListener('pointermove',e=>{
    if(!drag || e.pointerId!==drag.id || !(e.buttons&1)) return;
    const dx=e.clientX-drag.start;
    if(Math.abs(dx)<6 && !suppressClick) return;
    if(!track.hasPointerCapture(e.pointerId)) track.setPointerCapture(e.pointerId);
    suppressClick=true;
    reel.style.translate=Math.max(-60,Math.min(60,dx*.64))+'px 0';
  });
  const release=()=>{drag=null;reel.style.translate='';};
  track.addEventListener('pointercancel',release);
  track.addEventListener('pointerup',e=>{
    if(!drag || e.pointerId!==drag.id) return;
    const distance=e.clientX-drag.start;
    if(Math.abs(distance)>24) move(-Math.sign(distance));
    release();
  });
  track.addEventListener('click',e=>{
    if (suppressClick && e.detail>0) e.stopPropagation();
    suppressClick=false;
  },true);
  return (position,visible)=>{
    track.inert=!visible;
    track.classList.toggle('active',visible);
    if(!visible) return;
    reel.style.transform='translate3d('+(-position*25)+'%,0,0)';
    const i=Math.round(position);
    if(selected===i) return;
    selected=i;
    items.forEach((button,j)=>{
      button.toggleAttribute('data-current',j===i);
      button.tabIndex=j===i?0:-1;
      if(j===i) button.setAttribute('aria-current','step');
      else button.removeAttribute('aria-current');
    });
  };
}

// Animate the same island from its small opening position to the first
// camera stop. Project the destination into the opening plane once per resize.
function firstFlight(stage,hero) {
  let start;
  const fit=()=>{
    const w=stage.clientWidth,h=stage.clientHeight;
    start={x:hero.offsetLeft,y:hero.offsetTop,width:hero.offsetWidth,
      origin:parseFloat(getComputedStyle(stage).perspectiveOrigin.split(' ')[1]),w,h};
  };
  fit();
  addEventListener('resize',()=>requestAnimationFrame(fit));
  return (p,L)=>{
    const d=L.isles[0],cameraX=d.x*(L.phone ? .9 : -.12);
    const D=L.phone?560:520,H=L.phone?150:170;
    const pitch=-Math.atan(H/D)*.9;
    const k=L.scale*1600/(1600+D*Math.cos(pitch)-H*Math.sin(pitch));
    const x=start.w*.5+(d.x-cameraX)*k, y=start.origin+(H*Math.cos(pitch)+D*Math.sin(pitch))*k;
    const ratio=(d.w*k)/Math.max(1,start.width);
    hero.style.transform='translate3d('+(x-start.x)*p+'px,'+(y-start.y)*p+'px,0) scale('+(1+p*(ratio-1))+')';
    hero.style.opacity=String(.76+.24*p);
  };
}

export function journeyMotion(stage,chapters,goTo,reduce) {
  const track=filmstrip(chapters,goTo);
  if(reduce) return {scroll:track};
  const grain=document.createElement('canvas');
  grain.width=grain.height=120;
  const ctx=grain.getContext('2d');
  const pixels=ctx.createImageData(120,120);
  for(let i=0;i<pixels.data.length;i+=4) {
    pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=Math.random()*255;
    pixels.data[i+3]=255;
  }
  ctx.putImageData(pixels,0,0);
  const film=document.createElement('div');
  film.className='film-grain';
  film.style.backgroundImage='url('+grain.toDataURL()+')';
  stage.append(film);
  const sky=atmosphere(stage);
  const morph=firstFlight(stage,$('first-plate'));
  titles(stage);
  const hero=[...stage.querySelectorAll('.vista .plate')].map((el,i)=>({el,paint:mountPlate(el,[0,1,3][i],i===2)}));
  let islands=[], time=0, last=-1, t=0;
  function mount() {
    islands=[...stage.querySelectorAll('.isle')].map((host,i)=>{
      const el=host.querySelector('.plate');
      return {host,el,paint:mountPlate(el,i)};
    });
  }
  function animatePlate(plate,paint) {
    plate.el.style.transform='perspective(1050px) rotateX('+(Math.sin(time*.57)*1.25)+'deg) rotateY('+(Math.sin(time*.7)*2.4)+'deg)';
    if(paint) plate.paint?.(time);
  }
  function frame(dt,flight) {
    time+=dt;
    sky(t,time,flight);
    const paint=time-last>=1/32;
    if(paint) last=time;
    if(t<.075) for(const plate of hero) animatePlate(plate,paint);
    if(t>.025) for(const plate of islands) {
      if(Number(plate.host.style.opacity)>.14) animatePlate(plate,paint);
    }
  }
  function scroll(position,visible,progress,L) {
    t=progress;
    track(position,visible);
    if(t<.09) {
      const p=clamp(t/.075);
      morph(p*p*(3-2*p),L);
    }
  }
  return {mount,frame,scroll};
}

