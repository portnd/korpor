import { config } from '../src/server/config.ts';
import { migrate } from '../src/server/migrate.ts';
const applied = await migrate(config().DATABASE_URL);
console.log(applied.length === 0 ? 'Database is up to date' : `Applied ${applied.join(', ')}`);
