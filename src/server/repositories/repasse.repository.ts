import { and, eq, gte, lte } from "drizzle-orm";
import type { Db } from "../db/client";
import { repassesPagos } from "../db/schema";

export class RepasseRepository {
  constructor(private readonly db: Db) {}

  pagosNoPeriodo(de: string, ate: string) {
    return this.db
      .select()
      .from(repassesPagos)
      .where(and(gte(repassesPagos.competencia, de), lte(repassesPagos.competencia, ate)));
  }

  async marcarPago(participanteId: string, competencia: string, valorCentavos: number, pagoEm: string) {
    await this.db
      .insert(repassesPagos)
      .values({ participanteId, competencia, valorCentavos, pagoEm })
      .onConflictDoUpdate({
        target: [repassesPagos.participanteId, repassesPagos.competencia],
        set: { valorCentavos, pagoEm },
      });
  }

  async desfazer(participanteId: string, competencia: string) {
    await this.db
      .delete(repassesPagos)
      .where(and(eq(repassesPagos.participanteId, participanteId), eq(repassesPagos.competencia, competencia)));
  }
}
