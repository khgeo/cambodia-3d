// Rocks for the map, ported from Rupa 3D's rock generator: fractured blocks with flat cleavage faces, chipped edges,
// straight cracks, bedding ledges, crevice shading and moss on the tops. Vertex-coloured, base at y = 0, about 1 m across.
import * as THREE from 'three';
import { mulberry32 } from './geo.js?v=131';
const V = THREE.Vector3, rng = s => mulberry32(s * 7919 + 13);
class MB { constructor() { this.p = []; this.c = []; this.I = []; } v(x, y, z, c) { this.p.push(x, y, z); this.c.push(c[0], c[1], c[2]); return this.p.length / 3 - 1; } t(a, b, c) { this.I.push(a, b, c); } done() { return this; } }
function makeNoise(seed){const r=rng(seed*7+3),p=[...Array(256).keys()];for(let i=255;i>0;i--){const j=Math.floor(r()*(i+1));[p[i],p[j]]=[p[j],p[i]]}const P=new Uint16Array(512);for(let i=0;i<512;i++)P[i]=p[i&255];const G=new Float32Array(256);for(let i=0;i<256;i++)G[i]=r()*2-1;
const h=(x,y,z)=>G[P[P[P[x&255]+(y&255)]+(z&255)]],s=t=>t*t*(3-2*t),L=(a,b,t)=>a+(b-a)*t;
return(x,y,z)=>{const X=Math.floor(x),Y=Math.floor(y),Z=Math.floor(z),u=s(x-X),v=s(y-Y),w=s(z-Z);return L(L(L(h(X,Y,Z),h(X+1,Y,Z),u),L(h(X,Y+1,Z),h(X+1,Y+1,Z),u),v),L(L(h(X,Y,Z+1),h(X+1,Y,Z+1),u),L(h(X,Y+1,Z+1),h(X+1,Y+1,Z+1),u),v),w)}}
const fbm=(n,x,y,z,o)=>{let a=.5,f=1,s=0;for(let i=0;i<o;i++){s+=a*n(x*f,y*f,z*f);a*=.5;f*=2.03}return s};
function icosphere(sub){const t=(1+Math.sqrt(5))/2;let v=[[-1,t,0],[1,t,0],[-1,-t,0],[1,-t,0],[0,-1,t],[0,1,t],[0,-1,-t],[0,1,-t],[t,0,-1],[t,0,1],[-t,0,-1],[-t,0,1]].map(a=>new V(...a).normalize());
let f=[[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]];
for(let s=0;s<sub;s++){const cache=new Map(),mid=(a,b)=>{const k=a<b?a+'_'+b:b+'_'+a;if(cache.has(k))return cache.get(k);v.push(v[a].clone().add(v[b]).normalize());cache.set(k,v.length-1);return v.length-1};const nf=[];for(const[a,b,c]of f){const ab=mid(a,b),bc=mid(b,c),ca=mid(c,a);nf.push([a,ab,ca],[b,bc,ab],[c,ca,bc],[ab,bc,ca])}f=nf}return{v,f}}
// rocks after reference scans: a convex block cut by random fracture planes (soft-min of plane distances), so faces are flat
// cleavage planes meeting at sharp but chipped edges; then fine noise, cracks, sandstone layers or laterite pits; colour by
// stone with darker crevices, pale edges and moss / lichen on the upward faces
function genRock(o){const sub=o.hd?6:3,{v,f}=icosphere(sub),N=makeNoise(o.seed),R=rng(o.seed),r=o.rough,shape=o.shape||'boulder',moss=o.moss??.3,
ty={granite:{c:[.62,.62,.6],c2:[.28,.29,.29],f:1.6,spk:1},sandstone:{c:[.78,.67,.5],c2:[.5,.4,.28],f:1.2,layers:1},laterite:{c:[.64,.33,.2],c2:[.3,.13,.08],f:1.9,pits:1},limestone:{c:[.86,.82,.72],c2:[.55,.5,.42],f:1.3,pits:.5},basalt:{c:[.36,.36,.36],c2:[.12,.12,.13],f:1.7}}[o.stone]||{c:[.6,.6,.58],c2:[.3,.3,.3],f:1.5},
AX={boulder:[1,.68,.82],block:[1,.8,.85],slab:[1.25,.38,.95],pillar:[.55,1.5,.6],wedge:[1.15,.7,.75]}[shape]||[1,.7,.8],ax=AX.map(a=>a*(.88+.24*R()));
// fracture planes: normals spread over the sphere, distances varied so faces differ in size
const np=shape==='slab'||shape==='block'?9+Math.floor(R()*4):11+Math.floor(R()*6),P=[];
for(let i=0;i<np;i++){const z=1-2*(i+.5)/np,a=i*2.39996+R()*.8,rr=Math.sqrt(1-z*z),n=new V(rr*Math.cos(a)+(R()-.5)*.35,z+(R()-.5)*.35,rr*Math.sin(a)+(R()-.5)*.35).normalize();P.push([n,.62+.32*R()])}
const BN=new V((R()-.5)*.5,1,(R()-.5)*.5).normalize();const CR=[];for(let i=0;i<2+Math.floor(R()*3);i++)CR.push([new V(R()-.5,(R()-.5)*1.6,R()-.5).normalize(),(R()-.5)*.6,.006+.008*R()]); // straight cracks
P.push([new V(0,-1,0),.5+.1*R()]); // flat-ish bed underneath
if(shape==='wedge')P.push([new V(.7,.7,0).normalize(),.45]);
const k=.035+.05*(1-r),soft=d=>{let s=0;for(const[n,dd]of P){const c=d.dot(n);if(c>1e-3)s+=Math.exp(-(dd/c)/k)}return s>0?-k*Math.log(s):1};
const mb=new MB(),pos=[],aux=[];
for(const p of v){const d=p.clone().normalize();let h=Math.min(1.4,soft(d));
 const n1=fbm(N,d.x*ty.f*2+5,d.y*ty.f*2,d.z*ty.f*2,5),n2=fbm(N,d.x*9+11,d.y*9,d.z*9,3);
 const tq=(d.dot(BN)*2.2+.35*fbm(N,d.x*2.5+2,d.y*2.5+8,d.z*2.5+4,3))*5,step=(Math.floor(tq)+Math.pow(tq-Math.floor(tq),6))/5,rid=Math.pow(1-Math.abs(N(d.x*7+4,d.y*7,d.z*7+2)),4);
 h*=1+r*(.05*n1+.03*n2+.045*step-.03*rid);
 // chipped edges: where several planes nearly tie (edges), bite a little in
 let near=0;for(const[n,dd]of P){const c=d.dot(n);if(c>1e-3&&Math.abs(dd/c-h)<.05)near++}if(near>=2)h-=.012*r*(1+N(d.x*20,d.y*20,d.z*20));
 // cracks: thin ridged noise lines
 let crack=0;for(const[m,c0,w]of CR){const q=Math.abs(d.dot(m)-c0+.02*N(d.x*6,d.y*6,d.z*6));if(q<w*(.5+r))crack=Math.max(crack,1-q/(w*(.5+r)))}h-=crack*.02;
 let dark=crack*.6;if(ty.layers)h+=.008*r*Math.sin(d.dot(BN)*h*ax[1]*40+n1*1.2);
 if(ty.pits){const q=N(d.x*15,d.y*15,d.z*15);if(q>.2){h-=.05*ty.pits*(q-.2)*(.4+r);dark+=.5}}
 const x=d.x*h*ax[0],y0=d.y*h*ax[1],z=d.z*h*ax[2];pos.push([x,y0,z]);aux.push([dark,n1,n2,near>=2?1:0])}
let ymin=Infinity;for(const p of pos)ymin=Math.min(ymin,p[1]);
// vertex normals for moss (up-facing)
const nrm=pos.map(()=>new V());for(const[a,b,c]of f){const A=new V(...pos[a]),B=new V(...pos[b]),C=new V(...pos[c]),n=new V().crossVectors(B.clone().sub(A),C.clone().sub(A));nrm[a].add(n);nrm[b].add(n);nrm[c].add(n)}
// crevices: vertex sunk below its neighbours' average (along the normal) gets darker
const sum=pos.map(()=>[0,0,0,0]);for(const[a,b,c]of f)for(const[x,y]of[[a,b],[b,c],[c,a],[b,a],[c,b],[a,c]]){const S=sum[x],q=pos[y];S[0]+=q[0];S[1]+=q[1];S[2]+=q[2];S[3]++}
const cav=pos.map((p,i)=>{const S=sum[i],nn=nrm[i].clone().normalize();return Math.max(-.004,Math.min(.03,(S[0]/S[3]-p[0])*nn.x+(S[1]/S[3]-p[1])*nn.y+(S[2]/S[3]-p[2])*nn.z))*(sub>4?4:1)});
const MOSS=[.33,.42,.16],MOSS2=[.48,.56,.2],LICH=[.72,.72,.6];
pos.forEach((p,i)=>{const[dark,n1,n2,edge]=aux[i],up=nrm[i].normalize().y,y=p[1]-ymin;
 let t=Math.min(1,Math.max(0,.55+n1*.7+n2*.35-dark-cav[i]*9));if(ty.spk&&N(p[0]*40,p[1]*40,p[2]*40)>.3)t=1.15;
 let c=ty.c2.map((a,j)=>Math.min(1,a+(ty.c[j]-a)*t));
 if(edge)c=c.map(q=>Math.min(1,q*1.12+.03)); // fresh pale edges
 c=c.map(q=>q*(.72+.28*Math.min(1,y/(.25*ax[1])))); // darker, damp near the ground
 const m=moss*1.6*(Math.max(0,up-.05)/.95)*(.5+1.1*Math.max(0,N(p[0]*3+9,p[1]*3,p[2]*3)+.3))+moss*cav[i]*25+moss*.35*Math.max(0,.2-y)/.2;
 if(m>.25){const mm=Math.min(1,(m-.25)*2.2),mc=n2>0?MOSS2:MOSS;c=c.map((q,j)=>q+(mc[j]*(.85+.3*n2)-q)*mm)}
 else if(moss>0&&N(p[0]*26+1,p[1]*26,p[2]*26)>.38)c=c.map((q,j)=>q+(LICH[j]-q)*.28);
 c=c.map(q=>q*(1-Math.min(.45,Math.max(0,cav[i])*16)));
 mb.v(p[0],p[1]-ymin,p[2],c)});
for(const[a,b,c]of f)mb.t(a,b,c);return mb.done()}
export function rockGeo(seed, stone = 'granite', shape = 'boulder', moss = 0.4, hd = false) {
  const m = genRock({ seed, hd, stone, rough: 0.6, shape, moss }), g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(m.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(m.c.map(c => Math.pow(c, 2.2)), 3)); /* Rupa colours are sRGB */ g.setIndex(m.I); g.computeVertexNormals(); return g;
}
