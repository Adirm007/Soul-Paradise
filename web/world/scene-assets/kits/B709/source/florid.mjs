// WIN-03 · 植物花窗，拱脚立柱和向下生长的铜叶。
import {curve,signs} from './carve.mjs';
import {head,band,liner,rosette,moulding} from './socket.mjs';
import {cap,springKeys,pier,voussoirs} from './lancet.mjs';
import {leaves,hingeFeet,corbel} from './hardware.mjs';
import {stainedLight} from './fern.mjs';

function capital(b,x,y,z,k){
  for(const side of signs){
    const p=curve([x,y-.096],[x+k*side*.018,y-.04],[x+k*side*.064,y+.007],5);
    const q=curve(p.at(-1),[x+k*side*.066,y-.067],[x,y-.096],5);
    b.poly('copper',[...p,...q.slice(1,-1)],z-.008,z+.008,.001);
  }
  b.poly('brass',[[x,y-.083],[x-.016,y-.009],[x,y+.021],[x+.016,y-.009]],z+.005,z+.017,.002);
}
function frame(b,s){
  band(b,s,'mortar',-.004,.137,.159,.218);
  band(b,s,'ivory',.026,.064,.202,.269);
  band(b,s,'shale',-.009,.029,.192,.24);
  band(b,s,'brass',.004,.017,.23,.254);
  band(b,s,'copper',.052,.068,.26,.278);
  pier(b,s,.061,.184,.159,.245,4,'limestone');
  voussoirs(b,s,.066,.17,.16,.262,6,'ivory');
  springKeys(b,s,.029,.174,.287,'limestone');
  for(const k of signs){
    const x=k*(s.r+.107);
    b.rod('ivory',[x,.247,.25],[x,1.107,.25],.057,10);
    b.rod('shale',[x+k*.063,.192,.237],[x+k*.063,1.113,.237],.028,8);
    b.block('limestone',x,.218,.231,.167,.179,.139,.009);
    b.block('ivory',x,.303,.239,.142,.053,.135,.008);
    for(const y of [.345,.536,.997,1.042])b.rod(y===.536?'shale':'copper',[x,y-.01,.249],[x,y+.01,.249],.063,10);
    if(!b.far)capital(b,x,1.1,.302,.88);
  }
  const y=head(s);
  b.poly('limestone',[[-.074,y+.075],[0,y-.022],[.074,y+.075],[0,y+.161]],.179,.285,.007);
  rosette(b,0,y+.076,.288,.047);
}
function sill(b,s){
  b.block('shale',0,.032,.045,1.413,.064,.55,.008);
  b.block('limestone',0,.078,.076,1.528,.067,.633,.012);
  b.block('ivory',0,.123,.067,1.565,.047,.679,.009);
  b.block('rust',0,.104,.396,1.54,.021,.028,.003);
  if(!b.far)for(let j=-3;j<4;j++){
    const x=.185*j;
    b.poly('shale',[[x-.073,.061],[x,.086],[x+.073,.061],[x,.049]],.391,.397);
    b.pin('copper',x,.066,.402,.009,.013,6);
  }
}
function feet(b,s){
  hingeFeet(b,s);
  for(const k of signs){
    const x=k*(s.r+.19);
    corbel(b,k*.551,0,.16,.206,.273,.139,'limestone');
    b.block('shale',x,.711,.195,.069,.882,.102,.007);
    b.block('ivory',x,.69,.252,.045,.942,.041,.007);
    corbel(b,x,s.t-.009,.16,.163,.213,.092,'ivory');
    b.block('ivory',x,.231,.22,.131,.224,.151,.011);
    b.block('copper',x,.293,.231,.149,.026,.176,.003);
    if(!b.far)capital(b,x,.268,.301,.86);
  }
}
function inside(b,s){
  moulding(b,s,'limestone','shale','brass');
  for(const side of signs){
    const x=side*(s.r+.091);
    b.rod('ivory',[x,.198,-.236],[x,1.126,-.236],.036,9);
    for(const y of [.237,1.089])b.rod('copper',[x,y-.023,-.237],[x,y+.023,-.237],.047,10);
    rosette(b,x,1.125,-.291,.041,-1);
  }
  b.block('ashlar',0,.089,-.237,1.422,.092,.158,.012);
  b.block('ivory',0,.125,-.265,1.489,.045,.167,.009);
  if(!b.far) {
    const y=head(s,.09);
    b.pin('copper',0,y,-.251,.069,.036,9);
    rosette(b,0,y,-.276,.059,-1);
  }
}
export default [frame,stainedLight,(b,s)=>liner(b,s,'ashlar','ivory'),sill,
  (b,s)=>cap(b,s,true),(b,s)=>leaves(b,s,'wine'),feet,inside];
