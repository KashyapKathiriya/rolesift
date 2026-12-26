import { connect, migrate } from './index.ts';

const sql = connect();
const applied = await migrate(sql);
console.log(applied.length ? `applied ${applied.join(', ')}` : 'schema is up to date');
await sql.end();
