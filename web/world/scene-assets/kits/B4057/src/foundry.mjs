import {both,PI,TAU,cos,sin,range,radial,plus,ironBath} from './shop.mjs';
import {rake} from './forest-trades.mjs';
const O=[0,0,0];
const plinth=.355+.125*cos(.142)+.915*sin(.142)-.4225;
function channel(b,L,wide,slope){
 const y=.355;
 for(const s of both){
   const h=y-s*L*.395*sin(slope);
   b.B('slab',L*s*.395,h*.5,0,.172,h,wide+.174,1.24,.024);
 }
 const pose=[0,y,0],rot=[0,0,-slope];
 b.frame(pose,rot,()=>{
   b.B('slab',0,.041,0,L,.083,wide+.143,1.07,.016);
   for(const s of both)b.B('flag',0,.109,s*(wide+.061)*.5,L,.217,.076,1.15,.016);
   for(const i of [-1,0,1])for(const s of both){
     b.B('iron',i*L*.398,.116,s*(wide*.5+.076),.076,.17,.029,1.44);
     b.stud([i*L*.398,.164,s*(wide*.5+.095)],.017,2,'bronze',1.21,s);
   }
 });
 ironBath(b,g=>g.frame(pose,rot,()=>g.B('lead',0,.104,0,L-.009,.042,wide-.022,1.32)));
 b.work(0,.491,0,'耐火衬槽，两侧铁夹固定，由高侧沿 +X 流出。');
 for(const s of both)b.S(s===1?'exit':'inlet',[s*L*.5*cos(slope)+.125*sin(slope),.355+.125*cos(slope)-s*L*.5*sin(slope),0],[s*cos(slope),-s*sin(slope),0]);
}
export const forge=[
 b=>{
   // 以沟口上表面定耐火石基座。风囊架同样从轴高向下反求。
   b.C('flag',0,(.026-plinth)/2,0,1.076,.026+plinth,1,1.13,16,.027);
   b.C('iron',0,-.06,0,1.078,.039,1,1.37,16);
   for(let row=0;row<10;row++){
     const y=.141+.247*row,r=.817-.032*row+.083*sin(row*.54);
     const count=14;
     for(let j=0;j<count;j++){
       const a=(j+.5*(row%2))*TAU/count;
       if((row===1||row===2)&&cos(a)>.877||row===3&&cos(a)>.97)continue;
       const x=r*sin(a),z=r*cos(a);
       b.frame([x,y,z],[0,a,0],()=>b.B(row%3?'slab':'flag',0,0,0,r*.437,.247,.259,.884+b.r(0,.31),.024));
     }
     if(row===0||row===5||row===8){
       b.R('iron',[0,y,0],r+.161,r+.161,.046,1,1.49,28);
       for(let i=0;i<8;i++)b.frame(O,[0,i*PI/4,0],()=>{
         b.B('iron',0,y,r+.197,.126,.156,.043,1.48);b.stud([0,y,r+.221],.023);
       });
     }
   }
   for(const s of both){
     b.B('flag',s*.412,.522,.791,.163,.6,.527,.84,.031);
     b.D('iron',[s*.47,.273,1.062],[s*.436,.77,1.059],.051,.048,1.56);
   }
   for(let j=-3;j<=3;j++)b.frame([0,.634,1.036],[0,0,j*.411],()=>b.B('flag',0,.373,0,.167,.221,.24,1.33,.018));
   b.C('slab',0,.157,0,.792,.31,1,.69,18);
   b.C('iron',0,.311,0,.669,.037);
   b.C('lead',-.906,.718,0,.149,.434,0,1.45);
   b.R('bronze',[-1.116,.718,0],.133,.133,.034,0);
   for(let j=0;j<17;j++)b.stone(radial(j*2.4,.134*Math.sqrt(j),.397),[.134,.126,.135],j%3?0x564653:0x95705b,'char',6);
   ironBath(b,g=>{
     g.C('lead',0,.351,0,.618,.042,1,1.6);
     g.B('lead',0,.374,.762,.387,.097,.642,1.52);
   });
   b.S('air',[-1.116,.718,0],[-1,0,0]);b.S('spout',[0,.4225,1.083],[0,0,1]);b.work(0,.4225,1.078,'南口拨渣，西侧接风，炉口上方禁堆放。');
 },
 b=>{
   const support=.718+plinth-.209;
   b.frame([.065,-support,0],O,()=>b.stand(1.234,.799,support));
   const contour=[[-.718,-.116],[-.046,-.386],[.326,-.338],[.564,-.155],[.579,.162],[.347,.353],[-.032,.374],[-.718,.122]];
   b.shape('nut',contour,1,.045,.116,.019,1.3);
   for(let i=0;i<3;i++)b.B('strap',-.381+i*.34,.05,0,.111,.1,.511,1.47);
   b.move('board',[-.708,.362,0],{rz:-.146},g=>{
     g.shape('grain',contour.map(([x,z])=>[x+.708,z]),1,-.051,.038,.014,1.11);
     g.axle(1.426,0,0,.039,.589);
     g.R('bronze',[1.015,.053,0],.093,.093,.021);
     for(const [x,z] of contour)g.stud([x*.89+.708,.041,z*.79],.017,1);
   });
   // 铰端不动，折褶顶边与顶板绕同一轴压缩。
   b.channel('folds',O,g=>{for(let i=0;i<contour.length;i++){
     const a=contour[i],d=contour[(i+1)%contour.length];
     const p=([x,z],t)=>[x*(1+.072*sin(t*PI*3)),.096+t*.229,z*(1+.117*sin(t*PI*3))];
     for(let j=0;j<6;j++)g.face('hide',[p(a,j/6),p(d,j/6),p(d,(j+1)/6),p(a,(j+1)/6)],[a[0],0,a[1]],j%2?1.48:.88);
   }}).traverse(m=>{
     if(!m.isMesh)return;
     const geo=m.geometry,src=geo.attributes.position,dst=src.clone();
     for(let i=0;i<dst.count;i++){
       const x=src.getX(i)+.708,y=src.getY(i),u=(y-.096)/.229;
       dst.setX(i,x*(1-u*(1-cos(.146)))-.708);
       dst.setY(i,y-u*x*sin(.146));
     }
     geo.morphAttributes.position=[dst];m.updateMorphTargets();m.userData.pleats=true;
   });
   b.C('bronze',-.892,.209,0,.077,.43,0,1.3,14,.005,.12);
   b.S('nozzle',[-1.107,.209,0],[-1,0,0]);b.work(.717,.397,0,'风嘴朝 −X，绕前铰下压手柄。');
 },
 b=>channel(b,1.83,.352,.142),
 b=>channel(b,1.29,.212,.073),
 b=>{
   b.handle([-.161,.073,0],1.351,.043);
   b.C('iron',.57,.073,0,.044,.387,0,1.55);
   b.C('slab',.817,.073,0,.104,.19,0,1.38,10,.009,.071);
   b.grip(-.61,.075,0,'塞头沿 +X，长柄隔热。');
 },
 b=>{
   b.handle([-.106,.137,0],1.17,.031);
   b.C('iron',.519,.137,0,.042,.324,0,1.6);
   b.vessel([.742,0,0],.153,.153,'lead',.022,1.37,.447);
   ironBath(b,g=>g.C('lead',.742,.097,0,.102,.016,1,1.4));
   b.grip(-.472,.137,0,'持皮缠端，瓢内样面独立明灭。');
 },
 b=>rake(b,1.483,5,.392),
 b=>{
   for(const s of both){
     b.B('nut',0,.086,.153*s,.696,.172,.048,1.37);
     b.B('grain',.317*s,.086,0,.041,.172,.289);
     b.B('iron',.211*s,.071,0,.038,.147,.373,1.25);
     b.R('iron',[.349*s,.097,0],.082,.114,.016);
   }
   b.B('grain',0,.091,0,.042,.172,.276);
   b.grip(.423,.086,0,'双耳提模，中肋分两腔。');
 }
];
