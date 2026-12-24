import assert from 'node:assert/strict';
import {atlas,journal,landing} from '../../src/world/cities/index.ts';
import {library} from '../../src/world/library.ts';
import {citySpace} from '../../src/world/scene-space.ts';
import {observe,status,type State} from '../../src/world/simulation.ts';
import {reg,run,start,view} from './v2-world.ts';

// 和画廊一样只把公开现场交给舞台，不依赖被忽略的 docs 或往期截图。
function capture(s:State) {
  return structuredClone({scene:observe(s,library),state:status(s),statData:view(s),cityScene:citySpace(s,reg)});
}
export type SwitchSnapshot=ReturnType<typeof capture>;
const begin=(city:string)=>start(city,{name:'桑蒲'},'远城/'+city);

// #514 原片的当地正午、踏面和脚点。朝向由切城用例在同一舞台上切换。
export function reproduction() {
  function stand(id:string,district:string,at:{x:number;y:number;z:number},surface:string) {
    const s=begin(id),city=atlas(reg,id),book=journal(s.v2,0);
    assert.equal(city.compiledV4?.districts[district]?.walk(at)?.surface,district+'.s.'+surface);
    book.tick=(1440+12*60-city.clockOffsetMin)/30;
    book.visit=landing(city,district);
    book.visit.at=at;
    s.v2.where.district=district;
    const snap=capture(s);
    assert.equal(snap.cityScene?.district,district);
    assert.equal(snap.cityScene.localHour,12);
    assert.deepEqual(snap.cityScene.at,at);
    return snap;
  }
  return {
    crown:stand('sylvane','sylvane.d.greenhouse_crown',{x:3,y:3,z:14},'parterre'),
    clock:stand('blackwell','blackwell.d.clock_spire',{x:-10,y:0,z:6},'pendulum')
  };
}

export const cities=['alden','ashport','velk','kalmor','sylvane','blackwell','mornhall','yoimi'] as const;

// 每圈在不同城市插入一段真实的进出门、过城门和回城回执。圈末始终回到同一个宵见港町镜头。
export function circuit() {
  return cities.map((id,index)=>{
    const s=begin(id),street=capture(s),detour:SwitchSnapshot[]=[];
    assert.equal(street.cityScene?.cityId,id);
    if(index<5) {
      const city=atlas(reg,id),doors=city.buildings.filter(b=>b.interior==='full');
      const door=doors.find(b=>b.district===street.cityScene!.district)??doors[0];
      const gate=city.gates.find(g=>g.to==='wild');
      assert.ok(door&&gate?.district,id);
      function visit(district:string) {
        if(s.v2.where.district===district) return;
        run(s,{op:'move',to:district});
        assert.equal(s.v2.where.district,district);
        detour.push(capture(s));
      }
      visit(door.district);
      run(s,{op:'city',action:'enter',building:door.id});
      const room=capture(s);
      assert.ok(room.cityScene?.room&&room.cityScene.building===door.id);
      run(s,{op:'city',action:'exit'});
      assert.equal(s.v2.where.zone,'city');
      detour.push(room,capture(s));
      visit(gate.district);
      run(s,{op:'city',action:'cross',gate:gate.id});
      const wild=capture(s);
      assert.equal(s.v2.where.zone,'wild');
      assert.equal(wild.cityScene,null);
      assert.equal(wild.scene.frame?.kind,'wild');
      run(s,{op:'city',action:'return'});
      const back=capture(s);
      assert.equal(back.cityScene?.cityId,id);
      assert.equal(s.v2.where.zone,'city');
      detour.push(wild,back);
    }
    return {id,street,detour};
  });
}
