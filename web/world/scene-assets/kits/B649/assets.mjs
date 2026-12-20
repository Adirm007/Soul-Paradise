import { build,group } from './source/joinery.mjs'
import { instance,apply } from './source/pose.mjs'
import { inn } from './source/01-inn.mjs'
import { freight } from './source/02-freight.mjs'
import { pocket } from './source/04-pocket.mjs'
import { shop } from './source/08-glazier.mjs'
import { sluice } from './source/03-sluice.mjs'
import { curtain } from './source/05-curtain.mjs'

export { setPose,setOpen,setBolt,setTravel,setOpacity,setLayer,layers,anchors,grips,free,freeze,disposeLibrary } from './source/pose.mjs'
export { atlas,uvOf,solid,clear,palette } from './source/surfaces.mjs'

const definitions={
  '01':[inn,'内开木门',1.34,2.322],
  '02':[freight,'双扇仓门',2.44,2.5025],
  '04':[pocket,'移轨板门',1.34,2.301],
  '08':[shop,'玻璃店门',1.34,2.355],
  '03':[sluice,'铁栅闸',1.73,2.423],
  '05':[curtain,'软帘门',1.34,2.275]
}
export const catalog=Object.entries(definitions).map(([id,[,name,width,height]])=>({id,name,width,height}))
const parts=['A1','A2','A3','A4','B1','B2','B3','B4']
function get(id) {
  if(!Object.hasOwn(definitions,id))throw RangeError('无此门型 '+id)
  return definitions[id]
}
function piece(id,key,options={}){
  const [make]=get(id), map=options.detail==='map'
  const name='DRS_'+id+key[0]+'_'+key[1]
  return apply(instance(name,map,part=>{
    const b=build(part,map)
    make(b,key)
    b.finish()
  }),options)
}
export function door(id,options={}){
  const [,label,width,height]=get(id)
  const g=group(null,'DRS-'+id)
  g.userData={id,label,width,height,detail:options.detail==='map'?'map':'near',pose:{open:0,bolt:0}}
  for(const key of parts){
    if(options.structureOnly&&key[0]==='B')continue
    g.add(piece(id,key,{detail:options.detail}))
  }
  return apply(g,options)
}
export const DRS_01A_1=o=>piece('01','A1',o)
export const DRS_01A_2=o=>piece('01','A2',o)
export const DRS_01A_3=o=>piece('01','A3',o)
export const DRS_01A_4=o=>piece('01','A4',o)
export const DRS_01B_1=o=>piece('01','B1',o)
export const DRS_01B_2=o=>piece('01','B2',o)
export const DRS_01B_3=o=>piece('01','B3',o)
export const DRS_01B_4=o=>piece('01','B4',o)
export const DRS_02A_1=o=>piece('02','A1',o)
export const DRS_02A_2=o=>piece('02','A2',o)
export const DRS_02A_3=o=>piece('02','A3',o)
export const DRS_02A_4=o=>piece('02','A4',o)
export const DRS_02B_1=o=>piece('02','B1',o)
export const DRS_02B_2=o=>piece('02','B2',o)
export const DRS_02B_3=o=>piece('02','B3',o)
export const DRS_02B_4=o=>piece('02','B4',o)
export const DRS_04A_1=o=>piece('04','A1',o)
export const DRS_04A_2=o=>piece('04','A2',o)
export const DRS_04A_3=o=>piece('04','A3',o)
export const DRS_04A_4=o=>piece('04','A4',o)
export const DRS_04B_1=o=>piece('04','B1',o)
export const DRS_04B_2=o=>piece('04','B2',o)
export const DRS_04B_3=o=>piece('04','B3',o)
export const DRS_04B_4=o=>piece('04','B4',o)
export const DRS_08A_1=o=>piece('08','A1',o)
export const DRS_08A_2=o=>piece('08','A2',o)
export const DRS_08A_3=o=>piece('08','A3',o)
export const DRS_08A_4=o=>piece('08','A4',o)
export const DRS_08B_1=o=>piece('08','B1',o)
export const DRS_08B_2=o=>piece('08','B2',o)
export const DRS_08B_3=o=>piece('08','B3',o)
export const DRS_08B_4=o=>piece('08','B4',o)
export const DRS_03A_1=o=>piece('03','A1',o)
export const DRS_03A_2=o=>piece('03','A2',o)
export const DRS_03A_3=o=>piece('03','A3',o)
export const DRS_03A_4=o=>piece('03','A4',o)
export const DRS_03B_1=o=>piece('03','B1',o)
export const DRS_03B_2=o=>piece('03','B2',o)
export const DRS_03B_3=o=>piece('03','B3',o)
export const DRS_03B_4=o=>piece('03','B4',o)
export const DRS_05A_1=o=>piece('05','A1',o)
export const DRS_05A_2=o=>piece('05','A2',o)
export const DRS_05A_3=o=>piece('05','A3',o)
export const DRS_05A_4=o=>piece('05','A4',o)
export const DRS_05B_1=o=>piece('05','B1',o)
export const DRS_05B_2=o=>piece('05','B2',o)
export const DRS_05B_3=o=>piece('05','B3',o)
export const DRS_05B_4=o=>piece('05','B4',o)
