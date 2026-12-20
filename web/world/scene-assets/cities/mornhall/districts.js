import { buildModel, half, sides } from './materials.js'
import { prop } from './props.js'
import { truss, rails, arch } from './landmarks.js'

// 轴线留给 S4 的穿行与换层。不同标高的街侧铁梁与岩床共用基准面。
function shoulder(g, w, d, material, port, starboard) {
  const { b, r, at, lod, fine } = g
  const hw = w / 2, hd = d / 2
  for (const s of sides) {
    // 两侧厚重铆铁道缘、石铺步道带与检修地沟
    b(material, 0, .006, s * 4.75, w, .024, 1.38)
    b('rivet', 0, .024, s * 4.12, w, .036, .1)
    b('web', 0, .022, s * 5.42, w, .034, .12)
    // 横跨主街的铆铁伸缩缝与排水篦
    if (lod) for (let i = -4; i <= 4; i++) if (i) {
      const x = i * (w - 8) / 8
      b('web', x, .022, s * 4.72, .38, .032, 1.12)
      b('coal', x, .016, 0, .28, .02, 8.1)
      if (fine) for (const a of sides) b('lip', x, .042, s * 4.72 + a * .32, .18, .03, .14)
    }
    // 沿街巷口铁拱标架（x = ±24，避开所有建筑与门口，强化工业纵深）
    for (const ax of [-24, 24]) {
      b('web', ax, 2.3, s * 6.4, .26, 4.6, .26)
      b('bell', ax, 4.45, s * 6.4, 2.1, .22, .32)
      b('flame', ax, 4.18, s * 6.4, .34, .34, .34)
    }
    for (const a of sides) {
      const x = a * (hw - 3), z = s * (hd - 4)
      b('shale', x, -3.22, z, 6, 6.42, 8)
      r('web', [x, -5, z], [x, 0, z - s * 7], .26)
      at(x, 0, z, () => prop(g, a < 0 ? port : starboard, 0, 0, 0, 1.42), -a * half)
    }
  }
  if (lod) for (const x of [-38, -22, -6, 6, 22, 38]) for (const s of sides) {
    if (Math.abs(x) === 6 && d < 46) continue
    b('web', x, 1.65, s * 5.55, .18, 3.3, .18)
    b('bell', x, 3.2, s * 5.1, .14, .14, 1.08)
    if (fine) prop(g, 'chainLamp', x, 3.16, s * 4.72, .68)
    else {
      b('flame', x, 2.84, s * 4.72, .28, .38, .28)
      b('bell', x, 3.06, s * 4.72, .38, .12, .38)
    }
  }
}

// 地下三百米溶洞岩壁、发光矿脉、垂悬钟乳、弧形洞顶钢石穹肋与无源白昼光带（世界书 uid 65）
// 全部以大尺度柱体/盒体合批进既有材质，LOD1 与 LOD2 均零增绘制调用；南侧保持低矮绝不遮挡俯瞰镜头。
function cavernShell(g, w, d, opts = {}) {
  const { b, c } = g
  const hw = w / 2, hd = d / 2
  const {
    openN = false, openS = false, openE = false, openW = false,
    wallH = 24, dark = false, southRail = true, tieredN = false
  } = opts

  // 1. 北侧高耸弧形溶洞岩壁 + 发光矿脉 + 向内挑出的洞顶穹肋、钟乳与无源白昼光带
  const nz = -hd - (tieredN ? 7.2 : 4.0)
  const xStep = 8
  for (let x = -hw - 4; x <= hw + 4; x += xStep) {
    const idx = Math.round((x + hw) / xStep)
    const h = wallH + (idx % 3) * 1.8
    if (openN && Math.abs(x) < 5.5) {
      // 北侧通路保留 10 米净空，上方跨起铆铁岩洞拱门
      if (Math.abs(x) < 4) {
        const az = -hd - 2.6
        b('shale', 0, 12.2, az, 14.5, 4.4, 5.4)
        b('gneiss', 0, 16.8, az - .8, 16.2, 5.2, 6.4)
        b('web', 0, 9.8, az + 2.2, 12.6, .68, .92)
        b('bell', 0, 10.35, az + 2.5, 13.2, .26, .42)
        b('quartz', 0, 11.4, az + 2.7, 2.8, .92, .36)
        for (const s of sides) {
          b('shale', s * 6.4, 5.2, az + .4, 2.6, 10.4, 4.6)
          b('web', s * 5.2, 5.1, az + 2.2, .65, 10.2, .75)
          b('warning', s * 5.2, 7.6, az + 2.7, .9, 1.8, .22)
        }
      }
    } else {
      c(idx % 2 ? 'shale' : 'gneiss', x, h * .46 - 3, nz, 3.6, 4.9, h + 6, 6)
      b('shale', x, h * .44, nz - 2.4, xStep + .8, h * .92, 4.2)
      // 岩壁辉光矿脉与深岩采光窗龛
      b(idx % 2 ? 'vein' : 'quartz', x + (idx % 2 ? 1.4 : -1.2), h * .46, nz + 3.25, .62, h * .42, .48, 0, 0, idx % 2 ? .18 : -.16)
      if (!tieredN && Math.abs(x) > 10 && idx % 2 === 0) {
        b('coal', x, 13.2, nz + 3.1, 2.4, 3.2, .55)
        b(dark ? 'vein' : 'flame', x, 13.2, nz + 3.38, 1.75, 2.45, .24)
        b('web', x, 11.2, nz + 3.55, 3.4, .32, 1.1)
      }
    }
    // 洞顶弧形石/铁穹肋、不规则溶洞岩穹顶盖与内嵌无源白昼光脉（高悬 y = wallH - 2..wallH + 2）
    const archJitter = (idx % 3 - 1) * .9
    b('shale', x, wallH - 1.1 + archJitter * .3, -hd - 1.2, 2.5, 2.8, 11.4, .36)
    b('web', x, wallH - 2.3 + archJitter * .3, -hd - 1.0, .74, .78, 11.8, .36)
    if (x < hw + 2) {
      b(idx % 2 ? 'shale' : 'gneiss', x + xStep * .5, wallH + .65 + archJitter * .4, -hd - 1.4, xStep + .6, 2.1, 10.6, .34)
      b(dark ? 'vein' : 'quartz', x + xStep * .5, wallH - .75 + archJitter * .3, -hd + .4, xStep - 4.4, .42, 4.8, .36)
      if (!dark && idx % 2 === 0) b('vein', x + xStep * .5, wallH - 1.15, -hd + 2.2, 2.2, .34, 2.6, .32)
    }
    // 垂悬钟乳石（倒锥形大柱体，底端高悬 13 米以上绝不挡路，俯瞰极具溶洞压迫感）
    const stH = 5.8 + (idx % 3) * 1.5
    c(idx % 2 ? 'gneiss' : 'shale', x + 1.6, wallH - 2.2 - stH * .42, -hd + 1.6, 1.58, .18, stH, 6)
    if (idx % 2 === 0) {
      const stH2 = 4.6 + (idx % 2) * 1.3
      c('shale', x - 1.5, wallH - 1.4 - stH2 * .42, -hd + 3.6, 1.05, .15, stH2, 6)
    }
  }

  // 2. 东西两侧高耸弧形溶洞岩壁 + 隧道拱门 + 侧翼穹肋、无源光带与垂悬钟乳
  const zStep = 8
  for (const s of sides) {
    const sx = s * (hw + 4.2)
    for (let z = -hd - 2; z <= hd + 2; z += zStep) {
      const idx = Math.round((z + hd) / zStep)
      const h = wallH - 1 + (idx % 3) * 1.6
      const isRoad = (s < 0 ? openW : openE) && Math.abs(z) < 5.5
      if (isRoad) {
        if (Math.abs(z) < 4) {
          b('shale', sx - s * 1.2, 11.6, 0, 5.2, 4.2, 13.8)
          b('gneiss', sx - s * .6, 15.8, 0, 6.2, 4.8, 15.6)
          b('web', sx - s * 3.4, 9.4, 0, .88, .66, 12.2)
          b('quartz', sx - s * 3.9, 10.9, 0, .36, .88, 2.6)
          for (const a of sides) {
            b('shale', sx - s * 1.6, 4.9, a * 6.2, 4.4, 9.8, 2.4)
            b('web', sx - s * 3.4, 4.8, a * 5.0, .72, 9.6, .62)
          }
        }
      } else {
        c(idx % 2 ? 'shale' : 'gneiss', sx, h * .46 - 3, z, 3.4, 4.9, h + 6, 6)
        b('shale', sx + s * 2.2, h * .44, z, 4.2, h * .9, zStep + .8)
        b(idx % 2 ? 'vein' : 'quartz', sx - s * 3.1, h * .48, z, .48, h * .4, .65, idx % 2 ? .15 : -.15)
      }
      // 东西洞顶侧翼穹肋、暗岩顶盖与内嵌辉光矿脉（南端最后 6 米收高避开主视口）
      if (z <= hd - 6) {
        const sideJitter = (idx % 3 - 1) * .8
        b('shale', s * (hw + 1.0), wallH - 1.4 + sideJitter * .3, z, 9.6, 2.4, 2.4, 0, 0, -s * .36)
        b('web', s * (hw + .8), wallH - 2.5 + sideJitter * .3, z, 10.0, .72, .7, 0, 0, -s * .36)
        if (z < hd - 8) {
          b(idx % 2 ? 'shale' : 'gneiss', s * (hw + 1.3), wallH + .35 + sideJitter * .4, z + zStep * .5, 9.4, 2.0, zStep + .6, 0, 0, -s * .34)
          b(dark ? 'vein' : 'quartz', s * (hw - .4), wallH - .95 + sideJitter * .3, z + zStep * .5, 4.2, .38, zStep - 4.4, 0, 0, -s * .36)
        }
        const stH = 5.4 + (idx % 3) * 1.4
        c(idx % 2 ? 'gneiss' : 'shale', s * (hw - 1.4), wallH - 2.2 - stH * .42, z + 1.2, 1.42, .16, stH, 6)
      }
    }
  }

  // 3. 南缘深渊栏杆与角落低岩墩（高度控制在 2.2m 以内，确保俯瞰镜头通透无遮挡）
  if (southRail) {
    for (const s of sides) {
      const segW = openS ? hw - 5.5 : hw
      const cx = openS ? s * (5.5 + segW / 2) : s * (hw / 2)
      b('shale', cx, -.35, hd + .6, segW, 1.4, 1.4)
      b('web', cx, .45, hd - .18, segW, .22, .26)
      b('bell', cx, 1.15, hd - .18, segW, .12, .16)
      for (let u = -segW / 2 + 2; u <= segW / 2 - 2; u += 4.5) {
        b('steel', cx + u, .75, hd - .18, .14, .82, .14)
      }
      // 东西南角大岩墩（勾勒洞窟围合感，远离建筑正面）
      c('shale', s * (hw + 3.2), 1.8, hd + 3.4, 3.2, 4.6, 13.5, 6)
      b('vein', s * (hw + .8), 2.4, hd + 1.8, .55, 5.2, .55)
    }
  }
}

// 地下矿区小型货摊/热茶亭点缀（放在最外侧空隙，零增绘制调用）
function cavernStall(g, x, z, awningMat = 'warning') {
  const { b, fine } = g
  b('pitwood', x, .52, z, 3.2, 1.04, 1.55)
  b('bell', x, 1.08, z, 3.38, .1, 1.72)
  for (const sx of sides) for (const sz of sides) {
    b('web', x + sx * 1.48, 1.38, z + sz * .68, .14, 2.76, .14)
  }
  b(awningMat, x, 2.78, z, 3.6, .18, 2.2, .14)
  b('flame', x, 2.38, z + .72, .32, .36, .32)
  if (fine) prop(g, awningMat === 'warning' ? 'oreCrate' : 'kegTap', x + 2.2, 0, z, .92)
}

function seam(g, x, z, height) {
  for (let i = 0; i < 6; i++) {
    const y = height * (.6 + .32 * Math.sin(8 * i))
    g.c(i % 2 ? 'shale' : 'gneiss', x + i * 1.5, y / 2, z, 1.66, 2.53, y, 6)
    g.c('vein', x + i * 1.5, y * .54, z + 1.92, .12, .78, y * .4, 5)
    g.c('gneiss', x + i * 1.5, y - 1, z + 1.35, 1.43, .18, 3 + i * .53, 5)
  }
}

function tiers(g, levels, x, z) {
  const { b, r, fine, lod } = g
  b('shale', x, levels * 3 - 1, z - 2, 31, levels * 6 + 2, 5)
  for (let j = 0; j < levels; j++) {
    const y = j * 6
    b('web', x, y - .2, z + 1.67, 31, .4, 3.61)
    b('steel', x, y + 1, z + 3.32, 31, .12, .14)
    for (let i = -3; i <= 3; i++) {
      const a = x + i * 4.31
      b('coal', a, y + 2.09, z + .53, 2.17, 2.91, .29)
      b((i + j * 3) % 5 ? 'flame' : 'sootGlass', a, y + 2.1, z + .71, 1.65, 2.36, .17)
      b('web', a, y + .45, z + 3.3, .12, 1.1, .14)
      if (lod) {
        b('web', a, y + 2, z + .82, .13, 2.6, .13)
        r('steel', [a, y - 2.9, z + .47], [a, y - .12, z + 3.19], .14)
        if (fine) b('salt', a, y + 3.62, z + .83, 2.53, .26, 1)
      }
    }
    if (j > 0) {
      const a = x + 13 * (j % 2 ? 1 : -1)
      for (const s of sides) b('web', a + s * .56, y - 2.59, z + 3.77, .1, 7.2, .13)
      if (lod) for (let i = 0; i < 15; i++) b('steel', a, y - .4 * i, z + 3.76, 1.12, .08, .1)
    }
  }
}

function river(g, w, z) {
  const { b, c, t, lod } = g
  b('sump', 0, -5.7, z, w + 12, .43, 18)
  for (const s of sides) {
    b('shale', 0, -4.1, z + s * 9, w + 12, 6.5, 2)
    for (let j = -4; j <= 4; j++) c('gneiss', j * 10, -3.3, z + s * 8.53, 1.2, 1.68, 6.46, 7)
  }
  if (lod) for (let i = 0; i < 18; i++) t('oxide', Math.sin(i * 9) * w * .44, -5.48, z + Math.cos(i * 7) * 5, .46 + .24 * Math.cos(i), .026, half)
}

function gallery(g, ctx, count) {
  // S4 停靠点在沿轴检修廊中央。脚下开笼口，当前层由升降平台补齐。
  const active = ctx.at?.y ?? ctx.activeY ?? (ctx.floor ?? 0) * 3
  const stops = ctx.stops ?? Array.from({ length: count }, (_, i) => i * 6)
  const top = stops[stops.length - 1]
  for (const s of sides) for (const a of sides) g.b('steel', s * 1.92, top / 2, a * 3.23, .18, top + .5, .18)
  for (const y of stops) {
    if (!y || (!ctx.showAllFloors && y > active)) continue
    for (const s of sides) {
      g.b('web', s * 7.9, y - .16, 0, 12.2, .32, 6.24)
      g.b('bell', 0, y + .94, s * 3.13, 28, .13, .15)
      for (let i = -6; i <= 6; i++) g.b('steel', 2.27 * i, y + .46, s * 3.13, .085, 1, .09)
      g.b('steel', s * 14, y + .44, 0, .15, .91, 6.18)
      g.r('steel', [s * 1.97, y - 3, -3.16], [s * 9, y - .18, -3.16], .14)
      prop(g, 'pitLamp', s * 12, y + 1, -3.13)
    }
  }
  g.b('steel', 0, active - .14, 0, 3.6, .28, 6.14)
  for (const s of sides) g.b('rivet', 0, active + .022, s * 2.9, 3.5, .043, .19)
}

export const models = {
  // 唯一露天区段：雪山采石碉堡要塞（无溶洞洞顶与钟乳，保留苍茫风雪堡墙与井口卷扬塔）
  'd.surface_fort'(g) {
    const { b, c } = g
    shoulder(g, 96, 44, 'gneiss', 'signal', 'ballastStop')
    // 北/东/西雪崖峭壁与锯齿堡墙，北侧中轴留出地表城门通道
    for (const s of sides) {
      b('shale', s * 27, 2.2, -22.8, 42, 4.4, 2.6)
      b('chalk', s * 27, 4.55, -22.8, 42.4, .42, 2.8)
      for (let j = 0; j < 7; j++) {
        const x = s * (10 + j * 5.8)
        b('gneiss', x, 5.1, -22.8, 2.4, 1.3, 2.2)
        b('chalk', x, 5.88, -22.8, 2.55, .28, 2.35)
        c('shale', x, 5.5 + (j % 3) * 2.2, -28 - (j % 2) * 3, 2.8, 4.6, 13 + (j % 3) * 4, 6)
        b('chalk', x, 11.8 + (j % 3) * 2.2, -28 - (j % 2) * 3, 4.6, .65, 4.6)
      }
      // 东西翼雪岩崖台与高耸井口防风铁架
      for (let j = -2; j <= 2; j++) if (j !== 0 || s < 0) {
        c('gneiss', s * 51.5, 4.6 + Math.abs(j) * 1.4, j * 9, 2.6, 4.2, 11 + Math.abs(j) * 3, 6)
        b('chalk', s * 51.5, 10.1 + Math.abs(j) * 1.4, j * 9, 4.4, .55, 4.4)
      }
      b('web', s * 44, 6.2, -16.5, .45, 12.4, .45)
      b('web', s * 40.5, 6.2, -16.5, .45, 12.4, .45)
      b('bell', s * 42.25, 12.2, -16.5, 4.4, .45, 1.2)
      b('warning', s * 42.25, 9.6, -16.5, 3.6, 1.2, .18)
      // 南侧低矮防风雪矮墙
      b('shale', s * 27, .9, 22.4, 42, 1.8, 1.4)
      b('chalk', s * 27, 1.9, 22.4, 42.2, .3, 1.55)
    }
  },
  'd.lift_plaza'(g, ctx) {
    shoulder(g, 100, 56, 'steel', 'pipeValve', 'counterweight')
    cavernShell(g, 100, 56, { openN: true, openS: true, openE: true, openW: true, wallH: 27 })
    gallery(g, ctx, 14)
    for (const x of [-36, -12, 12, 36]) {
      g.b('steel', x, .016, 0, .2, .04, 56)
      for (const s of sides) prop(g, 'railSwitch', x + s, 0, 5.3)
    }
    for (const s of sides) {
      cavernStall(g, s * 44.5, -5.2, 'oxide')
      cavernStall(g, s * 44.5, 5.2, 'warning')
    }
  },
  // mornhall-survey.png 主检验区段：城心钟场（96×48）
  'd.bell_square'(g) {
    const { b, t, at, fine } = g
    shoulder(g, 96, 48, 'gneiss', 'hoodedBrazier', 'soundCone')
    cavernShell(g, 96, 48, { openN: true, openS: true, openE: true, openW: true, wallH: 25, tieredN: true })
    // 裂钟共鸣广场同心青铜环、放射线与八角石铺台
    b('salt', 0, .012, 0, 14.4, .024, 9.2)
    b('gneiss', 0, .018, 0, 13.4, .024, 8.2)
    for (const rad of [1.85, 2.34, 3.88, 4.24, 5.8, 6.24]) t('bell', 0, .038, 0, rad, .046, half)
    for (let i = 0; i < 16; i++) {
      at(0, 0, 0, () => {
        b('oxide', 0, .036, 3.09, .47, .056, 1.24)
        b('lip', 0, .034, 5.02, .22, .04, 1.38)
      }, i * Math.PI / 8)
    }
    // 广场东西两侧嵌入式窄轨矿车道（避开中央钟纹圆场）
    for (const s of sides) {
      for (const rz of [-3.1, 3.1]) {
        b('steel', s * 28, .032, rz, 39, .05, .14)
        b('steel', s * 28, .032, rz + (rz > 0 ? .72 : -.72), 39, .05, .14)
      }
      // 四角钟场火盆石座 + 声号铜柱（站在道缘，绝不阻挡门口与人行）
      for (const a of sides) {
        const bx = s * 7.8, bz = a * 5.25
        b('gneiss', bx, .34, bz, 1.24, .68, 1.24)
        b('bell', bx, .72, bz, 1.38, .12, 1.38)
        if (fine) prop(g, 'hoodedBrazier', bx, .78, bz, .95)
        else {
          b('web', bx, 1.15, bz, .68, .74, .68)
          b('flame', bx, 1.62, bz, .52, .46, .52)
        }
      }
      // 北侧岩壁背依高耸三层石窗矿台回廊，强化莫恩霍尔“石窗矿台”垂直立体感
      tiers(g, 3, s * 26, -26.5)
      // 东西翼广场热茶/矿石摊点
      cavernStall(g, s * 44, -5.1, 'warning')
      cavernStall(g, s * 44, 5.1, 'felt')
    }
  },
  'd.dome_floor'(g) {
    const { b, t } = g
    shoulder(g, 96, 44, 'gneiss', 'surveyTripod', 'faultModel')
    cavernShell(g, 96, 44, { openN: true, openS: true, openE: true, openW: false, wallH: 26 })
    for (const x of [-38, -23, 14, 31]) seam(g, x, -24, 24)
    for (const rad of [3.2, 5.4, 7.6]) t('quartz', 0, .032, 0, rad, .048, half)
    b('salt', 0, .014, 0, 16, .024, 7.2)
    for (const s of sides) cavernStall(g, s * 43.5, 5.1, 'felt')
  },
  'd.guard_barracks'(g) {
    shoulder(g, 104, 52, 'shale', 'ballastStop', 'signal')
    cavernShell(g, 104, 52, { openN: false, openS: true, openE: true, openW: false, wallH: 24, tieredN: true })
    for (const s of sides) {
      tiers(g, 2, s * 26, -28.5)
      for (let i = 0; i < 4; i++) prop(g, 'bunkChest', s * (8 + i * 2.2), 0, 6.2)
      cavernStall(g, s * 46, -5.2, 'warning')
    }
  },
  'd.ore_market'(g) {
    shoulder(g, 96, 44, 'salt', 'oreTruck', 'assayScales')
    cavernShell(g, 96, 44, { openN: true, openS: true, openE: true, openW: true, wallH: 24 })
    for (const s of sides) {
      for (let i = 0; i < 4; i++) prop(g, 'oreCrate', s * (7.5 + i * 2.1), 0, -5.7, 1.18)
      cavernStall(g, s * 43.5, -5.2, 'warning')
      cavernStall(g, s * 43.5, 5.2, 'felt')
      cavernStall(g, s * 24, 5.3, 'oxide')
    }
  },
  'd.miners_quarter'(g) {
    shoulder(g, 100, 56, 'pitwood', 'minersPick', 'drillBit')
    cavernShell(g, 100, 56, { openN: true, openS: false, openE: false, openW: true, wallH: 25, tieredN: true })
    for (const x of [-30, 30]) tiers(g, 3, x, -30.5)
    for (const s of sides) cavernStall(g, s * 45, 5.4, 'warning')
  },
  'd.axis_chapter'(g) {
    shoulder(g, 96, 48, 'web', 'axisMark', 'drillRig')
    cavernShell(g, 96, 48, { openN: true, openS: true, openE: false, openW: true, wallH: 25, tieredN: true })
    for (const s of sides) {
      g.b('oxide', s * 24, .22, 5.35, 38, .44, .46)
      g.b('oxide', s * 24, .22, -5.35, 38, .44, .46)
      prop(g, 'gauge', s * 27, .36, 5.58)
      tiers(g, 3, s * 25, -26.5)
    }
  },
  'd.stone_tiers'(g, ctx) {
    gallery(g, ctx, 10)
    shoulder(g, 96, 44, 'gneiss', 'pitLamp', 'lunchPail')
    cavernShell(g, 96, 44, { openN: true, openS: true, openE: true, openW: true, wallH: 26, tieredN: true })
    for (const x of [-26, 26]) tiers(g, 10, x, -25)
  },
  'd.iron_galleries'(g, ctx) {
    gallery(g, ctx, 8)
    shoulder(g, 104, 52, 'web', 'axisMark', 'cableReel')
    cavernShell(g, 104, 52, { openN: false, openS: true, openE: true, openW: true, wallH: 26, tieredN: true })
    for (const s of sides) {
      tiers(g, 8, s * 27, -29)
      g.at(s * 26, 0, 23, () => truss(g, 44))
    }
  },
  'd.upper_tier'(g, ctx) {
    gallery(g, ctx, 2)
    shoulder(g, 96, 44, 'salt', 'brokenToken', 'pitLamp')
    // 穹下上层最贴近发光白穹，顶拱更低、无源光带更密
    cavernShell(g, 96, 44, { openN: false, openS: true, openE: false, openW: true, wallH: 21 })
    for (const x of [-38, -21, 12, 30]) seam(g, x, -25, 21)
  },
  'd.central_station'(g) {
    shoulder(g, 100, 56, 'steel', 'signal', 'railSwitch')
    cavernShell(g, 100, 56, { openN: true, openS: false, openE: true, openW: true, wallH: 25 })
    rails(g, 100, 0)
    for (const s of sides) {
      prop(g, 'routeChart', s * 38, 0, -5.2, 1.37)
      prop(g, 'punchClock', s * 38, 0, 5.2)
      cavernStall(g, s * 45, -5.3, 'oxide')
    }
  },
  'd.rail_bridge'(g) {
    river(g, 96, 0)
    truss(g, 96)
    cavernShell(g, 96, 48, { openN: true, openS: false, openE: true, openW: true, wallH: 24, southRail: false })
    for (const x of [-32, 32]) prop(g, 'signal', x, 0, 3)
  },
  'd.black_road_gate'(g) {
    shoulder(g, 96, 44, 'coal', 'brokenToken', 'hoodedBrazier')
    cavernShell(g, 96, 44, { openN: false, openS: false, openE: true, openW: true, wallH: 22, dark: true })
    g.at(-30, 0, 0, () => arch(g), half)
    for (const s of sides) g.at(-47, 0, s * 9, () => seam(g, 0, 0, 18), -s * half)
  },
  'd.dark_river'(g) {
    shoulder(g, 104, 52, 'pitwood', 'kegTap', 'cableReel')
    cavernShell(g, 104, 52, { openN: true, openS: false, openE: false, openW: true, wallH: 24, dark: true, southRail: false })
    river(g, 104, 28)
    for (const x of [-38, 0, 38]) {
      g.b('pitwood', x, -.26, 26, 7.2, .49, 15)
      for (const s of sides) g.c('web', x + s * 3.1, -2.5, 33, .37, .43, 7, 8)
    }
    for (const s of sides) cavernStall(g, s * 45.5, 5.2, 'oxide')
  }
}
export function build(k, ctx) { return buildModel(models, k, ctx) }
