import { once } from 'node:events';
import { SoulLedger, type Request } from '../../src/ledger.ts';

const ledger = new SoulLedger(process.argv[2]!);
const request: Request = JSON.parse(process.argv[3]!);
try {
  process.send!(ledger.snapshot(request).version);
  await once(process, 'message');
  ledger.submit(request);
} finally {
  ledger.close();
}
