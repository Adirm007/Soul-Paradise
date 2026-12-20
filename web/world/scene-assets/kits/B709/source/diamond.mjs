// WIN-01A/B · 菱玻与外开护板。窗台前部两道排水口都通向横槽。
import {signs,noise} from './carve.mjs';
import {casing,liner,moulding,rivet,rosette,studStrip} from './socket.mjs';
import {lozenges,mosaic} from './glazier.mjs';
import {leaves,flashing,hingeFeet,corbel} from './hardware.mjs';

function timber(b,s){
  casing(b,s,'oak','ash',.111,.192);
  b.block('dark',0,.74,.092,.068,1.205,.141,.008);
  b.block('ash',0,.74,.165,.043,1.205,.025,.006);
  b.block('rust',0,.74,.18,.015,1.18,.009,.002);
  for(const y of [.194,.74,1.285])rosette(b,0,y,.189,.039,1);
  for(const k of signs){
    const x=.61*k;
    b.block('dark',x,1.392,.192,.123,.113,.041,.006);
    b.poly('ash',[[x-.041,1.383],[x,1.314],[x+.041,1.383],[x+.041,1.427],[x-.041,1.427]],.21,.224,.004,{grain:1});
    rivet(b,x,1.393,.229);
  }
  b.block('dark',0,1.457,.133,1.46,.056,.18,.009);
  b.block('oak',0,1.48,.152,1.494,.037,.217,.006);
  if(!b.far)studStrip(b,0,1.439,.231,.36,.031,4,'rust');
}
function glass(b,s){
  mosaic(b,lozenges(s),.078,{depth:.032,gauge:.016,boss:true});
}
function rainSill(b,s){
  b.block('shale',0,.02,.072,1.424,.04,.502,.008);
  b.block('ashlar',0,.043,.09,1.49,.048,.531,.009);
  b.block('limestone',0,.078,-.002,1.522,.056,.405,.007);
  // 槽底比两侧低 .027。槽沿两段缺口与朝外下坡共面。
  b.block('shale',0,.062,.27,1.496,.032,.15,.004);
  b.block('mortar',0,.077,.234,1.419,.004,.067);
  b.block('ivory',0,.088,.312,.941,.033,.088,.005);
  for(const k of signs){
    b.block('limestone',.661*k,.089,.311,.199,.034,.09,.005);
    b.block('ashlar',.735*k,.087,.238,.052,.037,.117,.005);
    b.at([.516*k,.074,.313],[.098,0,0],v=>v.block('shale',0,0,0,.09,.009,.103,.001));
    if(!b.far){
      const x=k*.4;
      b.poly('shale',[[x-.02,.104],[x+.006,.084],[x+.042,.099],[x+.057,.104]],.355,.357);
      for(let i=0;i<6;i++){
        const z=.355,xx=.514*k+.031*(noise(i+6,1)-.5);
        b.block('salt',xx,.061+noise(i,31)*.013,z,.006,.012*noise(i,10)+.003,.005);
      }
    }
  }
}
function hood(b,s){
  flashing(b,0,1.591,.101,1.555,.324,'verdigris',.215);
  b.block('dark',0,1.511,.168,1.501,.056,.18,.007);
  for(const k of signs){
    b.beam('oak',[k*.71,1.396,.117],[k*.71,1.509,.267],.051,.049,.005);
    b.block('rust',k*.71,1.44,.143,.058,.098,.059,.004);
  }
}
function fixed(b,s){
  hingeFeet(b,s);
  for(const k of signs){
    corbel(b,k*.546,0,.1,.219,.239,.107,'ashlar');
    b.block('iron',k*.681,1.428,.148,.059,.123,.081,.005);
  }
}
function room(b,s){
  moulding(b,s);
  b.block('oak',0,.092,-.174,1.439,.06,.162,.009);
  for(const k of signs){
    const x=k*.617;
    b.poly('dark',[[x-.073,1.37],[x+.073,1.37],[x,1.227]],-.206,-.166,.007);
    rosette(b,x,1.324,-.212,.044,-1);
  }
  b.block('iron',0,.175,-.171,.041,.086,.057,.006);
  b.block('brass',.034,.182,-.204,.106,.026,.026,.004);
}
export default [timber,glass,(b,s)=>liner(b,s),rainSill,hood,(b,s)=>leaves(b,s),fixed,room];
