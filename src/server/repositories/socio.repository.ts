import { asc } from "drizzle-orm";
import type { Db } from "../db/client";
import { socios } from "../db/schema";

export class SocioRepository {
  constructor(private readonly db: Db) {}
  listar() {
    return this.db.select().from(socios).orderBy(asc(socios.ordem));
  }
}
