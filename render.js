// Offline CPU renderer for the Locky character. No external packages required.
const fs = require("node:fs"), path = require("node:path"), zlib = require("node:zlib");
const N = 720, pixels = Buffer.alloc((N*4+1)*N);
let material = 1;
function ell(x,y,z,a,b,c) { return (Math.sqrt(x*x/(a*a)+y*y/(b*b)+z*z/(c*c))-1)*Math.min(a,b,c); }
function smooth(a,b,k) { const h=Math.max(0,Math.min(1,.5+.5*(b-a)/k)); return b+(a-b)*h-k*h*(1-h); }
function cap(x,y,z, ax,ay,az,bx,by,bz,r,s) {
  const u=bx-ax,v=by-ay,w=bz-az;
  const h=Math.max(0,Math.min(1,((x-ax)*u+(y-ay)*v+(z-az)*w)/(u*u+v*v+w*w)));
  return Math.sqrt((x-ax-u*h)**2+(y-ay-v*h)**2+(z-az-w*h)**2)-(r+(s-r)*h);
}
function model(x,y,z) {
  let d=ell(x,y-1.16,z+.13,.57,.91,.51), id=1;
  function add(v,m,k=0) { const old=d; d=k?smooth(d,v,k):Math.min(d,v); if(v<old) id=m; }
  add(smooth(cap(x,y,z,.43,.64,-.42,.78,.68,-.58,.20,.17),cap(x,y,z,.78,.68,-.58,1.10,1.18,-.60,.17,.045),.1),1,.10);
  for(const s of [-1,1]) {
    add(ell(x-s*.50,y-.57,z+.25,.33,.46,.39),1,.12);
    add(ell(x-s*.60,y-.19,z+.10,.28,.18,.35),1,.08);
    add(ell(x-s*.31,y-.72,z-.26,.20,.59,.22),1,.10);
    add(ell(x-s*.32,y-.20,z-.40,.25,.19,.34),2,.07);
    for(const dx of [-.115,0,.115]) add(ell(x-s*.32-dx,y-.16,z-.635,.090,.125,.14),2,.025);
  }
  add(ell(x,y-1.42,z-.24,.38,.60,.27),2,.08);
  let head=ell(x,y-2.76,z-.10,.74,.67,.64), hi=1;
  for(const s of [-1,1]) {
    const a=s*.19, ex=x-s*.71, ey=y-2.55;
    const v=ell(Math.cos(a)*ex-Math.sin(a)*ey,Math.sin(a)*ex+Math.cos(a)*ey,z-.02,.23,.56,.34);
    if(v<head) hi=3;
    head=smooth(head,v,.08);
  }
  add(head,hi,.10);
  add(Math.max(ell(x,y-2.105,z-.075,.515,.15,.46),Math.abs(y-2.105)-.075),4);
  add(Math.min(ell(x,y-1.91,z-.54,.155,.17,.05),ell(x,y-2.065,z-.51,.045,.065,.037)),5);
  let muzzle=ell(x,y-2.39,z-.60,.24,.18,.23);
  for(const s of [-1,1]) muzzle=smooth(muzzle,ell(x-s*.19,y-2.50,z-.65,.255,.205,.24),.055);
  add(muzzle,2,.055);
  add(cap(x,y,z,0,2.46,.89,0,2.38,.84,.010,.012),9);
  for(const s of [-1,1]) add(cap(x,y,z,0,2.38,.84,s*.14,2.44,.84,.012,.007),9);
  add(ell(x,y-2.38,z-.835,.11,.008,.043),9);
  add(ell(x,y-2.635,z-.862,.19*Math.max(.65,Math.min(1.13,.91+(y-2.635)*1.7)),.115,.145),6);
  for(const s of [-1,1]) {
    const ex=x-s*.345,ey=y-2.87,ez=z-.625;
    add(ell(ex,ey,ez,.190,.193,.130),7);
    add(ell(ex,ey,ez-.036,.174,.176,.125),8);
    add(ell(ex+.012,ey,ez-.132,.121,.135,.060),10);
    add(ell(ex+.012,ey,ez-.170,.066,.088,.040),11);
  }
  material=id; return d;
}
const norm=(a,b,c)=>{const l=Math.hypot(a,b,c)||1;return [a/l,b/l,c/l];};
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const fw=norm(-1.65,-.01,-7), right=norm(...cross(fw,[0,1,0])), up=cross(right,fw);
const key=norm(-3,5,4), fill=norm(3,2,3), rim=norm(2,3,-4);
const colors={1:[.87,.49,.15],2:[.96,.83,.62],3:[.69,.34,.075],4:[.055,.20,.64],5:[.78,.57,.27],6:[.17,.088,.055],7:[.18,.105,.052],8:[.35,.22,.11],9:[.32,.11,.08],10:[.25,.34,.12],11:[.018,.029,.019]};
function hash(x,y,z) { const t=Math.sin(x*127.1+y*311.7+z*74.7)*43758.5453; return t-Math.floor(t); }
for(let y=0;y<N;y++) for(let x=0;x<N;x++) {
  const u=(x+.5-N/2)/N,v=(N/2-y-.5)/N;
  const rd=norm(fw[0]*1.85+right[0]*u+up[0]*v,fw[1]*1.85+right[1]*u+up[1]*v,fw[2]*1.85+right[2]*u+up[2]*v);
  const b=1.65*rd[0]+.01*rd[1]+7*rd[2], c=1.65**2+.01**2+7**2-4.5;
  const disc=b*b-c; let rgb, hitPixel=false;
  const glow=Math.max(0,1-Math.hypot(u*1.35,(v-.08)*1.25));
  const shadow=Math.exp(-((u/.23)**2+((v+.41)/.035)**2))*.38;
  rgb=[(24+42*glow)*(1-shadow),(43+54*glow)*(1-shadow),(55+53*glow)*(1-shadow)];
  if(disc>0) {
    let t=-b-Math.sqrt(disc), end=-b+Math.sqrt(disc), d=1, px=0,py=0,pz=0;
    for(let i=0;i<80&&t<end;i++) {
      px=1.65+rd[0]*t;py=1.65+rd[1]*t;pz=7+rd[2]*t;
      d=model(px,py,pz); if(d<.0018) break; t+=d*.82;
    }
    if(d<.0035&&t<end) {
      hitPixel=true;
      const id=material, e=.002;
      const n=norm(model(px+e,py,pz)-model(px-e,py,pz),model(px,py+e,pz)-model(px,py-e,pz),model(px,py,pz+e)-model(px,py,pz-e));
      const view=rd.map(a=>-a), half=norm(key[0]+view[0],key[1]+view[1],key[2]+view[2]);
      let ao=1;
      const occ=model(px+n[0]*.09,py+n[1]*.09,pz+n[2]*.09);
      ao=Math.max(.45,Math.min(1,1-(.09-occ)*3));
      const diffuse=Math.max(0,dot(n,key)), second=Math.max(0,dot(n,fill)), back=Math.max(0,dot(n,rim))**1.3;
      const rough=id===11?.12:id===10?.19:id===5||id===4?.25:id===6?.29:.72;
      const spec=Math.max(0,dot(n,half))**(140+(12-140)*rough)*(.65+(.08-.65)*rough);
      const grain=id<=3?.975+hash(Math.floor(px*240),Math.floor(py*240),Math.floor(pz*240))*.05:1;
      let base=colors[id].slice();
      if(id===5 && pz>.54 && ((Math.abs(px+.035)<.012&&Math.abs(py-1.91)<.07)||(Math.abs(px)<.045&&Math.abs(py-1.85)<.012))) base=base.map(a=>a*.4);
      if(id===6) {const d=((Math.abs(px)-.078)*42)**2+((py-2.65)*65)**2;base=base.map(a=>a*(1-.68*Math.exp(-d)));}
      if(id===10) { const f=hash(Math.floor(px*100),Math.floor(py*100),Math.floor(pz*100));base=[.13+.27*f,.21+.27*f,.075+.085*f]; }
      const light=[.37*ao+diffuse*.83+.52*second*.28+back*.55,.40*ao+.83*diffuse*.83+.72*second*.28+.72*back*.55,.43*ao+.60*diffuse*.83+second*.28+.35*back*.55];
      rgb=base.map((a,i)=>255*Math.min(1,Math.max(0,a*light[i]*grain+spec))**.83);
      if((id===8||id===10||id===11)&&pz>.76) {
        const s=px<0?-1:1;
        const gleam=Math.hypot(px-(s*.345-.047),py-2.915);
        const small=Math.hypot(px-(s*.345+.024),py-2.833);
        if(gleam<.020||small<.009) rgb=[250,246,219];
      }
    }
  }
  const off=y*(N*4+1)+1+x*4;
  pixels[off]=Math.min(255,rgb[0]);pixels[off+1]=Math.min(255,rgb[1]);pixels[off+2]=Math.min(255,rgb[2]);pixels[off+3]=hitPixel?255:0;
}
const table=Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++) n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0;});
function chunk(type,data) {
  const name=Buffer.from(type), len=Buffer.alloc(4), crc=Buffer.alloc(4);
  len.writeUInt32BE(data.length);let c=0xffffffff;
  for(const b of Buffer.concat([name,data])) c=table[(c^b)&255]^(c>>>8);
  crc.writeUInt32BE((c^0xffffffff)>>>0);return Buffer.concat([len,name,data,crc]);
}
const header=Buffer.alloc(13);header.writeUInt32BE(N,0);header.writeUInt32BE(N,4);header[8]=8;header[9]=6;
const png=Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk("IHDR",header),chunk("IDAT",zlib.deflateSync(pixels)),chunk("IEND",Buffer.alloc(0))]);
fs.writeFileSync(path.join(__dirname,"locky-3d.png"),png);
console.log("Render guardado.");
