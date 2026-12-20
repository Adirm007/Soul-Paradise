import {Cut,O,portMap,degrees,bindControl,setState} from './cut.mjs'
import {finishes,disposeFinishes} from './palette.mjs'
export const book=new Map()
export const part=(note,mounts,draw)=>({note,ports:portMap(mounts),draw})
export const keyOf=(id,index)=>id.replace('-','_')+'_'+index
export function set(id,fit,anchors,parts,arrange){
  if(book.has(id))throw Error('重复委托 '+id)
  const row={id,fit,anchors,parts,arrange}
  book.set(id,row)
  parts.forEach((part,i)=>{part.node=keyOf(id,i+1)})
}
export function recipe(key){
  const id=key.slice(0,6).replace('_','-')
  const p=book.get(id)?.parts[Number(key.slice(7))-1]
  if(!p||p.node!==key)throw Error('没有导出 '+key)
  return p
}
export function place(T,root,key,p,rot=0,scale){
  key.position.fromArray(p)
  key.rotation.set(...degrees(rot))
  if(scale)key.scale.fromArray(scale)
  root.add(key);return key
}
// 插座默认固定在支承物上。以下抓点、物位、孔心实际跟随活动层；表内 p 为机械零位。
const followers={
  ABB_13_2:{grip:'lift'},ABB_07_2:{seat:'fold'},ABB_09_3:{grip:'valve'},
  ABB_16_3:{weight:'clapper'},ABB_17_2:{point:'hour'},ABB_17_3:{point:'minute'},
  ABB_18_2:{lens:'lens'},ABB_19_3:{pin:'books',book:'books'},
  ABY_07_2:{target:'orbit'},ABY_01_4:{top:'float'},
  VOW_02_3:{tip:'needle'},VOW_02_4:{lock:'lid'},VOW_11_1:{crown:'lift'},
  VOW_13_4:{pull:'pull'},VOW_04_3:{grip:'gate'},VOW_14_2:{foot:'pump'},
  VOW_05_4:{plug:'connect'},VOW_07_4:{grip:'open'},VOW_08_1:{index:'outer'},
  VOW_09_1:{aperture:'azimuth'},VOW_09_2:{lens:'extend'},VOW_09_4:{knob:'crank'},
  VOW_18_3:{line:'tide'},HME_06_2:{handle:'drawer',rail:'drawer'},HME_06_3:{step:'lid'}
}
export const layouts=[1665,2460]
export function batch(T,mats){
  const masters=new Map()
  function take(key,state={}){
    if(!masters.has(key)){
      const entry=recipe(key),g=new Cut(T,mats)
      try{entry.draw(g)}catch(error){throw Error(key+' '+error.stack)}
      const root=g.finish(key)
      root.userData={part:key,ports:entry.ports}
      for(const [name,{p,n}] of Object.entries(entry.ports)){
        const mount=new T.Object3D()
        mount.name=name
        mount.position.fromArray(p)
        mount.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),new T.Vector3(...n).normalize())
        const follow=followers[key]?.[name]
        mount.userData.socket={p,n,follow}
        let parent=root
        if(follow){
          root.traverse(node=>{if(node.userData.channel?.key===follow)parent=node.children[0]})
          if(parent===root)throw Error('缺活动层 '+key+'/'+follow)
        }
        parent.add(mount)
      }
      masters.set(key,root)
    }
    return setState(masters.get(key).clone(true),state)
  }
  function arrange(id,seed=layouts[0],state={}){
    const ticket=book.get(id)
    if(!ticket)throw Error(id)
    const root=new T.Group()
    root.name=id;root.userData={ticket:id,seed}
    const add=(number,pos=O,r=0,opts={})=>{
      const key=typeof number==='string'?number:keyOf(id,number)
      const model=take(key)
      if(opts.name)model.name=opts.name
      if(opts.initial)model.traverse(n=>{
        const c=n.userData.channel
        if(c&&Object.hasOwn(opts.initial,c.key))c.initial=opts.initial[c.key]
      })
      if(opts.control){
        const holder=new T.Group()
        place(T,holder,model,pos,r,opts.scale)
        holder.name=key
        bindControl(T,root,holder,opts.control)
      }else place(T,root,model,pos,r,opts.scale)
      return model
    }
    ticket.arrange(add,!(seed&1),root)
    return setState(root,state)
  }
  function dispose(){
    for(const obj of masters.values())obj.traverse(m=>m.geometry?.dispose())
    masters.clear();disposeFinishes(mats)
  }
  return {T,mats,take,arrange,dispose}
}
export async function prepare(T,loader){return batch(T,await finishes(T,loader))}
// 不改共用材质；复原时只销毁本次淡出创建的副本。
const faded=new WeakMap()
export function fade(root,opacity=1){
  opacity=Math.max(0,Math.min(1,opacity))
  root.traverse(node=>{
    if(!node.isMesh)return
    if(!faded.has(node)&&opacity<1){
      faded.set(node,{old:node.material,shadow:node.castShadow,visible:node.visible})
      node.material=node.material.clone()
      node.material.transparent=true;node.material.depthWrite=false
      node.castShadow=false
    }
    if(!faded.has(node))return
    const {old,shadow,visible}=faded.get(node)
    node.visible=visible&&opacity>0
    if(opacity===1){node.material.dispose();node.material=old;node.castShadow=shadow;faded.delete(node)}
    else node.material.opacity=opacity*old.opacity
  })
  return root
}
