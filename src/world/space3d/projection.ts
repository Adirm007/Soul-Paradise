import type { CityLayoutV4, CityOverviewV4, DistrictLayout, Ring, V2 } from './types.ts'
import { cross, planar, unionRings } from './polygon.ts'

function ribbon(a:V2,b:V2,width:number):Ring{
  const k=width/2/planar(a,b),x=k*(b.z-a.z),z=k*(a.x-b.x)
  return [{x:a.x+x,z:a.z+z},{x:b.x+x,z:b.z+z},{x:b.x-x,z:b.z-z},{x:a.x-x,z:a.z-z}]
}
export function outlineOf(d:DistrictLayout):Ring{
  const shapes=[...d.surfaces.map(s=>s.outline),...d.lots.map(l=>l.footprint),
    ...d.framing.flatMap(f=>f.footprint?[f.footprint]:[])]
  for(const c of d.connections){
    const path=c.centerline.filter((p,i,a)=>!i||i===a.length-1||Math.abs(cross(a[i-1]!,p,a[i+1]!))>1e-7)
    for(let i=1;i<path.length;i++){
      const a=path[i-1]!,b=path[i]!
      if(planar(a,b)>.0001)shapes.push(ribbon(a,b,c.width))
    }
  }
  return unionRings(shapes)[0]??shapes[0]!
}
export function cityOverview(layout:CityLayoutV4):CityOverviewV4{
  const outline:Record<string,Ring>={},labels:Record<string,V2>={}
  const layers=new Map<string,number>()
  for(const d of Object.values(layout.districts)){
    const world=(p:V2)=>({x:p.x+d.origin.x,z:p.z+d.origin.z})
    for(const s of d.surfaces)layers.set(s.id,s.layer)
    outline[d.id]=outlineOf(d).map(world)
    labels[d.id]=layout.overview?.labels?.[d.id]??world(d.spawn.at)
  }
  const roads:CityOverviewV4['roads']=layout.roads.map(c=>({
    id:c.id,poly:c.centerline.map(({x,z})=>({x,z})),layers:[layers.get(c.from.surface)!,layers.get(c.to.surface)!]
  }))
  return {outline,labels,roads}
}
export function miniMap(d:DistrictLayout,layer:number){
  return {surfaces:d.surfaces.map(({id,outline,holes,layer:l})=>({id,outline,holes,layer:l,opacity:l===layer?1:.4})),
    connections:d.connections.map(({id,kind,centerline})=>({id,kind,poly:centerline})),gates:d.gates}
}
