import {laundry,writing,printing,binding,mail} from './civic.mjs'
import {shopPart} from './shop.mjs'
import {spinning,weaving,dyeing,tailoring,cordage,tanning,shoes,bags} from './textile.mjs'
export const benches=[spinning,weaving,dyeing,tailoring,cordage,tanning,shoes,bags,laundry,writing,printing,binding,mail]
export function workPart(id,options={}){
 const [tag,t]=id.split('_'),n=Number(t)
 const index=tag==='TXT'?Math.floor((n-1)/3):n>=19?8:9+Math.floor((n-1)/3)
 return shopPart(id,benches[index],options)
}
