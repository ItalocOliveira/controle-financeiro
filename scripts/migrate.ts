import "./env";
import { migrate as migratePg } from "drizzle-orm/postgres-js/migrator";
import { migrate as migratePglite } from "drizzle-orm/pglite/migrator";
import { createDb } from "../src/server/db/client";

const db = createDb();
const opts = { migrationsFolder: "./drizzle" };
if (process.env.DATABASE_URL) await migratePg(db, opts);
else await migratePglite(db as never, opts);
console.log("Migrações aplicadas.");
process.exit(0);
