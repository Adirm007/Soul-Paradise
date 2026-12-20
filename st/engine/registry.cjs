// 与 components.ts 的延迟加载一致，等交通线路初始化后再注册社会规则。
exports.createRequire=()=>file=>{
  if (file!=='./newspaper.ts') throw Error('未知世界模块');
  return require('../../src/world/newspaper.ts');
};
