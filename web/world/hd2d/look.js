// 画面预设 Look。由城市光照预设（city-kit-base 的 11 套 + 各城 lightingPreset）推导，
// 预设上的可选字段 hd2d 逐项覆盖。数值依据《HD2D-重构方案》3.5、3.6、3.9 节。

const night={exposure:1.07,bloom:.7,ambient:.45,fog:[.022,.30],lamp:1};
const table={
  dawn:{exposure:1.05,bloom:.45,ambient:.7,fog:[.010,.16],lamp:.35,day:true},
  noon:{exposure:.86,bloom:.30,ambient:.9,fog:[.006,.12],lamp:0,day:true},
  dusk:{exposure:1.05,bloom:.55,ambient:.6,fog:[.012,.18],lamp:.6,day:true},
  cityNight:night,
  gaslampFog:{...night,fog:[.038,.22],shafts:.06},
  yoimiRainLantern:{...night,fog:[.030,.26]},
  eternalNight:{exposure:1.25,bloom:.8,ambient:.2,fog:[.032,.18],lamp:1.2},
  velkNoonBeam:{exposure:.80,bloom:.32,ambient:.85,fog:[.008,.10],lamp:.1,day:true,shafts:.18},
  mornhallSourceless:{exposure:1.0,bloom:.45,ambient:.5,fog:[.016,.14],lamp:.4,day:true},
  kalmorAshDay:{exposure:1.0,bloom:.5,ambient:.6,fog:[.018,.16],lamp:.6,day:true},
  sylvaneCanopyDapple:{exposure:1.0,bloom:.38,ambient:.75,fog:[.012,.14],lamp:.3,day:true}
};
const particlesFor={
  gaslampFog:['dust'],yoimiRainLantern:['rain'],kalmorAshDay:['ember'],velkNoonBeam:['snow'],
  sylvaneCanopyDapple:['spore'],eternalNight:['dust'],mornhallSourceless:['dust']
};

const hex=c=>typeof c==='number'?[(c>>16&255)/255,(c>>8&255)/255,(c&255)/255]:Array.isArray(c)?c:[.1,.12,.18];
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
 * @param {{room?:boolean,lit?:string,weather?:string,time?:string,wild?:boolean}} ctx
 */
export function lookFor(preset={},ctx={}) {
  const id=preset.id??'cityNight';
  // 各城的预设 id 不随时辰变化（如 yoimiRainLantern 的晨、午、昏、夜共用一个 id），按天色亮度判定昼夜。
  const skyRGB=hex(preset.sky??0x141b2c);
  const skyLuma=.2126*skyRGB[0]+.7152*skyRGB[1]+.0722*skyRGB[2];
  const daylight=skyLuma>.3 || ctx.time==='noon' || ctx.time==='dawn' || ctx.time==='dusk';
  let row=table[id]??(preset.keyIntensity>1?table.noon:night);
  if(daylight && !row.day) row={...(skyLuma>.55?table.noon:skyLuma>.4?table.dawn:table.dusk),fog:[row.fog[0]*.4,row.fog[1]],shafts:row.shafts};
  if(!daylight && row.day && skyLuma<.15) row={...night,fog:row.fog};
  const dark=ctx.room && ['dark','pitch'].includes(ctx.lit);
  const room=!!ctx.room;
  const weather=typeof ctx.weather==='string'?ctx.weather:ctx.weather?.kind??'';
  const rain=/rain|storm|shower|雨/.test(weather);
  const snow=/snow|雪/.test(weather);
  const day=!!row.day && !room;
  const exposure=room?(dark?1.2:1.0):row.exposure;
  const bloom=room?(dark?.65:.55):row.bloom;
  let [density,falloff]=room?[.006,0]:row.fog;
  if(ctx.wild && id==='eternalNight') [density,falloff]=[.045,.18];
  if(!room && (rain || preset.rainMist && !day)) density=Math.max(density,.026);
  const particles=room?['dust']:[...(particlesFor[id]??[])];
  if(!room && rain && !particles.includes('rain')) particles.push('rain');
  if(!room && snow && !particles.includes('snow')) particles.push('snow');
  const look={
    id,room,day,dark,
    exposure,
    // 环境光上限：街景夜 0.45、昼 0.9；室内亮 0.35、暗 0.12。
    ambient:room?(dark?.12:.35):Math.min(row.ambient,day?.9:.45),
    lampGain:room?1:(row.lamp??1),
    wetness:rain?.85:snow?.2:id==='gaslampFog'?.35:0,
    bloom:{threshold:room?1.14:1.2,knee:.45,intensity:bloom,tint:[1,.84,.62],mix:.55,haze:.35},
    fog:{color:hex(preset.fog??0x161d2e),density,falloff,baseY:0,inscatter:.35},
    grade:{shadows:[.88,.94,1.10],highlights:[1.08,.99,.86],balance:.1,saturation:1.06,contrast:1.08,
      vignette:.32,vignetteRadius:.78,vignetteSoft:.45,grain:.012},
    dof:{focusHalf:room?2.8:4,nearRamp:3.5,farRamp:12,nearCoC:10,farCoC:6,tilt:.6},
    ao:{radius:.7,intensity:1,power:1.6},
    water:day?{deep:'#0e2f3d',shallow:'#3b8a8c'}:{deep:'#071420',shallow:'#1b4652'},
    sky:hex(preset.sky??0x141b2c),
    particles,
    shafts:room?.14:(row.shafts??(rain||id==='gaslampFog'?.06:0)),
    rim:day?.2:.55
  };
  if(day) look.grade={...look.grade,vignette:.24};
  return calibrate(merge(look,preset.hd2d),{id,snow});
}

// 各城预设会覆写曝光与辉光阈值。这里统一收口高光：白石墙、雪地保持纹理，只有灯芯、彩窗、熔炉越过阈值。
function calibrate(look,{id,snow}) {
  const bloom={...look.bloom,threshold:Math.max(look.bloom?.threshold??1,look.room?1.12:1.18),knee:Math.min(look.bloom?.knee??.45,.45)};
  let exposure=look.exposure;
  if(!look.room) {
    if(/velkNoonBeam/.test(id)) exposure=Math.min(exposure,.81);
    else if(look.day) exposure=Math.min(exposure,snow?.84:/noon/.test(id)?.86:.95);
    else exposure=Math.min(exposure,/eternalNight/.test(id)?1.12:1.08);
  }
  return {...look,exposure,bloom};
}

/** 镜头模式对应的清晰带半宽（3.5 节）。 */
export const focusHalfFor={street:4,room:2.8,battle:6,wide:12};
