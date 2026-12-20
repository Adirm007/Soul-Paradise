import {Pen,PI,group,rootPart,port,place,bounds,sub,unit,offset,scale,both,U,X,Z,fade} from './brush.mjs';
import {profile,datum,step,opening} from './profile.mjs';
import {skeleton,surface} from './cover.mjs';
import {soffit,fascia,ridge,diagonal,stepJoint} from './trim.mjs';
import {throat,outlet,cutHole,cutWound,brokenRim,sink,patch} from './openings.mjs';
import {excise,hole} from './clip.mjs';

export function roof(id,family,k,opt={}){
 const name='ROF_'+id+family+'_'+k;
 const a=family==='A',b=family==='B',c=family==='C',d=family==='D',panel=a&&k<=2||c&&k<=2||d&&k<=3;
 const s=profile(id,{...opt,half:a&&k===2}),{P,H,cone,lip,normal,width,across}=s;
 const o=rootPart(name,opt,{kit:id,shape:s.shape,width,depth:s.dz,rise:s.rise,lap:s.lap,datum,lip,material:s.mat,
   support:'屋面支撑平面',front:[0,0,1],blocksWalk:true,step,sector:cone?45*width:null,cut:opt.cut||null});
 const layer=(tag,draw,mask=false)=>{
   const p=new Pen(opt);draw(p);
   if(opt.outlet&&a&&k!==2){
     const [x,,z]=P(.717,1);
     const n=['09','14','15'].includes(id)?4:12;
     const r=n===4?.137:.116;
     hole(p,Array.from({length:n},(_,j)=>[x+r*Math.cos((j+.5)*2*PI/n),z+r*Math.sin((j+.5)*2*PI/n)]));
   }
   if(mask&&c)cutHole(p,s,k);
   if(mask&&d&&k===2)sink(p,s);
   if(mask&&opt.cut){
     if(cone)throw Error('塔锥以扇段拼合');
     const sign=opt.cut==='hip'?1:-1,hand=opt.turn?-1:1;
     excise(p,[([x,,z])=>sign*(z-hand*x)]);
   }
   const layer=group(tag,o);
   p.attach(layer,name+'/'+tag);
   return layer;
 };
 port(o,'base',[0,0,0],[0,-1,0],'支撑面');
 if(panel){
   for(const sign of both)port(o,sign>0?'right':'left',P(sign*s.b,0),scale(across(sign*s.b,0),sign),'同坡接边');
   port(o,'head',P(0,-1),[0,0,-1],'上沿');
   port(o,'eave',P(0,1),Z,'檐沿');
   port(o,'face',P(0,0,lip),normal(0,0),'表层');
   if(id==='15')for(const i of both)port(o,'buttress'+i,[i*(s.b-.15),.315,1.073],Z,'飞扶壁榫');
   if(id==='11')port(o,'finial',[0,H(-1)+.346,0],U,'四扇合拢后由 B5 承接风向标');
   layer('frame',p=>skeleton(p,s),true);
   layer('skin',p=>{
     surface(p,s);
     if(d&&k!==2)cutWound(p,s);
   },true);
   if(c){
     const q=opening(s,k);
     o.userData.socket={sides:q.n,clear:q.a*2,top:q.y,lowerBound:q.low};
     port(o,'socket',[q.cx,q.y,q.cz],U,'上装接合面');
     layer('collar',p=>throat(p,s,k));
   }
   if(d&&k!==2){
     layer('fracture',p=>brokenRim(p,s));
     if(k===3){layer('repair',p=>patch(p,s));setRepair(o,opt.repair!==false)}
   }
 }else if(a||d){
   layer(k===3?'soffit':'fascia',p=>k===3?soffit(p,s):fascia(p,s,d));
   port(o,'install',P(0,1,k===3?-.226:0),k===3?U:[0,0,-1],k===3?'檐下':'外檐');
 }else if(b){
   if(k===1||k===5){
     layer(k===1?'ridge':'plug',p=>ridge(p,s,k===5));
     port(o,'join',cone?[0,H(-1),0]:P(k===1?0:1,-1,lip),k===1?U:cone?U:X,k===1?'脊中':'脊端');
     if(k===1)for(const sign of both)port(o,sign>0?'right':'left',P(sign,-1,lip),scale(across(sign,-1),sign),'接续');
     if(k===5&&cone)port(o,'finial',[0,H(-1)+.346,0],U,'风向标插口');
   }else if(k===4){
     layer('flashing',p=>stepJoint(p,s));
     for(const sign of both)port(o,sign>0?'higher':'lower',P(0,0,lip+(sign>0?step:0)),scale(X,sign),'高差接边');
   }else{
     layer(k===2?'hip':'valley',p=>diagonal(p,s,k===3));
     const u=P(cone?1:-1,-1,lip),v=P(1,1,lip);
     port(o,'start',u,unit(sub(u,v)),'上端');port(o,'end',v,unit(sub(v,u)),'下端');
   }
 }else if(c&&k===3){
   layer('apron',p=>stepJoint(p,s,true));
   port(o,'wall',P(1,0,lip),across(1,0),'贴墙边');
 }else if(c&&k===4){
   layer('outlet',p=>outlet(p,s));
   const [x,,z]=P(.717,1);
   port(o,'inlet',[x,datum+lip+.01,z],U,'檐角接水口');
   port(o,'drain',[x,.112,z],[0,-1,0],'下接落水管');
 }
 return o;
}
export function setRepair(o,on){
 const repair=o.getObjectByName('repair');if(!repair)throw Error('仅 D3 有补片');
 repair.visible=!!on;
 // 收起会顶穿补片的断头。卸下补片时恢复原来的断口。
 const ends=o.getObjectByName('fracture');if(ends)ends.visible=!on;
 o.userData.patched=!!on;return o;
}
export function setGlazing(o,on){
 o.traverse(k=>{if(k.isMesh&&k.userData.surface==='glass')k.visible=!!on});
 return o;
}
export function roofView(o,amount=1){return fade(o,amount)}
export function roofAssembly(id,kind='triple',opt={}){
 const g=group('ROF_'+id+'/'+kind);
 const put=(f,n,x=0,y=0,z=0,yaw=0,extra={})=>place(g,roof(id,f,n,{...opt,...extra}),x,y,z,yaw);
 if(kind==='triple'||kind==='course'){
   const count=kind==='course'?4:3;
   for(let i=0;i<count;i++){
     const x=id==='11'?0:2*(i-(count-1)/2),yaw=id==='11'?i*PI/2:0;
     put('A',1,x,0,0,yaw,{seed:(opt.seed??1785)+i});
     for(const k of [3,4])put('A',k,x,0,0,yaw);
     if(kind==='course')put('B',1,x,0,0,yaw);
   }
   if(kind==='course'&&id==='11')put('B',5);
 }else if(kind==='hip'||kind==='valley'){
   if(id==='11'){
     put('A',1);put('A',1,0,0,0,PI/2);
   }else{
     put('A',1,0,0,0,0,{cut:kind});
     put('A',1,0,0,0,PI/2,{cut:kind,turn:true});
     const q=kind==='hip'?1:-1;
     put('A',1,-q*2,0,0);put('A',1,0,0,-q*2,PI/2);
   }
   put('B',kind==='hip'?2:3);
 }else if(kind==='step'){
   if(id==='11'){
     put('A',1,0,0,0,-PI/4);put('A',1,0,step,0,PI/4);
   }else{
     put('A',1,-1);put('A',1,1,step);
   }
   put('B',4);
 }else if(kind==='drain'){
   for(const i of [1,3,4])put('A',i,0,0,0,0,{outlet:true});
   put('C',3);put('C',4);
 }else if(kind==='saddle'){
   if(id==='11')return roofAssembly(id,'course',opt);
   for(const k of [1,3,4]){
     put('A',k);
     if(id!=='13')put('A',k,0,0,-2,PI);
   }
   put('B',1);put('B',5);
 }else throw Error('无此试拼 '+kind);
 return g;
}
