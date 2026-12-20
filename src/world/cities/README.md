# S4 城市蓝图交付与统一验收入口

当前为开发期。这里记录的是蓝图数量、几何口径和联验步骤，未启动项目、编译、运行用例或拍图。主卡与实机验收由 V1 统一执行。

## 预装城

| 聚落 | 世界书 uid | 区段 | 主层 | 双向路 | 规划屏 | 建筑 | 精装 | 简装 | 外观 | 房产 | 具名居民 | 城规 | 挂点 |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 奥尔登 | 46–48 | 15 | 1 | 21 | 60 | 31 | 15 | 14 | 2 | 5 | 100 | 3 | 89 |
| 阿什港 | 49–51 | 15 | 3 | 21 | 60 | 28 | 13 | 13 | 2 | 5 | 100 | 3 | 79 |
| 维尔克 | 52–54 | 15 | 6 | 19 | 60 | 25 | 12 | 11 | 2 | 4 | 100 | 3 | 71 |
| 卡尔莫 | 55–57 | 15 | 3 | 20 | 60 | 26 | 15 | 9 | 2 | 4 | 100 | 3 | 73 |
| 西尔瓦恩 | 58–60 | 15 | 5 | 21 | 60 | 25 | 12 | 13 | 0 | 4 | 100 | 3 | 73 |
| 布莱克韦尔 | 61–63 | 16 | 9 | 16 | 64 | 27 | 14 | 11 | 2 | 4 | 100 | 3 | 85 |
| 莫恩霍尔 | 64–66 | 15 | 14 | 21 | 60 | 26 | 12 | 10 | 4 | 4 | 100 | 3 | 71 |
| 宵见 | 67–69 | 15 | 5 | 19 | 60 | 26 | 12 | 10 | 4 | 4 | 100 | 3 | 73 |
| 合计 | 46–69 | 121 | — | 158 | 484 | 214 | 105 | 91 | 18 | 34 | 800 | 24 | 614 |

- 建筑列不含房产。所有房产带独立精装主内景。地下室与夹层属于同一间，挂点仍用 `.i.main`。地契、课表与赌局用相同门牌。新增店铺排到存量房产之后，保持旧门位置。
- 主层按总纲 4.5 统计。烬炉另有外坡 L3，雾桥另有拱腹及水面 L−1 / L−2，沉钟地下主城 L0–13，地表堡垒在 300 米，站台和暗河在负层。栖枝货栈至林底高差 50 米。停靠层看 `district.stops` 的米制高度。
- 屏数按 #510 主轴净跨度估算，每屏取 22 米，逐段取整。区段水平跨度 88–104 米，主路不被房屋切断。东桥中间 32 米收窄为 6 米宽，x>0 即永夜。实机视宽、净跨、模型碰撞及穿模仍需统一核验。
- 世界书 0、5、6、10、13–21、28–34 与 46–69 对应聚落边界、房租、开拓、交通、组织与种族。自治领以自治城邦记账，未另造跨城统一王权。国家、首都、语感、币种、候选城市与模型模块路径均可扩充。
- 生成聚落有前哨 1–3 区、营地村 3–5 区、镇 5–9 区和小城 9–14 区。8 个文化表、52 个建筑原型、24 个地方危机、直街/十字/环形/坡道/水网/高架 6 种街网。最小聚落也有房屋、旅舍、饮食、教学、赌桌、契据、招工与邮务。危机所需设施随地块一起规划，未处理时于期限后产生 15% 物价涨幅，解决后恢复。

## 接线

1. 从 `index.ts` 导入。读取 `manifest.json` 逐城装入 `defaultS4Pack`。先 `registerS4(reg)` 后 `registerS3(reg)`，扩展包后置。每档行动和投影前由 J1 调用 `withApprenticeships(withSettlements(state, reg))`，避免把程序生成城市加入其他存档。新增主城可直接用扩展包 `cities` 或新建 JSON 并登记清单。手排蓝图给出区段中心、宽深与双向 roads。只满足基础 CityBlueprint 的扩展包有通用网格回退。
2. 新档 `starts(reg)` 提供可选城市，再提交 `{op:'city',action:'start',city}`。所有域方法使用 `state.v2` 本身，绝对段以当地钟偏移前的半小时计。行动经 `resolveS4(state,reg,op,{rev,tick,seed})`，成功才替换状态。在 S2 交通、危机、开拓和 S3 耗时处理后用 `advanceS4(state,reg,tick,seed)` 取返回状态。S2 到站写入的 where 将定位到真实门牌。合并 `projectS4` 的 where、present、time 后，再叠加各域的 lore、临时观察、同行者和开拓覆盖。
3. 传给 J2 的数据由 `projectCityScene(state,reg)` 和 `s4Menu(state,reg)` 提供。菜单元素为 label、op、可选 fields。区段 center 是世界原点，at / path / doors / children / gates / roads 为区段局部米制点，转区路径换算到目标段局部坐标。previousPath 在前一个坐标系内播放。门内另起原点，楼层和地库用 floor，装饰要读 room.slots 与 furniture。神术和语感从同一位置投影。场景为空时用原生野地流程。
4. 区段主挂点为 landmarkModel。门槛取 doors[].at，模型局部 +Z 朝外，绕 Y 转 yaw。九桥仅画当前 span，父件供全景。四闸按 children[] 分向放置。电车站台与轨车子件同放。给模型传 at、floor、localHour、localMinuteOfDay、heatOn、cableRunning、tramRunning、beaconOn、tags、stops 和门牌。无专属模型的生成建筑按 shellKit 取底座，增建地块和生成聚落不得请求不存在的专属资产。
5. `go` 按相邻 district，`walk` 按同层整数 x/z，`enter` 按 building，`stairs` 按相邻 floor，`exit` 原门返回，`stop` 按停靠索引 floor。城门 `cross` 按 gate。J1 需将其与 prepareDestination / releaseScene 成对提交，野地实际落点写回 where.zone、wild.stakeId 和 anchored。J1 在 scene-transition.ts 将 buildWilderness 的导入转向 map.ts 的 buildS4Wilderness，继续执行原有事实回填、校验、插灯与释放。在野地执行 discover、visit、depart 或 return。废城用 S2 的 frontier 三步，where.settlement 为同一个 gen.s 编号。新街和新铺用 expand / shop 提案，保存增量至 cities.changes。

## V1 统一复验路线

正文的 `move.to` 走 `resolveCityMove` 或直接交给 `resolveS4`。两者均按门牌还原完整路径，途中任一段失败即回退。动作清单 `s4Ops` 包含 city 和 move。结构化 explore.place 提案中，新增街区用 kind=street、name、side，店铺用 name、template=proto.*，寻找聚落用 scale、layout、ruined。原有家具式提案及 annex 仍走原 planning 和 annex。野地按实际场景向 where.tags 提供 `field.<sceneId>` 可区分不同支路的发现地点。场景号缺省时按插灯编号或来路城门存档。

- 对注册表每城读取 `cityHooks(city)` 与 C 组 hooks.json 做双向差集，检查 shell、房产、显式子件。用 `validateAtlas` 后遍历所有 street 双向、门前、室内各 zones.front、楼梯、住宅槽位和地库。外墙、楼板、楼梯低净高和操作面由本地规则约束，模型的独立小道具需实机检查。验证 S2 的站点、S3 的地契和教学赌局均能从所在街面到达。
- 奥尔登看正午中殿与东门搬迁前后。灰港同镜跨桥心，查灯塔闭港与真实船期。日井用当地 11、13、22 时和停暖夜。烬炉试射后查装弹，比较暗巷与上城通缉。栖枝从货栈乘绞盘下到林底，查主动照明、观察者与暗角。雾桥走九桥和红绒地下层，核 15 时气灯。沉钟核无源昼夜、三井、警报和检修层。宵见核电车、借伞、呼名、越界与换城撤回语感。
- 多种子依次看正常聚落、废弃聚落、常住交接前后、危机处置、住宅、学徒和小赌局。确认扩街和添店不会移动存量门牌。入口至首个坡顶测 #510 净跨，比较插灯与未插灯重访，携带原账目和未完成委托。

## 预装挂点清单

### 奥尔登 · 金穗

#### 区段（15）

```text
mdl.alden.d.cathedral_square
mdl.alden.d.inner_cobble
mdl.alden.d.bread_street
mdl.alden.d.manor_hill
mdl.alden.d.notary_lane
mdl.alden.d.cross_market
mdl.alden.d.academy_close
mdl.alden.d.canteen_row
mdl.alden.d.brick_dorms
mdl.alden.d.flour_works
mdl.alden.d.mill_ring
mdl.alden.d.wheat_belt
mdl.alden.d.rail_yard
mdl.alden.d.east_old_station
mdl.alden.d.hunters_gate
```

#### 建筑（31）

```text
mdl.alden.cathedral
mdl.alden.grand_sundial
mdl.alden.forbidden_vault
mdl.alden.inquisition_office
mdl.alden.solar_academy
mdl.alden.literacy_hall
mdl.alden.church_canteen
mdl.alden.long_table
mdl.alden.mercy_hospital
mdl.alden.notary_house
mdl.alden.counting_house
mdl.alden.manor_council
mdl.alden.goldleaf_cafe
mdl.alden.oldrecipe_patisserie
mdl.alden.sheaf_tavern
mdl.alden.wheatlamp_inn
mdl.alden.wheat_morning_press
mdl.alden.post_office
mdl.alden.rail_station
mdl.alden.old_station
mdl.alden.hunters_guild
mdl.alden.gate_armory
mdl.alden.lamp_chandler
mdl.alden.great_windmill
mdl.alden.steam_flourmill
mdl.alden.harvest_lottery
mdl.alden.manor_card_room
mdl.alden.harvest_stage
mdl.alden.public_bath
mdl.alden.silk_tailor
mdl.alden.iron_gates
```

#### 房产（5）

```text
mdl.alden.p.dorm_bunk
mdl.alden.p.brick_flat
mdl.alden.p.mill_cottage
mdl.alden.p.bread_rowhouse
mdl.alden.p.manor_house
```

#### 显式子件（4）

```text
mdl.alden.iron_gates.north
mdl.alden.iron_gates.east
mdl.alden.iron_gates.south
mdl.alden.iron_gates.west
```

#### 可进入房间（34）

```text
mdl.alden.cathedral.i.main
mdl.alden.forbidden_vault.i.main
mdl.alden.inquisition_office.i.main
mdl.alden.solar_academy.i.main
mdl.alden.literacy_hall.i.main
mdl.alden.church_canteen.i.main
mdl.alden.long_table.i.main
mdl.alden.mercy_hospital.i.main
mdl.alden.notary_house.i.main
mdl.alden.counting_house.i.main
mdl.alden.manor_council.i.main
mdl.alden.goldleaf_cafe.i.main
mdl.alden.oldrecipe_patisserie.i.main
mdl.alden.sheaf_tavern.i.main
mdl.alden.wheatlamp_inn.i.main
mdl.alden.wheat_morning_press.i.main
mdl.alden.post_office.i.main
mdl.alden.rail_station.i.main
mdl.alden.old_station.i.main
mdl.alden.hunters_guild.i.main
mdl.alden.gate_armory.i.main
mdl.alden.lamp_chandler.i.main
mdl.alden.great_windmill.i.main
mdl.alden.steam_flourmill.i.main
mdl.alden.harvest_lottery.i.main
mdl.alden.manor_card_room.i.main
mdl.alden.harvest_stage.i.main
mdl.alden.public_bath.i.main
mdl.alden.silk_tailor.i.main
mdl.alden.p.dorm_bunk.i.main
mdl.alden.p.brick_flat.i.main
mdl.alden.p.mill_cottage.i.main
mdl.alden.p.bread_rowhouse.i.main
mdl.alden.p.manor_house.i.main
```

### 阿什港 · 灰港

#### 区段（15）

```text
mdl.ashport.d.east_bridge
mdl.ashport.d.bridge_west
mdl.ashport.d.lighthouse_cliff
mdl.ashport.d.cliff_stairs
mdl.ashport.d.customs_row
mdl.ashport.d.merchant_terrace
mdl.ashport.d.dry_docks
mdl.ashport.d.shipyard
mdl.ashport.d.fish_market
mdl.ashport.d.sailors_row
mdl.ashport.d.warehouses
mdl.ashport.d.breakwater
mdl.ashport.d.bilge_slums
mdl.ashport.d.parish_slope
mdl.ashport.d.salvage_beach
```

#### 建筑（28）

```text
mdl.ashport.great_lighthouse
mdl.ashport.lighthouse_furnace
mdl.ashport.east_bridge
mdl.ashport.bridge_canteen
mdl.ashport.customs_tower
mdl.ashport.chart_vault
mdl.ashport.merchant_council
mdl.ashport.drydock_one
mdl.ashport.gear_shipworks
mdl.ashport.fish_hall
mdl.ashport.anchor_tavern
mdl.ashport.voyage_exchange
mdl.ashport.bilge_dice
mdl.ashport.notary_quay
mdl.ashport.quay_appraiser
mdl.ashport.smugglers_cove
mdl.ashport.blind_tide_hold
mdl.ashport.salvage_divers
mdl.ashport.navigation_school
mdl.ashport.tidewatch_inn
mdl.ashport.tide_press
mdl.ashport.post_office
mdl.ashport.parish_church
mdl.ashport.watch_house
mdl.ashport.harbor_arms
mdl.ashport.brine_bath
mdl.ashport.shanty_hall
mdl.ashport.pier_ironship
```

#### 房产（5）

```text
mdl.ashport.p.net_loft
mdl.ashport.p.houseboat
mdl.ashport.p.cliff_cottage
mdl.ashport.p.quay_rowhouse
mdl.ashport.p.merchant_villa
```

#### 可进入房间（31）

```text
mdl.ashport.great_lighthouse.i.main
mdl.ashport.lighthouse_furnace.i.main
mdl.ashport.bridge_canteen.i.main
mdl.ashport.customs_tower.i.main
mdl.ashport.chart_vault.i.main
mdl.ashport.merchant_council.i.main
mdl.ashport.drydock_one.i.main
mdl.ashport.gear_shipworks.i.main
mdl.ashport.fish_hall.i.main
mdl.ashport.anchor_tavern.i.main
mdl.ashport.voyage_exchange.i.main
mdl.ashport.bilge_dice.i.main
mdl.ashport.notary_quay.i.main
mdl.ashport.quay_appraiser.i.main
mdl.ashport.smugglers_cove.i.main
mdl.ashport.blind_tide_hold.i.main
mdl.ashport.salvage_divers.i.main
mdl.ashport.navigation_school.i.main
mdl.ashport.tidewatch_inn.i.main
mdl.ashport.tide_press.i.main
mdl.ashport.post_office.i.main
mdl.ashport.parish_church.i.main
mdl.ashport.watch_house.i.main
mdl.ashport.harbor_arms.i.main
mdl.ashport.brine_bath.i.main
mdl.ashport.shanty_hall.i.main
mdl.ashport.p.net_loft.i.main
mdl.ashport.p.houseboat.i.main
mdl.ashport.p.cliff_cottage.i.main
mdl.ashport.p.quay_rowhouse.i.main
mdl.ashport.p.merchant_villa.i.main
```

### 维尔克 · 日井

#### 区段（15）

```text
mdl.velk.d.well_floor
mdl.velk.d.mainshaft
mdl.velk.d.lower_timber
mdl.velk.d.boiler_ward
mdl.velk.d.mine_gate
mdl.velk.d.middle_ring
mdl.velk.d.ring_market
mdl.velk.d.workshop_ledges
mdl.velk.d.iron_galleries
mdl.velk.d.upper_terraces
mdl.velk.d.parish_ice
mdl.velk.d.committee_ledge
mdl.velk.d.cable_station
mdl.velk.d.rope_platform
mdl.velk.d.well_rim
```

#### 建筑（25）

```text
mdl.velk.central_furnace
mdl.velk.sunbench_ring
mdl.velk.heat_committee
mdl.velk.boiler_union
mdl.velk.whitefire_parish
mdl.velk.bell_niche
mdl.velk.cable_station
mdl.velk.iron_gallery_bridge
mdl.velk.mirror_works
mdl.velk.cloak_tailor
mdl.velk.smokehouse
mdl.velk.ration_hall
mdl.velk.long_table
mdl.velk.hunters_cache
mdl.velk.steam_sauna
mdl.velk.furnace_school
mdl.velk.heat_ticket_den
mdl.velk.frostlamp_inn
mdl.velk.heatpipe_press
mdl.velk.post_relay
mdl.velk.ice_clinic
mdl.velk.snow_armory
mdl.velk.mine_office
mdl.velk.rim_lookout
mdl.velk.notary_cell
```

#### 房产（4）

```text
mdl.velk.p.timber_bunk
mdl.velk.p.ring_flat
mdl.velk.p.terrace_house
mdl.velk.p.ledge_suite
```

#### 可进入房间（27）

```text
mdl.velk.central_furnace.i.main
mdl.velk.heat_committee.i.main
mdl.velk.boiler_union.i.main
mdl.velk.whitefire_parish.i.main
mdl.velk.bell_niche.i.main
mdl.velk.cable_station.i.main
mdl.velk.mirror_works.i.main
mdl.velk.cloak_tailor.i.main
mdl.velk.smokehouse.i.main
mdl.velk.ration_hall.i.main
mdl.velk.long_table.i.main
mdl.velk.hunters_cache.i.main
mdl.velk.steam_sauna.i.main
mdl.velk.furnace_school.i.main
mdl.velk.heat_ticket_den.i.main
mdl.velk.frostlamp_inn.i.main
mdl.velk.heatpipe_press.i.main
mdl.velk.post_relay.i.main
mdl.velk.ice_clinic.i.main
mdl.velk.snow_armory.i.main
mdl.velk.mine_office.i.main
mdl.velk.rim_lookout.i.main
mdl.velk.notary_cell.i.main
mdl.velk.p.timber_bunk.i.main
mdl.velk.p.ring_flat.i.main
mdl.velk.p.terrace_house.i.main
mdl.velk.p.ledge_suite.i.main
```

### 卡尔莫 · 烬炉

#### 区段（15）

```text
mdl.kalmor.d.basalt_upper
mdl.kalmor.d.axis_precinct
mdl.kalmor.d.seven_works
mdl.kalmor.d.glass_quarter
mdl.kalmor.d.blacksmoke
mdl.kalmor.d.clockwork_row
mdl.kalmor.d.forge_hammers
mdl.kalmor.d.ash_market
mdl.kalmor.d.ore_rails
mdl.kalmor.d.slag_slums
mdl.kalmor.d.doll_alleys
mdl.kalmor.d.proving_grounds
mdl.kalmor.d.geothermal_springs
mdl.kalmor.d.crater_slope
mdl.kalmor.d.lava_gate
```

#### 建筑（26）

```text
mdl.kalmor.axis_cathedral
mdl.kalmor.chimney_trio
mdl.kalmor.glassworks_great
mdl.kalmor.seal_mint
mdl.kalmor.seven_hall
mdl.kalmor.guild_academy
mdl.kalmor.prosthetic_atelier
mdl.kalmor.gun_foundry
mdl.kalmor.lamp_works
mdl.kalmor.proving_range
mdl.kalmor.slagpit_arena
mdl.kalmor.smoke_tavern
mdl.kalmor.darkroom_lets
mdl.kalmor.ash_blackmarket
mdl.kalmor.bigpot_canteen
mdl.kalmor.doll_underground
mdl.kalmor.doll_lab
mdl.kalmor.lava_baths
mdl.kalmor.notary_ember
mdl.kalmor.furnace_press
mdl.kalmor.freight_post
mdl.kalmor.rail_station
mdl.kalmor.ember_inn
mdl.kalmor.ore_office
mdl.kalmor.whiteday_chapel
mdl.kalmor.lava_gate
```

#### 房产（4）

```text
mdl.kalmor.p.slag_shack
mdl.kalmor.p.worker_row
mdl.kalmor.p.artisan_loft
mdl.kalmor.p.basalt_mansion
```

#### 可进入房间（28）

```text
mdl.kalmor.axis_cathedral.i.main
mdl.kalmor.glassworks_great.i.main
mdl.kalmor.seal_mint.i.main
mdl.kalmor.seven_hall.i.main
mdl.kalmor.guild_academy.i.main
mdl.kalmor.prosthetic_atelier.i.main
mdl.kalmor.gun_foundry.i.main
mdl.kalmor.lamp_works.i.main
mdl.kalmor.proving_range.i.main
mdl.kalmor.slagpit_arena.i.main
mdl.kalmor.smoke_tavern.i.main
mdl.kalmor.darkroom_lets.i.main
mdl.kalmor.ash_blackmarket.i.main
mdl.kalmor.bigpot_canteen.i.main
mdl.kalmor.doll_underground.i.main
mdl.kalmor.doll_lab.i.main
mdl.kalmor.lava_baths.i.main
mdl.kalmor.notary_ember.i.main
mdl.kalmor.furnace_press.i.main
mdl.kalmor.freight_post.i.main
mdl.kalmor.rail_station.i.main
mdl.kalmor.ember_inn.i.main
mdl.kalmor.ore_office.i.main
mdl.kalmor.whiteday_chapel.i.main
mdl.kalmor.p.slag_shack.i.main
mdl.kalmor.p.worker_row.i.main
mdl.kalmor.p.artisan_loft.i.main
mdl.kalmor.p.basalt_mansion.i.main
```

### 西尔瓦恩 · 栖枝

#### 区段（15）

```text
mdl.sylvane.d.mire_edge
mdl.sylvane.d.root_quarter
mdl.sylvane.d.whisper_hollows
mdl.sylvane.d.sawmill_clearing
mdl.sylvane.d.winch_station
mdl.sylvane.d.logging_platforms
mdl.sylvane.d.trade_tier
mdl.sylvane.d.rope_tavern_tier
mdl.sylvane.d.hunters_spur
mdl.sylvane.d.zipline_hub
mdl.sylvane.d.distill_tier
mdl.sylvane.d.oath_glade
mdl.sylvane.d.crown_lofts
mdl.sylvane.d.elder_terrace
mdl.sylvane.d.greenhouse_crown
```

#### 建筑（25）

```text
mdl.sylvane.great_greenhouse
mdl.sylvane.elder_hall
mdl.sylvane.merchant_lodge
mdl.sylvane.winch_lift
mdl.sylvane.ropeladder_tavern
mdl.sylvane.distillery
mdl.sylvane.apothecary
mdl.sylvane.herbal_academy
mdl.sylvane.bowyer
mdl.sylvane.steam_sawmill
mdl.sylvane.hollow_oak
mdl.sylvane.whisper_hollow
mdl.sylvane.moth_lodge
mdl.sylvane.root_darkrooms
mdl.sylvane.flower_teahouse
mdl.sylvane.rain_baths
mdl.sylvane.zipline_station
mdl.sylvane.root_blackmarket
mdl.sylvane.branchrest_inn
mdl.sylvane.canopy_letters
mdl.sylvane.light_shrine
mdl.sylvane.notary_branch
mdl.sylvane.archery_wager
mdl.sylvane.caravan_post
mdl.sylvane.mire_watch
```

#### 房产（4）

```text
mdl.sylvane.p.root_hut
mdl.sylvane.p.trade_room
mdl.sylvane.p.canopy_cabin
mdl.sylvane.p.elder_loft
```

#### 可进入房间（29）

```text
mdl.sylvane.great_greenhouse.i.main
mdl.sylvane.elder_hall.i.main
mdl.sylvane.merchant_lodge.i.main
mdl.sylvane.winch_lift.i.main
mdl.sylvane.ropeladder_tavern.i.main
mdl.sylvane.distillery.i.main
mdl.sylvane.apothecary.i.main
mdl.sylvane.herbal_academy.i.main
mdl.sylvane.bowyer.i.main
mdl.sylvane.steam_sawmill.i.main
mdl.sylvane.hollow_oak.i.main
mdl.sylvane.whisper_hollow.i.main
mdl.sylvane.moth_lodge.i.main
mdl.sylvane.root_darkrooms.i.main
mdl.sylvane.flower_teahouse.i.main
mdl.sylvane.rain_baths.i.main
mdl.sylvane.zipline_station.i.main
mdl.sylvane.root_blackmarket.i.main
mdl.sylvane.branchrest_inn.i.main
mdl.sylvane.canopy_letters.i.main
mdl.sylvane.light_shrine.i.main
mdl.sylvane.notary_branch.i.main
mdl.sylvane.archery_wager.i.main
mdl.sylvane.caravan_post.i.main
mdl.sylvane.mire_watch.i.main
mdl.sylvane.p.root_hut.i.main
mdl.sylvane.p.trade_room.i.main
mdl.sylvane.p.canopy_cabin.i.main
mdl.sylvane.p.elder_loft.i.main
```

### 布莱克韦尔 · 雾桥

#### 区段（16）

```text
mdl.blackwell.d.clock_spire
mdl.blackwell.d.span1_judges
mdl.blackwell.d.span2_nobles
mdl.blackwell.d.span3_whitecurtain
mdl.blackwell.d.span4_blackstone
mdl.blackwell.d.span5_bookstreet
mdl.blackwell.d.gorge_gate
mdl.blackwell.d.span6_anatomy
mdl.blackwell.d.cliff_arcades
mdl.blackwell.d.span7_lantern
mdl.blackwell.d.span8_market
mdl.blackwell.d.span9_oldspan
mdl.blackwell.d.arches_market
mdl.blackwell.d.red_velvet_under
mdl.blackwell.d.riverside_low
mdl.blackwell.d.tenth_arch
```

#### 建筑（27）

```text
mdl.blackwell.sanatorium
mdl.blackwell.anatomy_college
mdl.blackwell.blackstone_tower
mdl.blackwell.throat_altar
mdl.blackwell.judges_court
mdl.blackwell.nobles_assembly
mdl.blackwell.book_street
mdl.blackwell.sealed_archive
mdl.blackwell.arch_market
mdl.blackwell.red_velvet_theater
mdl.blackwell.fogmoor_club
mdl.blackwell.detective_agency
mdl.blackwell.vampire_salon
mdl.blackwell.clocktower
mdl.blackwell.relic_appraisal
mdl.blackwell.lamplighters
mdl.blackwell.fogmoor_inn
mdl.blackwell.blackwater_press
mdl.blackwell.post_office
mdl.blackwell.cold_parish
mdl.blackwell.coroner
mdl.blackwell.tea_parlour
mdl.blackwell.river_steps
mdl.blackwell.rail_station
mdl.blackwell.tenth_arch_maw
mdl.blackwell.nine_bridges
mdl.blackwell.gaslamp_mains
```

#### 房产（4）

```text
mdl.blackwell.p.arch_garret
mdl.blackwell.p.cliff_apartment
mdl.blackwell.p.bridge_rowhouse
mdl.blackwell.p.manor_lease
```

#### 显式子件（9）

```text
mdl.blackwell.nine_bridges.span1
mdl.blackwell.nine_bridges.span2
mdl.blackwell.nine_bridges.span3
mdl.blackwell.nine_bridges.span4
mdl.blackwell.nine_bridges.span5
mdl.blackwell.nine_bridges.span6
mdl.blackwell.nine_bridges.span7
mdl.blackwell.nine_bridges.span8
mdl.blackwell.nine_bridges.span9
```

#### 可进入房间（29）

```text
mdl.blackwell.sanatorium.i.main
mdl.blackwell.anatomy_college.i.main
mdl.blackwell.blackstone_tower.i.main
mdl.blackwell.throat_altar.i.main
mdl.blackwell.judges_court.i.main
mdl.blackwell.nobles_assembly.i.main
mdl.blackwell.book_street.i.main
mdl.blackwell.sealed_archive.i.main
mdl.blackwell.arch_market.i.main
mdl.blackwell.red_velvet_theater.i.main
mdl.blackwell.fogmoor_club.i.main
mdl.blackwell.detective_agency.i.main
mdl.blackwell.vampire_salon.i.main
mdl.blackwell.clocktower.i.main
mdl.blackwell.relic_appraisal.i.main
mdl.blackwell.lamplighters.i.main
mdl.blackwell.fogmoor_inn.i.main
mdl.blackwell.blackwater_press.i.main
mdl.blackwell.post_office.i.main
mdl.blackwell.cold_parish.i.main
mdl.blackwell.coroner.i.main
mdl.blackwell.tea_parlour.i.main
mdl.blackwell.rail_station.i.main
mdl.blackwell.tenth_arch_maw.i.main
mdl.blackwell.gaslamp_mains.i.main
mdl.blackwell.p.arch_garret.i.main
mdl.blackwell.p.cliff_apartment.i.main
mdl.blackwell.p.bridge_rowhouse.i.main
mdl.blackwell.p.manor_lease.i.main
```

### 莫恩霍尔 · 沉钟

#### 区段（15）

```text
mdl.mornhall.d.surface_fort
mdl.mornhall.d.lift_plaza
mdl.mornhall.d.bell_square
mdl.mornhall.d.dome_floor
mdl.mornhall.d.guard_barracks
mdl.mornhall.d.ore_market
mdl.mornhall.d.miners_quarter
mdl.mornhall.d.axis_chapter
mdl.mornhall.d.stone_tiers
mdl.mornhall.d.iron_galleries
mdl.mornhall.d.upper_tier
mdl.mornhall.d.central_station
mdl.mornhall.d.rail_bridge
mdl.mornhall.d.black_road_gate
mdl.mornhall.d.dark_river
```

#### 建筑（26）

```text
mdl.mornhall.cracked_bell
mdl.mornhall.sourceless_dome
mdl.mornhall.lift_one
mdl.mornhall.lift_two
mdl.mornhall.lift_three
mdl.mornhall.surface_blockhouse
mdl.mornhall.central_station
mdl.mornhall.rail_bridge
mdl.mornhall.miners_guildhall
mdl.mornhall.toll_house
mdl.mornhall.guard_armory
mdl.mornhall.nightwatch_post
mdl.mornhall.axis_shrine
mdl.mornhall.toplight_niche
mdl.mornhall.deep_school
mdl.mornhall.ore_exchange
mdl.mornhall.cart_derby
mdl.mornhall.steam_grotto
mdl.mornhall.stonewindow_inn
mdl.mornhall.bell_press
mdl.mornhall.shaft_post
mdl.mornhall.long_table
mdl.mornhall.doll_repair
mdl.mornhall.black_road_arch
mdl.mornhall.lamp_tavern
mdl.mornhall.notary_desk
```

#### 房产（4）

```text
mdl.mornhall.p.bunk_niche
mdl.mornhall.p.window_flat
mdl.mornhall.p.gallery_house
mdl.mornhall.p.dome_suite
```

#### 可进入房间（26）

```text
mdl.mornhall.lift_one.i.main
mdl.mornhall.lift_two.i.main
mdl.mornhall.lift_three.i.main
mdl.mornhall.surface_blockhouse.i.main
mdl.mornhall.central_station.i.main
mdl.mornhall.miners_guildhall.i.main
mdl.mornhall.toll_house.i.main
mdl.mornhall.guard_armory.i.main
mdl.mornhall.nightwatch_post.i.main
mdl.mornhall.axis_shrine.i.main
mdl.mornhall.toplight_niche.i.main
mdl.mornhall.deep_school.i.main
mdl.mornhall.ore_exchange.i.main
mdl.mornhall.cart_derby.i.main
mdl.mornhall.steam_grotto.i.main
mdl.mornhall.stonewindow_inn.i.main
mdl.mornhall.bell_press.i.main
mdl.mornhall.shaft_post.i.main
mdl.mornhall.long_table.i.main
mdl.mornhall.doll_repair.i.main
mdl.mornhall.lamp_tavern.i.main
mdl.mornhall.notary_desk.i.main
mdl.mornhall.p.bunk_niche.i.main
mdl.mornhall.p.window_flat.i.main
mdl.mornhall.p.gallery_house.i.main
mdl.mornhall.p.dome_suite.i.main
```

### 宵见 · 纸灯坂

#### 区段（15）

```text
mdl.yoimi.d.harbor_town
mdl.yoimi.d.pier_ocean
mdl.yoimi.d.concession
mdl.yoimi.d.tram_terminus
mdl.yoimi.d.soba_alley
mdl.yoimi.d.lantern_slope
mdl.yoimi.d.rain_alleys
mdl.yoimi.d.hanamachi
mdl.yoimi.d.curio_market
mdl.yoimi.d.exorcist_ward
mdl.yoimi.d.onsen_valley
mdl.yoimi.d.longhouse_hill
mdl.yoimi.d.torii_steps
mdl.yoimi.d.grand_shrine_peak
mdl.yoimi.d.stone_buddha
```

#### 建筑（26）

```text
mdl.yoimi.grand_shrine
mdl.yoimi.torii_path
mdl.yoimi.tram_line
mdl.yoimi.town_council
mdl.yoimi.priest_manor
mdl.yoimi.exorcist_dojo
mdl.yoimi.ryokan_moon
mdl.yoimi.ryokan_cedar
mdl.yoimi.public_sento
mdl.yoimi.soba_shop
mdl.yoimi.tea_house
mdl.yoimi.western_clockshop
mdl.yoimi.lantern_atelier
mdl.yoimi.bamboo_smith
mdl.yoimi.umbrella_shop
mdl.yoimi.hanafuda_den
mdl.yoimi.akamaku_theater
mdl.yoimi.curio_blackmarket
mdl.yoimi.moth_hermitage
mdl.yoimi.ocean_office
mdl.yoimi.slope_evening_press
mdl.yoimi.post_office
mdl.yoimi.stone_buddha
mdl.yoimi.kitchen_shrine
mdl.yoimi.yokocho_izakaya
mdl.yoimi.rickshaw_stand
```

#### 房产（4）

```text
mdl.yoimi.p.longhouse_room
mdl.yoimi.p.machiya
mdl.yoimi.p.concession_villa
mdl.yoimi.p.onsen_annex
```

#### 显式子件（2）

```text
mdl.yoimi.tram_line.track
mdl.yoimi.tram_line.car
```

#### 可进入房间（26）

```text
mdl.yoimi.grand_shrine.i.main
mdl.yoimi.tram_line.i.main
mdl.yoimi.town_council.i.main
mdl.yoimi.priest_manor.i.main
mdl.yoimi.exorcist_dojo.i.main
mdl.yoimi.ryokan_moon.i.main
mdl.yoimi.ryokan_cedar.i.main
mdl.yoimi.public_sento.i.main
mdl.yoimi.soba_shop.i.main
mdl.yoimi.tea_house.i.main
mdl.yoimi.western_clockshop.i.main
mdl.yoimi.lantern_atelier.i.main
mdl.yoimi.bamboo_smith.i.main
mdl.yoimi.umbrella_shop.i.main
mdl.yoimi.hanafuda_den.i.main
mdl.yoimi.akamaku_theater.i.main
mdl.yoimi.curio_blackmarket.i.main
mdl.yoimi.moth_hermitage.i.main
mdl.yoimi.ocean_office.i.main
mdl.yoimi.slope_evening_press.i.main
mdl.yoimi.post_office.i.main
mdl.yoimi.yokocho_izakaya.i.main
mdl.yoimi.p.longhouse_room.i.main
mdl.yoimi.p.machiya.i.main
mdl.yoimi.p.concession_villa.i.main
mdl.yoimi.p.onsen_annex.i.main
```
