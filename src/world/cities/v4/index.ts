import type { CityLayoutV4 } from '../../space3d/types.ts'
import alden from './alden.ts'
import ashport from './ashport.ts'
import velk from './velk.ts'
import kalmor from './kalmor.ts'
import sylvane from './sylvane.ts'
import blackwell from './blackwell.ts'
import mornhall from './mornhall.ts'
import yoimi from './yoimi.ts'

export const LAYOUT_VERSION = 4
export const layouts:Record<string,CityLayoutV4|null> = { alden, ashport, velk, kalmor, sylvane, blackwell, mornhall, yoimi }
