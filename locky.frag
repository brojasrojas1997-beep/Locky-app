precision highp float;
uniform vec2 resolution;
uniform float clockTime;
uniform float mood;
varying vec2 uv;

mat2 turn(float a) { float c=cos(a), s=sin(a); return mat2(c,-s,s,c); }
float ell(vec3 p, vec3 r) { return (length(p/r)-1.0)*min(r.x,min(r.y,r.z)); }
float capsule(vec3 p, vec3 a, vec3 b, float r1, float r2) {
  vec3 v=b-a; float h=clamp(dot(p-a,v)/dot(v,v),0.0,1.0);
  return length(p-a-v*h)-mix(r1,r2,h);
}
float blend(float a,float b,float k) {
  float h=clamp(.5+.5*(b-a)/k,0.0,1.0);
  return mix(b,a,h)-k*h*(1.0-h);
}
vec2 join(vec2 a,vec2 b,float k) {
  return vec2(blend(a.x,b.x,k), a.x<b.x?a.y:b.y);
}
vec2 pick(vec2 a,vec2 b) { return a.x<b.x?a:b; }
vec2 model(vec3 p) {
  vec2 dog=vec2(ell(p-vec3(0.,1.16,-.13),vec3(.57,.91,.51)),1.);
  float wag=sin(clockTime*(1.8+2.0*mood))*.13;
  vec3 t0=vec3(.43,.64,-.42), t1=vec3(.78,.68,-.58+wag);
  vec3 t2=vec3(1.02,.92,-.65+wag*1.6), t3=vec3(1.12,1.18,-.60+wag*2.);
  float tail=blend(capsule(p,t0,t1,.20,.17),capsule(p,t1,t2,.17,.13),.10);
  tail=blend(tail,capsule(p,t2,t3,.13,.045),.08);
  dog=join(dog,vec2(tail,1.),.10);
  for(int side=0;side<2;side++) {
    float s=side==0?-1.:1.;
    vec3 q=p;
    dog=join(dog,vec2(ell(q-vec3(s*.50,.57,-.25),vec3(.33,.46,.39)),1.),.12);
    dog=join(dog,vec2(ell(q-vec3(s*.60,.19,-.10),vec3(.28,.18,.35)),1.),.08);
    dog=join(dog,vec2(ell(q-vec3(s*.31,.72,.26),vec3(.20,.59,.22)),1.),.10);
    dog=join(dog,vec2(ell(q-vec3(s*.32,.20,.40),vec3(.25,.19,.34)),2.),.07);
    for(int toe=0;toe<3;toe++) {
      float dx=(float(toe)-1.)*.115;
      dog=join(dog,vec2(ell(q-vec3(s*.32+dx,.16,.635),vec3(.090,.125,.14)),2.),.025);
    }
  }
  vec2 chest=vec2(ell(p-vec3(0.,1.42,.24),vec3(.38,.60,.27)),2.);
  dog=join(dog,chest,.08);
  // Head and its features move together around the neck.
  vec3 h=p-vec3(0.,2.08,.06);
  h.xz=turn(sin(clockTime*.72)*.035+sin(clockTime*2.5)*.045*mood)*h.xz;
  h.xy=turn(sin(clockTime*1.1)*.025+.055*mood*sin(clockTime*2.1))*h.xy;
  h+=vec3(0.,2.08,.06);
  vec2 head=vec2(ell(h-vec3(0.,2.76,.10),vec3(.74,.67,.64)),1.);
  for(int side=0;side<2;side++) {
    float s=side==0?-1.:1.;
    vec3 ear=h-vec3(s*.71,2.55,.02);
    ear.xy=turn(s*(.19+.03*sin(clockTime*1.5)))*ear.xy;
    head=join(head,vec2(ell(ear,vec3(.23,.56,.34)),3.),.08);
  }
  dog=join(dog,head,.10);
  float collar=ell(p-vec3(0.,2.105,.075),vec3(.515,.15,.46));
  float cut=abs(p.y-2.105)-.075;
  collar=max(collar,cut);
  dog=pick(dog,vec2(collar,4.));
  float tag=ell(h-vec3(0.,1.91,.54),vec3(.155,.17,.050));
  float loop=ell(h-vec3(0.,2.065,.51),vec3(.045,.065,.037));
  dog=pick(dog,vec2(min(tag,loop),5.));
  vec2 muzzle=vec2(ell(h-vec3(0.,2.39,.60),vec3(.24,.18,.23)),2.);
  for(int side=0;side<2;side++) {
    float s=side==0?-1.:1.;
    muzzle=join(muzzle,vec2(ell(h-vec3(s*.19,2.50,.65),vec3(.255,.205,.24)),2.),.055);
  }
  dog=join(dog,muzzle,.055);
  float mouthOpen=.003+.052*mood*(.5+.5*sin(clockTime*15.));
  float smile=capsule(h,vec3(0.,2.46,.89),vec3(0.,2.38,.84),.010,.012);
  for(int side=0;side<2;side++) {
    float s=side==0?-1.:1.;
    smile=min(smile,capsule(h,vec3(0.,2.38,.84),vec3(s*.14,2.44,.84),.012,.007));
  }
  smile=min(smile,ell(h-vec3(0.,2.38,.835),vec3(.11,mouthOpen,.043)));
  dog=pick(dog,vec2(smile,9.));
  vec3 nose=h-vec3(0.,2.635,.862);
  dog=pick(dog,vec2(ell(nose,vec3(.19*clamp(.91+nose.y*1.7,.65,1.13),.115,.145)),6.));
  float blink=1.-.94*exp(-pow(mod(clockTime+1.3,5.1)-2.55,2.)*850.);
  for(int side=0;side<2;side++) {
    float s=side==0?-1.:1.;
    vec3 e=h-vec3(s*.345,2.87,.625);
    e.y/=max(blink,.06);
    dog=pick(dog,vec2(ell(e,vec3(.190,.193,.130)),7.));
    dog=pick(dog,vec2(ell(e-vec3(0.,0.,.036),vec3(.174,.176,.125)),8.));
    dog=pick(dog,vec2(ell(e-vec3(-.012,0.,.132),vec3(.121,.135,.060)),10.));
    dog=pick(dog,vec2(ell(e-vec3(-.012,0.,.170),vec3(.066,.088,.040)),11.));
  }
  return dog;
}
float hash(vec3 p) {
  p=fract(p*.1031); p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
}
float noise(vec3 p) {
  vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),
                 mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),
                 mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);
}
vec3 normalAt(vec3 p) {
  vec2 e=vec2(.002,-.002);
  return normalize(e.xyy*model(p+e.xyy).x+e.yyx*model(p+e.yyx).x+
                   e.yxy*model(p+e.yxy).x+e.xxx*model(p+e.xxx).x);
}
float occlusion(vec3 p,vec3 n) {
  float a=0., w=1.;
  for(int i=1;i<=3;i++) {
    float h=.055*float(i);
    a+=(h-model(p+n*h).x)*w; w*=.55;
  }
  return clamp(1.-2.1*a,.35,1.);
}
float shadow(vec3 p,vec3 l) {
  float res=1., t=.025;
  for(int i=0;i<18;i++) {
    float h=model(p+l*t).x;
    res=min(res,12.*h/t);
    t+=clamp(h,.035,.28);
    if(res<.02 || t>4.) break;
  }
  return clamp(res,.12,1.);
}
void main() {
  vec2 xy=(gl_FragCoord.xy-.5*resolution)/resolution.y;
  vec3 ro=vec3(1.65,1.65,7.0), target=vec3(0.,1.64,0.);
  vec3 fw=normalize(target-ro), right=normalize(cross(fw,vec3(0,1,0))), up=cross(right,fw);
  vec3 rd=normalize(fw*1.85+right*xy.x+up*xy.y);
  vec3 center=vec3(0.,1.64,0.);
  vec3 oc=ro-center; float b=dot(oc,rd), c=dot(oc,oc)-4.5;
  float disc=b*b-c;
  if(disc<0.) { gl_FragColor=vec4(0.); return; }
  float t=max(0.,-b-sqrt(disc)), end=-b+sqrt(disc);
  vec2 hit=vec2(1.,0.); vec3 p=ro;
  for(int i=0;i<90;i++) {
    p=ro+rd*t; hit=model(p);
    if(hit.x<.0018 || t>end) break;
    t+=hit.x*.82;
  }
  if(hit.x>.0035 || t>end) { gl_FragColor=vec4(0.); return; }
  vec3 n=normalAt(p), view=-rd, base=vec3(.87,.49,.15);
  float id=hit.y, rough=.72, metallic=0.;
  if(id==2.) base=vec3(.96,.83,.62);
  if(id==3.) base=vec3(.69,.34,.075);
  if(id==4.) { base=vec3(.055,.20,.64); rough=.27; metallic=.24; }
  if(id==5.) { base=vec3(.78,.57,.27); rough=.23; metallic=.76; }
  if(id==6.) { base=vec3(.17,.088,.055); rough=.29; }
  if(id==7.) { base=vec3(.18,.105,.052); rough=.40; }
  if(id==8.) { base=vec3(.35,.22,.11); rough=.20; }
  if(id==9.) { base=vec3(.32,.11,.08); rough=.52; }
  if(id==10.) {
    float fleck=noise(p*95.);
    base=mix(vec3(.13,.21,.075),vec3(.40,.48,.16),fleck); rough=.20;
  }
  if(id==11.) { base=vec3(.018,.029,.019); rough=.12; }
  if(id<=3.) {
    float grain=noise(p*165.);
    float fibers=noise(p*vec3(82.,27.,82.));
    base*=.96+.05*grain+.035*fibers;
    n=normalize(n+vec3(grain-.5,fibers-.5,noise(p*121.)-.5)*.026);
    if(id==2. && p.y<.37 && p.z>.45) {
      float toe=abs(abs(p.x)-.32);
      base*=1.-.10*exp(-pow((toe-.073)*100.,2.));
    }
  }
  if(id==5.) {
    vec2 g=p.xy-vec2(0.,1.91);
    float letter=max(abs(g.x+.035)-.012,abs(g.y)-.070);
    float foot=max(abs(g.x)-.045,abs(g.y+.060)-.012);
    if(min(letter,foot)<0. && p.z>.54) base*=.40;
  }
  if(id==6.) {
    vec2 nostril=vec2(abs(p.x)-.078,p.y-2.65);
    base*=1.-.68*exp(-dot(nostril*vec2(42.,65.),nostril*vec2(42.,65.)));
  }
  vec3 key=normalize(vec3(-3.,5.,4.)), fill=normalize(vec3(3.,2.,3.));
  vec3 rim=normalize(vec3(2.,3.,-4.));
  float ao=occlusion(p,n), sh=shadow(p+n*.012,key);
  float diffuse=max(dot(n,key),0.)*sh;
  float second=max(dot(n,fill),0.);
  float back=pow(max(dot(n,rim),0.),1.3);
  vec3 light=vec3(.37,.40,.43)*ao+vec3(1.,.83,.60)*diffuse*.83+
             vec3(.52,.72,1.)*second*.28+vec3(1.,.72,.35)*back*.55;
  vec3 halfv=normalize(key+view);
  float spec=pow(max(dot(n,halfv),0.),mix(140.,12.,rough))*mix(.65,.08,rough);
  vec3 color=base*light*(1.-metallic*.12)+mix(vec3(1.),base,metallic)*spec*sh;
  float fres=pow(1.-max(dot(n,view),0.),4.);
  color+=vec3(.28,.35,.30)*fres*.20;
  if(id==10. || id==11.) {
    float glint=pow(max(dot(n,normalize(vec3(-.35,.55,1.))),0.),190.);
    color+=vec3(1.,.96,.84)*glint*1.8;
  }
  if((id==8. || id==10. || id==11.) && p.z>.76) {
    float s=p.x<0.?-1.:1.;
    vec2 g=p.xy-vec2(s*.345-.047,2.915);
    float gleam=1.-smoothstep(.014,.023,length(g));
    vec2 g2=p.xy-vec2(s*.345+.024,2.833);
    gleam=max(gleam,1.-smoothstep(.006,.011,length(g2)));
    color=mix(color,vec3(1.,.98,.86),gleam);
  }
  color=pow(clamp(color,0.,1.),vec3(.83));
  gl_FragColor=vec4(color,1.);
}
