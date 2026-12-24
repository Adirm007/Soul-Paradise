// 画面预设 Look。由城市光照预设（city-kit-base 的 11 套 + 各城 lightingPreset）推导，
// 预设上的可选字段 hd2d 逐项覆盖。数值依据《HD2D-重构方案》3.5、3.6、3.9 节。

export const daylightRig={
  dawn:{key:0xf2e6d8,intensity:2.2,altitude:18,ambient:.55,exposure:.95,fog:[.010,.16,12],lamp:.35,bloom:.45,day:true},
  noon:{key:0xeee8e8,intensity:2.8,altitude:52,ambient:.62,exposure:.90,fog:[.006,.12,18],lamp:0,bloom:.3,day:true},
  dusk:{key:0xffb37a,intensity:1.8,altitude:10,ambient:.45,exposure:.98,fog:[.012,.18,10],lamp:.6,bloom:.55,day:true},
  night:{key:0xa1b9e0,intensity:.69,altitude:36,ambient:.32,exposure:1.12,fog:[.011,.23,10],lamp:1,bloom:.45}
};
export const dofModes={
  street:{sharpNear:1.5,sharpFar:16,nearRamp:5.4,farRamp:21.4,nearCoC:9,farCoC:6,tilt:.35},
  room:{sharpNear:1.65,sharpFar:7.5,nearRamp:4.2,farRamp:10.7,nearCoC:5,farCoC:4,tilt:.22},
  battle:{sharpNear:3,sharpFar:20,nearRamp:6,farRamp:24,nearCoC:6,farCoC:4,tilt:.2},
  wide:{sharpNear:60,sharpFar:200,nearRamp:40,farRamp:120,nearCoC:4,farCoC:3,tilt:0}
};
const particlesFor={
  gaslampFog:['dust'],yoimiRainLantern:['rain'],kalmorAshDay:['ember'],velkNoonBeam:['snow'],
  sylvaneCanopyDapple:['spore'],eternalNight:['dust'],mornhallSourceless:['dust']
};

const hex=c=>typeof c==='number'?[(c>>16&255)/255,(c>>8&255)/255,(c&255)/255]:Array.isArray(c)?c:[.1,.12,.18];
const clamp=(x,min,max)=>Math.max(min,Math.min(x,max));
const roomAmbient=(night,dark)=>dark?.19:night?.25:.46;
const wildFog={density:.016,falloff:.135,startOffset:7,inscatter:.08};

// 由同一份天候同时驱动现场灯具和后期。桩灯的同层遮罩独立处理，不能借到环境反射。
export function fieldLight(s,allowed=s.allowed) {
  const lit=!!allowed && !!s.allowed;
  const openNight=lit && s.outside && !s.day;
  const wild=openNight && !!s.biome;
  const underCover=wild && ['forest','slate','fen'].includes(s.biome);
  const row=daylightRig[!s.day?'night':s.p<.2?'dawn':s.p>.79?'dusk':'noon'];
  const ambient=!lit?0:!s.outside?roomAmbient(!s.day,false):underCover?.4:wild?.35:row.ambient;
  const intensity=lit && (s.sun||openNight)?row.intensity*(1-(openNight?.15:.25)*(s.cloud??0)):0;
  const environment=!lit?0:s.sun?.44:underCover?.34:wild?.3:openNight?.255:s.opening&&s.day?.27:.095;
  const fog={};
  if(wild) {
    // 远坡收拢到夜空上下色带之间，雨雾只改变深度层次，雪地也不刷成亮底。
    const top=hex(s.top),low=hex(s.low),mist=hex(s.fog);
    fog.color=top.map((t,i)=>.55*t+.34*low[i]+.11*mist[i]);
    fog.density=wildFog.density+(s.biome==='fen'?.004:s.biome==='ice'?.002:0)+
      .013*(s.mist??0)+.003*(s.rain??0)+.004*(s.flakes??0);
    fog.falloff=wildFog.falloff*(1-.25*(s.mist??0));
    fog.inscatter=wildFog.inscatter;
    fog.startOffset=wildFog.startOffset;
  }
  return {openNight,wild,ambient,environment,solar:{...row,ambient,intensity},fog};
}

// 避免上一个机位的光、雾或天气残留。局部桩光仍由 spSeat 和 spReach 裁切。
export function unlitLook(look) {
  look.ambient=look.lampGain=look.rim=look.shafts=look.wetness=look.snowCover=0;
  look.solar={...look.solar,ambient:0,intensity:0};
  look.fog.density=look.fog.inscatter=0;
  look.grade.shadowGain=0;
  look.particles=[];
  return look;
}
function merge(base,over) {
  if(!over || typeof over!=='object') return base;
  const out=Array.isArray(base)?[...base]:{...base};
  for(const [k,v] of Object.entries(over)) {
    out[k]=v && typeof v==='object' && !Array.isArray(v) && base?.[k] && typeof base[k]==='object'?merge(base[k],v):v;
  }
  return out;
}

/**
 * @param {object} preset 城市光照预设（含 id、fog、sky、key 等）
 * @param {{room?:boolean,lit?:string,weather?:string,time?:string,wild?:boolean,allowed?:boolean}} ctx
 */
export function lookFor(preset={},ctx={}) {
  const id=preset.id??'cityNight';
  // 同一预设可跨四个时段。优先当地时钟，缺少时段才按天色推断。
  const skyRGB=hex(preset.sky??0x141b2c);
  const skyLuma=.2126*skyRGB[0]+.7152*skyRGB[1]+.0722*skyRGB[2];
  const phase=id==='eternalNight'||ctx.time==='eternal'?'night':
    Object.hasOwn(daylightRig,ctx.time)?ctx.time:Object.hasOwn(daylightRig,id)?id:
    skyLuma>.55?'noon':skyLuma>.4?'dawn':skyLuma>.3?'dusk':'night';
  const row=daylightRig[phase];
  const room=!!ctx.room;
  const pitch=ctx.lit==='pitch'||ctx.lit===false;
  const dark=room && (ctx.lit==='dark'||pitch);
  const cavern=preset.hd2d?.cavern??preset.cavern??(id==='mornhallSourceless');
  const night=phase==='night',wild=!!ctx.wild && !room && night;
  const weather=typeof ctx.weather==='string'?ctx.weather:ctx.weather?.kind??'';
  const rain=!cavern && /rain|storm|shower|雨/.test(weather);
  const snow=!cavern && /snow|雪/.test(weather);
  const day=!!row.day && !room;
  const ambient=room?roomAmbient(night,dark):cavern&&!night?.5:wild?.35:row.ambient;
  const solar=cavern?{...row,key:night?0x9dbbd9:0xc2d6e5,intensity:night?.67:phase==='noon'?1.12:.93,altitude:43}:{...row};
  const bloom=room?.31:row.bloom;
  let [density,falloff]=room?[.004,0]:row.fog;
  if(!room && !cavern && (rain || preset.rainMist && !day)) density=Math.max(density,night?.014:.021);
  const particles=room?['dust']:[...(particlesFor[id]??[])];
  if(!room && rain && !particles.includes('rain')) particles.push('rain');
  if(!room && snow && !particles.includes('snow')) particles.push('snow');
  const look={
    id,room,day,dark,pitch,cavern,phase,solar,snow,
    exposure:room?1:row.exposure,ambient,
    lampGain:room?1:cavern?(night?1:.76):(row.lamp??1),
    wetness:rain?.85:snow?.2:id==='gaslampFog'?.35:0,
    bloom:{threshold:room?1.4:1.26,knee:.31,intensity:bloom,tint:[1,.84,.62],mix:.55,haze:.26},
    fog:{color:hex(preset.fog??0x161d2e),density,falloff,startOffset:room?3.75:row.fog[2],baseY:0,
      inscatter:night||cavern?.16:.35,...(wild?wildFog:{})},
    grade:{shadows:[.88,.94,1.10],highlights:[1.08,.99,.86],balance:.1,saturation:1.06,contrast:1.08,
      shadowGain:dark?3.4:night?3.9:room||cavern?3.1:1.2,
      vignette:room?.21:night?.23:.24,vignetteRadius:.78,vignetteSoft:.45,grain:.01},
    dof:{...dofModes[room?'room':'street']},
    ao:{radius:.7,intensity:night||room||cavern?.78:1,power:1.55},
    water:day?{deep:'#0e2f3d',shallow:'#3b8a8c'}:{deep:'#071420',shallow:'#1b4652'},
    sky:hex(preset.sky??0x141b2c),
    particles,
    shafts:room?.04:(id==='velkNoonBeam'?.18:(rain||id==='gaslampFog'?.06:0)),
    rim:day?.2:.55
  };
  const result=merge(look,preset.hd2d);
  // 时段和权限来自规则。旧城色板中的底光、密雾、曝光可在各自的可读区间内微调。
  Object.assign(result,{day,dark,pitch,room,phase,cavern,wild});
  const {fog,grade,ao,dof}=result,b=result.bloom;
  fog.color=hex(fog.color);
  if(room) {
    result.ambient=dark?clamp(result.ambient,.17,.21):night?clamp(result.ambient,.22,.28):clamp(result.ambient,.43,.48);
    result.shafts=night||dark?0:Math.min(.045,result.shafts);
    dof.nearCoC=Math.min(5,dof.nearCoC);
    dof.farCoC=Math.min(4,dof.farCoC);
    dof.tilt=Math.min(.25,dof.tilt);
    dof.nearRamp=Math.max(4,dof.nearRamp);
    if(dark) {
      result.solar.intensity=.64;
      result.lampGain=0;
      result.particles=[];
    }
  } else if(cavern) {
    result.ambient=clamp(result.ambient,night?.32:.43,night?.67:1);
    result.solar.intensity=clamp(result.solar.intensity,night?.65:.75,night?.85:1.6);
  } else if(night && !wild) {
    result.ambient=clamp(result.ambient,.30,.34);
    result.solar.intensity=clamp(result.solar.intensity,.65,.72);
    // 旧雾港等高密度色板仍保留差别，仅压缩超过近街预算的部分。
    if(fog.density>.015) fog.density=.015+.16*(fog.density-.015);
  } else if(!wild) {
    // 背向太阳的立面由天光补色。暗部增益只作用于实际受光的低亮度像素。
    result.ambient=clamp(result.ambient+.085,row.ambient+.055,row.ambient+.24);
    grade.shadowGain=Math.max(grade.shadowGain,2.55);
    grade.contrast=Math.min(grade.contrast,1.045);
    ao.intensity=Math.min(ao.intensity,.86);
  }
  // 水渠与温泉保留各自原色和流速，收掉浅水的青绿色峰值。
  if(!room && (id.startsWith('alden.') || id==='yoimiRainLantern')) {
    result.water.chroma=.57;
    result.water.wave=.72;
  }
  if(cavern) {
    result.wetness=result.snowCover=0;
    result.particles=result.particles.filter(p=>p!=='snow'&&p!=='rain');
  }
  if(room||night||cavern) {
    grade.vignette=Math.min(grade.vignette,room?.22:.245);
    grade.contrast=Math.min(grade.contrast,1.025);
    ao.intensity=Math.min(ao.intensity,.78);
    fog.inscatter=Math.min(fog.inscatter,.18);
  }
  result.solar.ambient=result.ambient;
  result.exposure=clamp(result.exposure,.88,night?1.2:1.12);
  b.threshold=Math.max(b.threshold,room?1.35:1.22);
  b.knee=clamp(b.knee,0,.32);
  b.intensity=Math.min(b.intensity,dark?.14:room?.32:night?.46:.43);
  if(pitch||ctx.allowed===false) {
    if(room) b.intensity=0;
    return unlitLook(result);
  }
  return result;
}
