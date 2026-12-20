import assert from 'node:assert/strict';
import type {WorldGame} from '../../src/world/game.ts';
import type {Action} from '../../src/world/simulation.ts';

export const solo={saveId:'solo',branchId:'main'};
export function journey(game:WorldGame,branchId='main') {
  const ref={...solo,branchId},read=()=>game.open(ref);
  let n=0;
  const send=(action:Action,ok=true)=>{
    const before=read(),request={...ref,action,actionId:'action-'+n++,expectedVersion:before.state.version};
    const preview=game.preview(request);
    assert.deepEqual(read(),before,'试算不能写入');
    const after=game.act(request);
    assert.equal(after.result.ok,ok,JSON.stringify([action,after.result]));
    assert.deepEqual(game.act(request),after,'同一编号只结算一次');
    if (after.result.ok) {
      const {version,...state}=after.state;
      assert.ok('after' in preview);
      assert.deepEqual(state,preview.after);
      assert.deepEqual(after.scene.calendar,preview.calendar);
      assert.equal(version,before.state.version+1);
    } else {
      assert.equal(after.result.reason,preview.reason);
      assert.deepEqual(read(),before);
    }
    return after;
  };
  const visit=(name:string)=>send(read().scene.exits.find(e=>e.name===name)!.action);
  const walk=(name:string)=>send({type:'walk',to:read().scene.space.connections.find(c=>c.name===name)!.to});
  return {read,send,visit,walk};
}

export function conversation(game:WorldGame,ref=solo) {
  let serial=0;
  const prepare=async(words:string,replyTo?:string)=>{
    const request={...ref,mode:'tavern',requestId:'line-'+ref.branchId+'-'+serial++,prompt:words,replyTo,expectedVersion:game.open(ref).state.version};
    const start=await game.handle({...request,op:'tell'});
    assert.ok('prompt' in start);
    return {request,prompt:start.prompt};
  };
  // 单查提示时撤销请求。实际发出正文即产生一条可重放的修订，不能当作只读检查。
  const inspect=async(words='看看这里',replyTo?:string)=>{
    const {request,prompt}=await prepare(words,replyTo);
    assert.deepEqual(await game.handle({...ref,op:'stop',requestId:request.requestId}),{stopped:true});
    return {prompt};
  };
  const speak=async (reply:unknown,words='看看这里',replyTo?:string)=>{
    const {request,prompt}=await prepare(words,replyTo);
    const end=await game.handle({...request,op:'finish',text:typeof reply==='string'?reply:JSON.stringify(reply)});
    assert.ok('page' in end);
    return {prompt,page:end.page};
  };
  return Object.assign(speak,{inspect});
}

export function prose(text:string,...ops:object[]) {
  return text+'\n<world_ops>'+JSON.stringify(ops)+'</world_ops>';
}
