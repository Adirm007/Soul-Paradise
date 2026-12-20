import { createAtlas, pace } from './sprites.js';
export { pace, facing, arrival, inkBounds, tokenFrame, readArt, drawing, inkAt } from './sprites.js';

export const {atlas,equipped,prepareArt}=createAtlas({
  noel:[
    [96,0,330,437,195,431,1.64], [537,0,780,437,638,431,1.64],
    [980,0,1219,437,1082,431,1.64], [1384,54,1707,433,1525,425,1.26],
    [90,440,317,887,203,881,1.68], [534,438,759,887,648,881,1.68],
    [973,440,1221,887,1091,881,1.68], [1416,445,1670,887,1532,881,1.68],
  ],
  'noel-back':[
    [121,3,312,437,211,429,1.64], [529,3,762,437,618,429,1.64],
    [972,3,1196,437,1061,429,1.64], [1384,59,1687,427,1511,418,1.26],
    [101,444,327,886,211,877,1.68], [524,443,740,885,630,876,1.68],
    [947,443,1189,887,1072,878,1.68], [1394,444,1636,887,1518,878,1.68],
  ],
  'noel-road':[
    [95,0,313,440,198,435,1.64], [541,3,762,446,653,441,1.68],
    [990,1,1207,440,1091,435,1.64], [1406,8,1682,446,1543,441,1.68],
    [114,441,318,886,208,877,1.64], [547,446,765,885,654,876,1.68],
    [990,441,1208,886,1093,877,1.64], [1412,446,1669,887,1542,880,1.68],
  ],
  finn:[
    [140,0,498,630,290,622,1.79], [763,1,1125,629,900,620,1.79],
    [83,630,547,1253,306,1241,1.33], [725,631,1174,1243,934,1233,1.33],
  ],
  underpass:[
    [71,5,510,595,309,585,-1.99], [622,105,1213,596,966,586,-1.66],
    [47,619,568,1244,305,1234,1.93], [627,619,1210,1242,928,1232,1.93],
  ],
});

const marks=['缺角','白蹄','灰额','斑背','银耳','褐尾'];
export function deerAction(fight) {
  const n=marks.indexOf(fight.mark?.split('·')[0]);
  return n<0 ? 'deer' : marks[n];
}

export function sceneSheets(scene) {
  const names=['pilgrims'];
  const f=scene.encounter;
  if (f?.phase!=='active') {
    if (scene.sentry || scene.crew?.working || scene.dispatch) names.push('crew');
    if (scene.operator) names.push('finn');
    if (scene.keeper) {
      names.push('noel','noel-back');
      if (['up','down'].includes(scene.keeper.leg)) names.push('noel-road');
    }
  }
  if (f && !['won','passed'].includes(f.phase)) {
    if (f.form==='ray') names.push('ray');
    else if (f.phase!=='peace') names.push(f.form==='deer' && deerAction(f)!=='deer'?'herd':'underpass');
  }
  return names;
}

export function frameAt(action,step,back=false) {
  const n=Math.max(0,Math.floor(step));
  const post=back?atlas['noel-back']:atlas.noel;
  switch(action) {
    case 'player': return atlas.pilgrims[back?0:1];
    case 'player-lit': return equipped[back?0:1];
    case 'friend': return atlas.pilgrims[back?2:3];
    case 'wait': return post[0];
    case 'wash': return post[n%16<8?1:2];
    case 'stop': return post[3];
    case 'down':
    case 'up': {
      const j=action==='up'?2:0;
      const road=atlas['noel-road'];
      const idle=j+(back?4:0);
      if (n>=pace.steps) return road[idle];
      return [road[idle],post[4+j],post[5+j],road[idle+1],road[idle]][Math.floor(n/3.2)];
    }
    case 'winch': return atlas.finn[back?1:0];
    case 'break': return atlas.finn[back?3:2];
    case 'flax-rope': return atlas.crew[0];
    case 'flax-pack': return atlas.crew[1];
    case 'cart': return atlas.crew[2];
    case 'pine-rope': return atlas.crew[3];
    case 'pine-pack': return atlas.crew[4];
    case 'sentry': return atlas.crew[5];
    case 'ray': return atlas.ray[(back?3:0)+[1,0,1,2][Math.floor(n/5)%4]];
    case 'arch': return atlas.underpass[n%48<43?2:3];
    case 'deer': return atlas.underpass[n?1:0];
    default: return atlas.herd[marks.indexOf(action)];
  }
}
