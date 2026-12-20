// 与委托单的先后相同。13D 的地基在已验 B31，这里只登记它的特写。
export function groundCheck(zone,group,n,catalog){
  if(zone==='03'||zone==='13'&&group!=='D'||zone==='15'&&group==='D')throw Error('不在分配范围');
  const needs=group!=='A'?(zone!=='13'?zone:null):['04','05','06','07','08'].includes(zone)?'01':
    ['09','10','11','12'].includes(zone)?'02':null;
  if(needs&&!catalog.has('GEO_'+needs+'A_4'))throw Error('尚未登记地基 GEO-'+needs+'A');
  if(n==='5'&&'AD'.includes(group))throw Error('部件范围错误');
}
