// 仅用于本机联验。通过正式白名单装载工厂，另取单件，不改变游戏的候选集合和发布清单。
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync,readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {chromium} from 'playwright-core';
import {startWorld} from '../../src/world/server.ts';
import '../../docs/M10.14/组件交件/逐件去向.js';

const out=resolve(process.argv[2]),{sources,parts}=globalThis.componentReview;
const limited=process.argv.slice(3).filter(x=>!x.startsWith('--')),retry=process.argv.includes('--retry');
const projection=2;
const manifest=JSON.parse(readFileSync(join(out,'scene-art.json'),'utf8'));
const base=join(out,'单件核图');
mkdirSync(base,{recursive:true});
const digest=file=>createHash('sha256').update(readFileSync(file)).digest('hex');
const proof={'TST-01':'previews/00-overview.png','TST-02':'previews/02-passage.webp','TST-03':'previews/10-index.webp',
  'TST-04':'previews/04-market.webp','TST-05':'previews/03-climb.webp','TST-06':'preview/10-attic.webp'};
const entries=parts.map(([i,order,version,n,title,node,label,fit,entry,site,state],index)=>{
  const [batch,folder]=sources[i];
  return {index:index+1,batch,order,version,node,label,site,state,
    ...(proof[order]?{proof:join(folder,proof[order]).replaceAll('\\','/')}:{})};
});
assert.equal(new Set(entries.map(p=>p.batch+'/'+p.node)).size,entries.length);
assert.equal(sources.length,manifest.batches.length);
assert.equal(new Set(entries.map(p=>p.order)).size,manifest.totals.tickets);
const runs=[];
for(const [batch] of sources) {
  for(const placed of [true,false]) {
    const chosen=entries.filter(p=>p.batch===batch && !p.proof && ['留用','本版转用'].includes(p.state)===placed);
    const cols=placed?6:9,size=placed?216:152,per=cols*cols;
    for(let j=0;j<chosen.length;j+=per) {
      const id=batch+(placed?'-A':'-R')+String(j/per+1).padStart(2,'0');
      runs.push({batch,id,cols,size,placed,rows:chosen.slice(j,j+per)});
    }
  }
}
const file=(id,ext)=>join(base,id+'.'+ext);
const tasks=runs.filter(r=>!limited.length || limited.includes(r.id) || limited.includes(r.batch)).filter(r=>{
  if(!existsSync(file(r.id,'json'))) return true;
  const old=JSON.parse(readFileSync(file(r.id,'json'),'utf8'));
  if(retry && old.some(p=>p.error || !p.raster?.pixels || p.projection!==projection)) return true;
  assert.equal(old.length,r.rows.length);
  assert.ok(old.every((p,i)=>p.node===r.rows[i].node));
  assert.ok(existsSync(file(r.id,'png')));
  return false;
});
if(tasks.length) {
  const server=await startWorld({file:':memory:',seed:'核图',port:0});
  const browser=await chromium.launch({channel:process.env.SOUL_BROWSER||'chrome'});
  try {
    const page=await browser.newPage();
    page.on('pageerror',e=>console.error(e.message));
    // 仅在联验页打开已有的准备函数。工厂和纹理均由正式服务提供。
    await page.route(server.url,route=>route.fulfill({contentType:'text/html',body:'<!doctype html><meta charset=utf-8>'}));
    await page.route('**/scene-assets/library.js',async route=>{
      const response=await route.fetch();
      await route.fulfill({response,body:await response.text()+'\nexport {prepare};'});
    });
    await page.goto(server.url);
    await page.evaluate(async()=>{
      const T=await import('/three.module.js'),{prepare}=await import('/scene-assets/library.js');
      const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
      renderer.setClearColor(0x000000,0);
      renderer.outputColorSpace=T.SRGBColorSpace;
      const scene=new T.Scene();
      scene.add(new T.HemisphereLight(0xe5edff,0xb69383,1.65));
      const key=new T.DirectionalLight(0xffe2bc,2.75),rim=new T.DirectionalLight(0xc0d8ff,1.12);
      key.position.set(-4.2,6,3.5);rim.position.set(2,3,-5.4);scene.add(key,rim);
      const camera=new T.OrthographicCamera(-1,1,1,-1,.01,80);
      const screen=document.createElement('canvas'),ink=screen.getContext('2d',{willReadFrequently:true});
      const sheet=document.createElement('canvas'),p=sheet.getContext('2d');
      const rounded=n=>Math.round(n*1e5)/1e5;
      let active,kit,art,other,release;
      async function change(batch) {
        if(active===batch) return;
        release?.();other?.release();other=undefined;
        ({kit,art,release}=await prepare(batch));
        if(batch==='B1033') other=await prepare('timber-wall');
        active=batch;
      }
      function build(row) {
        const {batch,node}=row;
        const fn=art[node]??other?.art[node];
        if(!fn) throw Error('未导出 '+node);
        switch(batch) {
          case 'OBJ-01':return kit.make();
          case 'WAY-01':case 'LIT-01':case 'B529':return fn(T,kit);
          case 'B541':return kit.make(node);
          case 'B709':case 'B349':return fn(kit);
          case 'B5933':
            if(node==='VOW_03_4') row.controls={fill:.55};
            return fn(kit,row.controls);
          case 'B9984':
            if(node.startsWith('FX_07_')) row.controls={lit:1};
            if(node.startsWith('FX_13_')) row.controls={permitted:true};
            return fn(row.controls);
          default:return fn();
        }
      }
      function measure(root) {
        const materials=new Set(),maps=new Set(),geometry=new Set(),issues=[];
        let meshes=0,faces=0,vertices=0,transparent=0,mapped=0;
        root.updateMatrixWorld(true);
        const bound=new T.Box3().setFromObject(root,true);
        assertValid(!bound.isEmpty() && [...bound.min,...bound.max].every(Number.isFinite),'空包围盒或非有限坐标');
        function assertValid(valid,why) {if(!valid) throw new Error(why);}
        root.traverseVisible(o=>{
          if(!o.isMesh) return;
          const g=o.geometry,v=g.attributes.position;
          assertValid(v?.count && o.matrixWorld.elements.every(Number.isFinite),'空网格或无效矩阵');
          const f=(g.index?.count??v.count)/3*(o.isInstancedMesh?o.count:1);
          meshes++;faces+=f;vertices+=v.count;
          if(!geometry.has(g)) {
            geometry.add(g);
            for(const [key,a] of Object.entries(g.attributes)) {
              if(!['position','normal','uv','color'].includes(key)) continue;
              if(!a.array.every(Number.isFinite)) issues.push(key+'非有限');
            }
            if(g.index && g.index.array.some(idx=>idx<0 || idx>=v.count)) issues.push('无效索引');
          }
          let textured=false;
          for(const m of [o.material].flat()) {
            materials.add(m);
            if(m.transparent || m.opacity<1) transparent++;
            if(m.map) textured=true;
            for(const slot of ['map','normalMap','roughnessMap','aoMap','bumpMap','emissiveMap','alphaMap']) {
              const tex=m[slot];if(!tex) continue;
              maps.add(tex);
              if(!tex.image?.width) issues.push(slot+'未就绪');
            }
          }
          if(textured) mapped+=f;
        });
        const dim=bound.getSize(new T.Vector3()),center=bound.getCenter(new T.Vector3());
        const span=dim.length();
        assertValid(meshes && faces>0 && span>0,'无可见三角面');
        const stats={lo:bound.min.toArray().map(rounded),hi:bound.max.toArray().map(rounded),size:dim.toArray().map(rounded),
          meshes,vertices,faces,materials:materials.size,maps:[...maps].map(t=>[t.image?.width,t.image?.height]),
          mapped:rounded(mapped/faces),transparent,issues:[...new Set(issues)]};
        return {center,span,stats};
      }
      function render(root,center,span,back) {
        const support=new T.Group();
        support.scale.setScalar(1/span);
        support.position.copy(center).multiplyScalar(-1/span);
        support.add(root);scene.add(support);support.updateMatrixWorld(true);
        try {
          camera.position.set(back?-3.7:3.1,back?3.7:2.7,back?-6:6);
          camera.lookAt(0,0,0);camera.updateMatrixWorld(true);
          const box=new T.Box3();
          root.traverseVisible(o=>{
            if(!o.isMesh) return;
            if(o.isInstancedMesh) {
              if(!o.boundingBox) o.computeBoundingBox();
            } else if(!o.geometry.boundingBox) o.geometry.computeBoundingBox();
            const t=new T.Matrix4().multiplyMatrices(camera.matrixWorldInverse,o.matrixWorld);
            box.union((o.isInstancedMesh?o.boundingBox:o.geometry.boundingBox).clone().applyMatrix4(t));
          });
          const radius=.542*Math.max(box.max.x-box.min.x,box.max.y-box.min.y);
          const x=(box.min.x+box.max.x)*.5,y=(box.min.y+box.max.y)*.5;
          Object.assign(camera,{left:x-radius,right:x+radius,top:y+radius,bottom:y-radius});
          camera.updateProjectionMatrix();renderer.render(scene,camera);
          const w=screen.width;
          ink.clearRect(0,0,w,w);ink.drawImage(renderer.domElement,0,0,w,w);
          const bytes=ink.getImageData(0,0,w,w).data;
          let pixels=0,dark=0,bright=0,sum=0,sum2=0,edge=0;
          for(let i=0;i<bytes.length;i+=4) {
            if(bytes[i+3]<8) continue;
            const col=i/4%w;
            if(!col || col===w-1 || i<4*w || i>=bytes.length-4*w) edge++;
            const l=bytes[i]*.2126+bytes[i+1]*.7152+bytes[i+2]*.0722;
            pixels++;sum+=l;sum2+=l*l;if(l<12) dark++;if(l>244) bright++;
          }
          const mean=sum/(pixels||1),spread=Math.sqrt(Math.max(0,sum2/(pixels||1)-mean*mean));
          return {pixels,edge,mean:rounded(mean),spread:rounded(spread),dark,bright};
        } finally {scene.remove(support);support.remove(root);}
      }
      window.inspectBatch=async({batch,id,size,cols,rows,projection})=>{
        await change(batch);
        renderer.setSize(size,size,false);
        screen.width=screen.height=size;
        const h=size+27;
        sheet.width=size*Math.min(rows.length,cols);sheet.height=h*Math.ceil(rows.length/cols);
        p.fillStyle='#243141';p.fillRect(0,0,sheet.width,sheet.height);
        const result=[];
        for(const [i,r] of rows.entries()) {
          const x=i%cols*size,y=Math.floor(i/cols)*h;
          p.fillStyle=(Math.floor(i/cols)+i%cols)%2?'#485966':'#536675';p.fillRect(x,y,size,size);
          const row={...r,projection,sheet:id+'.png',cell:[x,y,size,h]};
          let root;
          try {
            root=build(row);
            const {stats,center,span}=measure(root);
            Object.assign(row,stats);
            let raster=render(root,center,span,false);
            if(raster.pixels<15) {
              const reverse=render(root,center,span,true);
              if(reverse.pixels>raster.pixels) {raster=reverse;row.back=true;}
              else render(root,center,span,false);
            }
            row.raster=raster;
            p.drawImage(screen,x,y);
          } catch(e) {row.error=String(e)+' '+e.stack?.split('\n')[1];}
          p.font='bold 13px Consolas, monospace';p.fillStyle=row.error?'#ffb185':r.site?'#ffe5a1':'#e5f3f5';
          p.fillText(r.index+' '+r.node,x+5,y+size+18,size-8);
          result.push(row);
        }
        return {data:sheet.toDataURL('image/png').split(',')[1],result};
      };
    });
    console.log(browser.version(),tasks.length,'sheets');
    for(const r of tasks) {
      const {result,data}=await page.evaluate(r=>window.inspectBatch(r),{...r,projection});
      const errors=result.filter(p=>p.error || !p.raster?.pixels);
      console.log(r.id,result.length,'未成像',errors.length,errors[0]?.error??'');
      writeFileSync(file(r.id,'png'),Buffer.from(data,'base64'));
      writeFileSync(file(r.id,'json'),JSON.stringify(result,null,1));
    }
  } finally {await browser.close();await server.close();}
}
const rows=entries.filter(e=>e.proof).map(e=>({...e,sha256:digest(e.proof)}));
const sheets=[];
for(const {id} of runs) {
  if(!existsSync(file(id,'json'))) continue;
  sheets.push({id,sha256:digest(file(id,'png'))});
  rows.push(...JSON.parse(readFileSync(file(id,'json'),'utf8')));
}
rows.sort((a,b)=>a.index-b.index);
const problems=rows.filter(r=>!r.proof && (r.error || !r.raster?.pixels || r.raster.edge || r.issues.length));
console.log({rows:rows.length,proof:rows.filter(r=>r.proof).length,sheets:sheets.length,problems:problems.length});
if(rows.length===entries.length) {
  assert.ok(rows.every((r,i)=>r.index===i+1 && r.node===entries[i].node));
  writeFileSync(join(base,'index.json'),JSON.stringify({sheets,rows},null,1));
  assert.ok(!problems.length,'核对未成像或网格异常的项目');
} else assert.ok(limited.length,'未完成全部单件');
