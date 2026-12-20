import assert from 'node:assert/strict';
import type { TestContext } from 'node:test';
import { Game } from '../../src/game.ts';
import type { Action } from '../../src/rules.ts';
import { read, solo } from './first-light.ts';

export const letter='等雪停了，来营火边喝汤吧。';
export const start={type:'shade',move:'start'} as const;
export const deliver={type:'shade',move:'deliver'} as const;
export const sign={type:'shade',move:'sign'} as const;

export function controls(game:Game,ref=solo) {
  const open=()=>read(game,ref);
  const act=async (action:Action)=>{
    const {state}=await open();
    const value=await game.handle({...ref,op:'act',expectedVersion:state.version,
      actionId:'shade-'+state.version,action});
    assert.ok('result' in value && value.result.ok,JSON.stringify([action,'result' in value && value.result]));
    return value;
  };
  const go=(to:string)=>act({type:'travel',to});
  const rest=()=>act({type:'segment',activity:'rest'});
  return {open,act,go,rest};
}

export async function installed(t:TestContext) {
  const game=new Game(':memory:',undefined,'second-trip');
  t.after(()=>game.close());
  const run=controls(game);
  const {act,go,rest}=run;
  await go('bridge'); await go('street'); await go('camp');
  await act({type:'mail',move:'send',words:letter});
  for(let i=0;i<7;i++) await rest();
  await act({type:'mail',move:'take'});
  await act({type:'power',deviceId:'lamp',from:'jug',amount:1});
  await go('ridge');
  await act({type:'mail',move:'install'});
  await act({type:'lamp',on:false});
  await go('camp');
  return {game,...run};
}
