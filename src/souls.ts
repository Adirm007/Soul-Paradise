// 在所有容器之间共用千分之一份的计数。界面与存档仍用「份」。
export const units=(amount:number)=>Math.round(amount*1000);
export const add=(a:number,b:number)=>(units(a)+units(b))/1000;
export function validAmount(amount:number) {
  return Number.isFinite(amount) && amount>=0 && Number.isSafeInteger(units(amount)) && units(amount)/1000===amount;
}

export type Transfer={from:string;to:string;amount:number};
export function transfer(world:{balances:Record<string,number>},{from,to,amount}:Transfer) {
  const {balances}=world;
  if (from===to || !Object.hasOwn(balances,from) || !Object.hasOwn(balances,to)) return 'invalid_target';
  if (!validAmount(amount) || !amount) return 'invalid_amount';
  if (balances[from]!<amount) return 'insufficient';
  balances[from]=add(balances[from]!,-amount);
  balances[to]=add(balances[to]!,amount);
}

