// Soul Paradise v4 全局尺度常数（01 册 §0）
// H = 1.8 m 为全案唯一尺度单位（J1 以 sprites.js inkBounds 复核，只改此常量）

export const UNIT_H = 1.8

export const SCALE = Object.freeze({
  H: UNIT_H,
  mainStreetMin: 4.2,
  mainStreetMax: 8.1,
  laneMin: 1.5,
  laneMax: 4.5,
  minBandGap: 0.45,
  maxStairBandGap: 6.0,
  maxDistrictSpan: 64.0,
  maxBlankRun: 15.0,
  doorOutsideMin: 0.9,
  doorOutsideMax: 1.4,
  riserMin: 0.15,
  riserMax: 0.18,
  treadMin: 0.28,
  treadMax: 0.34,
  treadDefault: 0.30,
  maxFlightSteps: 16,
  minLandingDepth: 1.2,
  maxWalkSlope: 1 / 8,
  maxCartSlope: 1 / 10,
  walkLayerTolerance: 0.6,
  endpointTolerance: 0.05,
  maxInteriorArea: 560,
  minInteriorPassage: 0.9,
  minStairHeadroom: 2.2,
  maxArcSampleStep: 0.5,
})
