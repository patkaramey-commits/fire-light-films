// Lit, evolving cloud volumes. The small upper atmosphere video contains only
// open sky. Its time follows the flight, while wind continues between stops.
const vertex = `#version 300 es
  in vec2 pos;
  out vec2 uv;
  void main() {
    uv=vec2(.5+.5*pos.x, .5-.5*pos.y);
    gl_Position=vec4(pos,0.,1.);
  }
`;
const fragment = `#version 300 es
  precision highp float;
  precision highp sampler3D;
  in vec2 uv;
  out vec4 color;
  uniform sampler2D cirrus, vapor;
  uniform sampler3D weather;
  uniform vec2 size;
  uniform float progress, clock, travel;
  const vec3 sunlight=vec3(1.,.79,.57);

  float hash(vec2 p) {
    vec3 p3=fract(vec3(p.xyx)*.1031);
    p3+=dot(p3,p3.yzx+33.33);
    return fract((p3.x+p3.y)*p3.z);
  }
  float body(vec3 p) {
    // The prevailing wind carries the whole mass. A slower, denser core
    // and rising wisps shear against each other along the sunlit edges.
    vec3 q=p*vec3(.179,.16,.185)-clock*vec3(.0058,.0006,.0008);
    float n=texture(weather,q).r;
    float mound=texture(weather,p*.061+vec3(.23-clock*.0013,-.1,.3)).r;
    return .55 + 3.65*(n-.5)+1.4*(mound-.5) - p.y;
  }
  float density(vec3 p) {
    float d=body(p);
    if (d < -.55) return 0.;
    vec3 q=p.zxy*vec3(.62,.73,.66) - clock*vec3(.002,.026,.004);
    d+=(texture(weather,q).r-.48)*1.16;
    d+=(texture(weather,3.73*q+vec3(0.,-.009,-.017)*clock).r-.52)*.54;
    return smoothstep(-.14,.35,d);
  }
  // Sample optical depth between a point in the cloud and the low sun.
  float transmittance(vec3 p, vec3 sun) {
    float a=.12*smoothstep(-.09,.25,body(p+sun*.11));
    a+=.26*smoothstep(-.12,.28,body(p+sun*.36));
    a+=.58*smoothstep(-.16,.38,body(p+sun*.86));
    a+=1.14*smoothstep(-.24,.55,body(p+sun*1.77));
    return exp(-a*5.6);
  }
  // A distant, detached cloud layer. The coordinates are in viewport
  // heights, so its proportions don't change when the phone rotates.
  vec3 highClouds(vec3 sky,vec2 screen,float lightAmount) {
    vec2 p=vec2((screen.x-.5)*size.x/size.y,screen.y);
    p.x+=sin(progress*17.)*.095;
    p.y-=travel*.052;
    vec3 eddy=vec3(p*vec2(.9,1.6),clock*.007);
    float curl=texture(weather,eddy-vec3(clock*.009,0.,0.)).r-.5;
    float gust=texture(weather,eddy*2.7-vec3(clock*.037,0.,0.)).r-.5;
    p.y+=.025*curl+.009*gust;
    // The two levels have different wind speeds and cloud cover.
    vec2 high=vec2(fract((p.x+.34-clock*.011)/1.47), (p.y-.175)/.16);
    vec2 low=vec2(fract((p.x+.92-clock*.016)/1.94), (p.y-.265)/.31);
    vec4 wisp=texture(vapor,vec2(high.x,.605+.395*clamp(high.y,0.,1.)));
    vec4 cloud=texture(vapor,vec2(low.x,.605*clamp(low.y,0.,1.)));
    float thin=smoothstep(0.,.135,min(min(high.x,1.-high.x),min(high.y,1.-high.y)));
    float thick=smoothstep(0.,.12,min(min(low.x,1.-low.x),min(low.y,1.-low.y)));
    float cover=1.-smoothstep(.07,.4,abs(p.x));
    float light=.63+.45*lightAmount;
    sky=mix(sky,wisp.rgb*light,thin*wisp.a*(.29+.36*curl)*(1.-.85*cover));
    return mix(sky,cloud.rgb*light,thick*cloud.a*(.84+.25*gust)*(1.-.45*cover));
  }
  vec3 skyColor(vec2 screen,vec3 ray,vec3 sun) {
    vec2 coords=vec2(.5+(screen.x-.5)*clamp(size.x/size.y*.43,.26,.92),clamp(screen.y*2.1,.0,1.));
    vec3 high=texture(cirrus,coords).rgb;
    float mist=pow(clamp(1.0-max(0.,ray.y)*1.9,0.,1.),2.);
    float falloff=max(dot(ray,sun),0.);
    vec3 night=vec3(.056,.051,.067)+vec3(.39,.35,.33)*pow(high.r,3.);
    vec3 horizon=vec3(.54,.385,.305)+sunlight*(.06+.17*pow(falloff,6.));
    vec3 sky=highClouds(mix(night,horizon,mist),screen,pow(falloff,7.));
    sky+=vec3(1.,.54,.22)*pow(falloff,22.)*.44;
    sky+=vec3(1.,.78,.55)*pow(falloff,135.)*.44;
    return sky;
  }
  void main(){
    vec2 slope=vec2((uv.x-.5)*size.x/size.y,.5-uv.y);
    float drift=sin(progress*17.);
    vec3 eye=vec3(1.16+.68*drift,1.81-.51*travel,1.15+progress*10.);
    vec3 ray=normalize(vec3(slope.x*.87+.025*drift,slope.y-.064,1.));
    vec3 sun=normalize(vec3(-.23+.26*sin(progress*7.),.044,1.));
    vec3 sky=skyColor(uv,ray,sun);
    vec3 sum=vec3(0.);
    float through=1.;
    float edge=smoothstep(.21,.6,abs(uv.x-.5));
    float jitter=hash(gl_FragCoord.xy);
    float dist=.65+.008*jitter;
    // Steps expand at distance. Empty space and opaque paths exit early.
    for(int i=0;i<104;i++){
      vec3 p=eye+ray*dist;
      float flank=smoothstep(.72,2.83,abs(ray.x)*min(dist,4.6));
      p.y-=(flank*.58+edge*.27)*smoothstep(.24,2.25,dist);
      if (p.y>3.15 || through<.016 || dist>21.) break;
      float stepSize=.041+dist*.031;
      float mass=density(p);
      if(mass>.001){
        float direct=transmittance(p,sun);
        float up=clamp((p.y+.19)*.62,.0,1.);
        float rim=pow(max(0.,dot(sun,ray)),7.);
        vec3 shade=mix(vec3(.10,.092,.10),vec3(.405,.41,.46),up);
        // Warm multiple scattering at the edge, cooler ambient light below.
        vec3 scatter=shade + sunlight*direct*(.64+.52*rim) + sunlight*(.035+.035*rim);
        scatter+=sunlight*.16*sqrt(direct)*(1.-mass*.59);
        scatter=mix(scatter,sky,1.-exp(-.053*dist));
        float opacity=1.-exp(-stepSize*mass*6.5);
        sum+=through*opacity*scatter;
        through*=1.-opacity;
      }
      dist+=stepSize;
    }
    vec3 rgb=sum+through*sky;
    rgb=rgb/(1.+.42*rgb)*1.15;
    rgb+=(hash(gl_FragCoord.xy+floor(clock*12.))-.5)*.024;
    color=vec4(rgb,1.);
  }
`;

// Build a periodic noise volume once. WebGL interpolates neighbouring voxels
// in all three dimensions, avoiding repeated noise calculations per ray step.
function field(size) {
  let state=2748;
  function random() {
    state=(Math.imul(1664525,state)+1013904223)>>>0;
    return state/4294967296;
  }
  const data=new Float32Array(size**3);
  const mix=(a,b,t)=>a+(b-a)*t;
  for(let cells=4;cells<=size;cells*=2){
    const values=Float32Array.from({length:cells**3},random);
    const smooth=Float32Array.from({length:size},(_,i)=>{
      const t=(i*cells/size)%1;
      return t*t*(3-2*t);
    });
    const lower=Uint16Array.from({length:size},(_,i)=>Math.floor(i*cells/size));
    const upper=lower.map(i=>(i+1)%cells);
    const gain=.49*Math.pow(4/cells,.83);
    let a=0;
    for(let z=0;z<size;z++){
      const fz=lower[z]*cells*cells,bz=upper[z]*cells*cells;
      for(let y=0;y<size;y++){
        const A=fz+lower[y]*cells, B=fz+upper[y]*cells;
        const C=bz+lower[y]*cells, D=bz+upper[y]*cells;
        for(let x=0;x<size;x++){
          const l=lower[x],r=upper[x],t=smooth[x];
          const front=mix(mix(values[A+l],values[A+r],t),mix(values[B+l],values[B+r],t),smooth[y]);
          const back=mix(mix(values[C+l],values[C+r],t),mix(values[D+l],values[D+r],t),smooth[y]);
          data[a++]+=gain*(mix(front,back,smooth[z])-.5);
        }
      }
    }
  }
  return Uint8Array.from(data,v=>Math.min(255,Math.max(0,128+330*v)));
}

function shader(canvas,bank) {
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false});
  if (!gl) return;
  const program=gl.createProgram();
  for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
    const part=gl.createShader(type);
    gl.shaderSource(part,source);
    gl.compileShader(part);
    if(!gl.getShaderParameter(part,gl.COMPILE_STATUS)) {
      console.warn(gl.getShaderInfoLog(part));
      return;
    }
    gl.attachShader(program,part);
    gl.deleteShader(part);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)) return;
  gl.useProgram(program);
  const buffer=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  const position=gl.getAttribLocation(program,'pos');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position,2,gl.FLOAT,false,0,0);
  const uniform = name => gl.getUniformLocation(program,name);
  const size=uniform('size'),clock=uniform('clock'),progress=uniform('progress'),travel=uniform('travel');

  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_3D,gl.createTexture());
  gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texImage3D(gl.TEXTURE_3D,0,gl.R8,64,64,64,0,gl.RED,gl.UNSIGNED_BYTE,field(64));
  gl.uniform1i(uniform('weather'),1);
  gl.activeTexture(gl.TEXTURE2);
  const vapor=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,vapor);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  gl.uniform1i(uniform('vapor'),2);
  let uploaded=false;
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([170,182,201,255]));
  gl.uniform1i(uniform('cirrus'),0);
  return (frame,t,time,flight)=>{
    if(gl.isContextLost()) return;
    if (!uploaded && bank.complete && bank.naturalWidth) {
      gl.activeTexture(gl.TEXTURE2);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,bank);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
      gl.activeTexture(gl.TEXTURE0);
      uploaded=true;
    }
    if(frame) gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,frame);
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.uniform2f(size,innerWidth,innerHeight);
    gl.uniform1f(clock,time);
    gl.uniform1f(progress,t);
    gl.uniform1f(travel,flight);
    gl.drawArrays(gl.TRIANGLES,0,3);
  };
}

// Close clouds drift between the lens and the islands. Each crossing starts
// and ends beyond the frame, including at maximum camera yaw. These layers
// also work when the browser can't draw the distant volume.
function nearClouds(stage) {
  const layers = [
    // initial centre, altitude, width, seconds per pass, opacity, thin, mirror
    [.86,.66,.72, 71,.66,false,false],
    [.09,.71,.98, 59,.67,false,true],
    [.48,.74,.81, 44,.31,true, true],
    [.96,.82,1.24,38,.55,false,true],
    [.05,.59,.54, 49,.27,true, false],
  ].map(([start,y,span,period,opacity,thin,mirror],i)=>{
    const el=document.createElement('div');
    el.className='vapor'+(thin?' vapor-thin':'');
    el.setAttribute('aria-hidden','true');
    stage.append(el);
    return {el,start,y,span,period,opacity,mirror,i};
  });
  let w,h,rise;
  function fit() {
    w=stage.clientWidth;
    h=stage.clientHeight;
    // Follow the higher camera position above the copy on portrait screens.
    const originY=parseFloat(getComputedStyle(stage).perspectiveOrigin.split(' ')[1]);
    rise=Math.max(0,.51-originY/h)*.8;
    for(const layer of layers) {
      const width=layer.span*Math.min(h,w*1.06);
      layer.el.style.width=width+'px';
      layer.width=width;
      layer.margin=width*.75+w*.11;
    }
  }
  fit();
  addEventListener('resize',fit);
  return (progress,time,flight)=>{
    const yaw=Math.sin(progress*17.);
    const offset=rise*Math.min(1,progress/.075);
    for (const layer of layers) {
      const {el,start,width,margin,y,period,opacity,mirror,i}=layer;
      const range=w+2*margin;
      const depth=50/period;
      const drift=(start*w+margin+range*(time/period+progress*depth*.15))%range;
      const x=drift-margin-yaw*w*.07*depth;
      const lift=Math.sin(.24*time+2.7*i)*.012;
      const height=h*(y+lift-offset-flight*.15*depth);
      const scale=1+flight*.31*depth;
      const center=Math.max(0,1-Math.abs(x/w-.5)*3.2);
      el.style.opacity=opacity*(1-.53*center)*(1-.28*flight);
      el.style.transform='translate3d('+(x-width*.5)+'px,'+height+'px,0) translateY(-50%) scale('+(mirror?-scale:scale)+','+scale+')';
    }
  };
}

export function atmosphere(stage) {
  const drift=nearClouds(stage);
  const surface=document.createElement('canvas');
  const layer=stage.querySelector('.environment');
  layer.append(surface);
  const bank=new Image();
  bank.src='/services/assets/cumulus.webp';
  let draw=shader(surface,bank), dirty=true, last=-1;
  if(!draw) return drift;
  const video=document.createElement('video');
  video.playsInline=true;
  video.muted=true;
  video.preload='auto';
  video.src='/services/assets/cirrus.mp4';
  // Lower just the cloud resolution under sustained load. The painted islands
  // and text stay at their original resolution.
  let quality=1, slowTime=0, lastTick=0;
  function fit(){
    const ratio=quality*Math.min(1,1280/innerWidth,900/innerHeight);
    surface.width=Math.round(innerWidth*ratio);
    surface.height=Math.round(innerHeight*ratio);
    dirty=true;
  }
  fit();
  addEventListener('resize',fit);
  surface.addEventListener('webglcontextlost',e=>{
    e.preventDefault();
    draw=null;
    layer.classList.remove('lit');
  });
  surface.addEventListener('webglcontextrestored',()=>{ draw=shader(surface,bank); dirty=true; });
  video.addEventListener('loadeddata',()=>{dirty=true;});
  video.addEventListener('seeked',()=>{dirty=true;});
  return (progress,now,flight)=>{
    drift(progress,now,flight);
    if(!draw) return;
    const elapsed=now-lastTick;
    lastTick=now;
    slowTime=elapsed>.032 ? slowTime+elapsed : Math.max(0,slowTime-elapsed);
    if(slowTime>1.6 && quality>.62) {
      quality*=.75;
      slowTime=0;
      fit();
    }
    const ready=video.readyState>=2 && Number.isFinite(video.duration);
    if(dirty || now-last>=1/30-.001) {
      draw(dirty && ready ? video : null,progress,now,flight);
      if(dirty) layer.classList.add('lit');
      last=now;
      dirty=false;
    }
    if(!ready) return;
    const target=Math.min(Math.max(0,video.duration-.06),progress*video.duration);
    if(!video.seeking && Math.abs(video.currentTime-target)>.045) video.currentTime=target;
  };
}
