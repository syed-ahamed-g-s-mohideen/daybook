import { writeFileSync } from 'node:fs';
import { openApi } from '../server/openapi';

writeFileSync('openapi.json', `${JSON.stringify(openApi(), null, 2)}\n`);
