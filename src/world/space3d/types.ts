// Soul Paradise v4 统一空间契约（纯类型，无 DOM / fs，兼容 st/engine/build.mjs）
// 依据 design-spec/01-spatial-architecture-and-contracts.md §2, §6 与 04 册 §2.1

export type V2 = { x: number; z: number }
export type V3 = { x: number; y: number; z: number }
export type Ring = V2[] // CCW，首尾不重复，局部坐标（街区原点 = DistrictLayout.origin）

// ── 平面高程 ──
export type Elevation =
  | { kind: 'flat'; y: number }
  | { kind: 'plane'; y0: number; gx: number; gz: number } // y = y0 + gx*x + gz*z
  | { kind: 'samples'; grid: number; ys: Float32Array | number[]; origin?: V2; cols?: number; rows?: number }

export type SurfaceKind =
  | 'street' | 'lane' | 'plaza' | 'terrace' | 'landing' | 'bridge_deck' | 'quay' | 'yard'
  | 'boardwalk' | 'catwalk' | 'tree_deck' | 'roof_walk' | 'platform' | 'pit' | 'interior_floor' | 'mezzanine'

export type EdgeTreatment =
  | { kind: 'open' }
  | { kind: 'wall'; height: number }
  | { kind: 'retain'; drop: number; style: string }
  | { kind: 'rail'; style: string }
  | { kind: 'water'; drop: number }
  | { kind: 'skirt'; drop: number; style: string }
  | { kind: 'void' }

export interface Surface {
  id: string                  // `${districtId}.s.${slug}`，稳定
  kind: SurfaceKind
  layer: number               // 同一 xz 叠层序号：0 最低；桥上桥下各自独立 layer
  outline: Ring
  holes: Ring[]               // 梯井、天井、挑空、树干、柱基
  elevation: Elevation
  material: string            // 纹理键（现有 77 组或 05 册新增）
  edge: EdgeTreatment[]       // 与 outline 每条边一一对应
  ceiling?: number            // 净空上限（绝对 y），桥下/拱腹/室内必填
  owner?: string              // 属于某建筑的门前平台、院子
}

// ── 连接件（区内与跨区通用）──
export type ConnectionKind =
  | 'straight' | 'arc' | 'fan' | 'dogleg' | 'switchback' | 'spiral' | 'ramp' | 'ladder'
  | 'lift' | 'winch' | 'cable' | 'zipline' | 'ferry' | 'rail' | 'bridge' | 'tunnel' | 'quaystep'

export interface Connection {
  id: string                  // `${districtId}.c.${slug}` 或 `${cityId}.road.${from}~${to}`
  kind: ConnectionKind
  from: { surface: string; at: V3 }
  to: { surface: string; at: V3 }
  centerline: V3[]            // 折线/弧线采样，端点 = from.at / to.at；弧阶间距 ≤ 0.5 m
  width: number               // 净宽（不含扶手）
  steps?: { riser: number; tread: number; anchors: V3[] }
  landings?: { at: V3; size: V2 }[]
  oneWay?: boolean            // 仅 zipline；其余必须双向
  machine?: { kind: 'cage' | 'winch' | 'cable' | 'ferry' | 'rail'; stops: number[]; hookId?: string }
  clearance: number           // 头顶净空
  under?: string[]            // 从其下穿过的 surface id（桥下穿）
}

// ── 地块（取代 doors.ts 八槽与 registry.ts z=±3 空带）──
export interface Lot {
  owner: string               // building / property ID；非可进街屋用 `${districtId}.infill.${slug}`
  streetWall?: string         // 同一段连续门面共用，转角或被通路隔开时另起一段
  footprint: Ring             // 局部轮廓，允许非矩形
  base: { y: number; plinth: number }
  yaw: number                 // 任意角（弧度），正面 = 局部 +Z
  stories: number
  roof: string                // roofModule 族变体
  facade: { edge: number; bays: string[] }
  door?: {
    threshold: V3
    outside: V3
    facing: number
    surface: string
    room: string
  }
  extraDoors?: { threshold: V3; outside: V3; surface: string; to: string }[]
  hookId: string
  subHooks?: { hookId: string; at: V3; yaw: number }[]
  service?: boolean
  workface?: { at: V3; front: V3 }[]
}

// ── 街区与城 ──
export interface DistrictBackdrop {
  kind: 'skyline' | 'cliff' | 'water' | 'canopy' | 'cavern'
  ring: Ring
  height: number
  style: string
}

export interface DistrictFraming {
  kind: string
  at: V3
  yaw: number
  asset: string
  bridgeSupport?: string    // 所属桥面或栈道的 ID，退让时一并隐藏
  footprint?: Ring           // 与主街相接的地标基座，仅供大图投影
}

export interface DistrictView {
  id: string
  at: V3
  angle: number
  note: string
}

export interface DistrictGate {
  gateId: string
  at: V3
  surface: string
  facing: number
}

export interface SettlementTerrain {
  form: string
  material: string
  centres: V3[]               // 各街面上的标高采样点，按 surfaces 的顺序排列
  basin: number | null
  phase: number
  yaw: number
  flip: number
  boundary: Ring
  channels: Ring[]
  exits: V3[][]
  openSky: true
  slope?: {
    main: string[]
    cliff: string
    foot: string
    zones?: { ring: Ring; material: string }[]
  }
}

export interface DistrictLayout {
  id: string
  origin: V3                  // 世界坐标中心（x, datum y, z）
  terrain?: SettlementTerrain
  bands: number[]             // 相对 datum 的标高带，首项恒为 0
  surfaces: Surface[]
  connections: Connection[]
  lots: Lot[]
  backdrop: DistrictBackdrop[]
  framing: DistrictFraming[]
  spawn: { at: V3; surface: string; facing: number }
  views: DistrictView[]
  gates: DistrictGate[]
  fingerprint?: string
}

export interface LegacyMap {
  doors: Record<string, { v3: V3; v4: V3; surface: string }>
  anchors: Record<string, { v3: V3; v4: { surface: string; at: V3 } | { connection: string; t: number } }>
}

export interface CityOverviewV4 {
  outline: Record<string, Ring>
  roads: { id: string; poly: V2[]; layers: [number, number] }[]
  labels: Record<string, V2>
}

export interface CityLayoutV4 {
  cityId: string
  layoutVersion: 4
  topology: string
  districts: Record<string, DistrictLayout>
  roads: Connection[]
  overview: CityOverviewV4
  civilization?: Ring         // 城界多边形（01 册 §6.5）
  legacy: LegacyMap
}

// ── 编译输出（唯一真相）──
export interface NavNode {
  id: string
  at: V3
  surface: string
  layer: number
}

export interface NavEdge {
  a: string
  b: string
  cost: number
  via?: string
}

export interface DistrictSpace {
  layout: DistrictLayout
  nav: { nodes: NavNode[]; edges: NavEdge[] }
  walk: (p: V3, layerHint?: number) => { surface: string; y: number } | null
  pick: (rayOrigin: V3, dir: V3) => { surface: string; at: V3 } | null
  occupied: (at: V3, r: number, layerHint?: number) => boolean
  bounds: { min: V3; max: V3 }
}

export interface CompiledCityV4 {
  cityId: string
  layoutVersion: 4
  layout: CityLayoutV4
  districts: Record<string, DistrictSpace>
  roads: Connection[]
  fingerprint: string
}

// ── 室内 v4 ──
export interface InteriorSlab {
  id: string
  floor: number
  y: number
  outline: Ring
  holes: Ring[]
  kind: 'floor' | 'mezzanine' | 'stage' | 'pit' | 'landing'
}

export interface InteriorCluster {
  id: string
  kind: string
  asset: string
  at: V3
  yaw: number
  solid: Ring
  workface?: { at: V3; front: V3 }
  decor: string[]
}

export interface InteriorPlanV4 {
  id: string
  owner: string
  archetype: string
  family?: string
  size: [number, number]
  slabs: InteriorSlab[]
  voids: { ring: Ring; from: number; to: number }[]
  rooms: { id: string; name: string; slab: string; outline: Ring; use: string }[]
  openings: { a: string; b: string; at: V3; width: number; kind: 'door' | 'arch' | 'screen' | 'curtain' }[]
  stairs: Connection[]
  door: { inside: V3; facing: number; wall: 'S' | 'E' | 'W' | 'N'; offset: number }
  clusters: InteriorCluster[]
  framing: { asset: string; at: V3 }[]
  camera: { fill: [number, number]; focus: V3 }
  fingerprint?: string
}

// ── 野地语义节点（04 册 §2.1）──
export type WildNodeRole =
  | 'entry' | 'branch' | 'water' | 'crossing' | 'climb' | 'vista' | 'summit' | 'refuge' | 'return' | 'landmark'

export interface WildSemantic {
  main: string[]
  roles: Record<string, WildNodeRole>
  legacy: { entry: string; fork: string; creek?: string; bank?: string; ridge?: string; peak: string; summit: string }
  bridges: { node: string; over: 'water' | 'gap' | 'track' }[]
  dungeon?: { boss: string; down: string }
}

// ── 三尺度去重指纹（01 册 §5 / 04 册 §3）──
export interface SpaceFingerprint {
  macroHash: string           // A 尺度：大图拓扑归一哈希
  turning: number[]           // B 尺度：32 维 turning-function
  doorHist: number[]          // B 尺度：8 桶门朝向直方图
  bandDiffs: number[]         // B 尺度：标高带差序列
  routeSentence?: string      // C 尺度：语义动作串
}
