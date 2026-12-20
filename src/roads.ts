type Roads=Record<string,{exits:string[]}>;

// 起点由本次地图提供。每条通路都要能原路返回，所有地点均须从起点可达。
export function validateRoads(sites:Roads,start:string) {
  for (const [id,site] of Object.entries(sites)) {
    if (!site.exits.length || new Set(site.exits).size!==site.exits.length ||
        !site.exits.every(to=>to!==id && Object.hasOwn(sites,to) && sites[to]!.exits.includes(id)))
      throw new Error('出口无法往返 '+id);
  }
  const seen=new Set([start]);
  for (const at of seen) for (const next of sites[at]?.exits??[]) seen.add(next);
  if (!Object.hasOwn(sites,start) || seen.size!==Object.keys(sites).length) throw new Error('存在无法从起点抵达的地点');
}

// 按经过的路口数依次给出最短路径。同一地点只到达一次。查一个目标时可以随时停下。
export function* pathsFrom(sites:Roads,from:string,allowed:(id:string,via:string)=>boolean=()=>true) {
  const paths=[[from]],seen=new Set([from]);
  for (const path of paths) {
    const at=path.at(-1)!;
    yield path;
    for (const next of sites[at]!.exits) {
      if (!seen.has(next) && allowed(next,at)) {
        seen.add(next);
        paths.push([...path,next]);
      }
    }
  }
}

export function routeTo(sites:Roads,from:string,goal:(id:string)=>boolean,allowed?:(id:string)=>boolean) {
  for (const path of pathsFrom(sites,from,allowed)) if (goal(path.at(-1)!)) return path.slice(1);
  return null;
}
