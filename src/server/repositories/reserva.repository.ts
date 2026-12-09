import { and, asc, eq, gte, lt, sum } from "drizzle-orm";
import { somarMeses } from "../lib/competencia";
import type { Db } from "../db/client";
import { reservaSaidas } from "../db/schema";

export class ReservaRepository {
  constructor(private readonly db: Db) {}

  saidasDoMes(competencia: string) {
    return this.db
      .select()
      .from(reservaSaidas)
      .where(and(gte(reservaSaidas.data, `${competencia}-01`), lt(reservaSaidas.data, `${somarMeses(competencia, 1)}-01`)))
      .orderBy(asc(reservaSaidas.data), asc(reservaSaidas.criadoEm));
  }

  /** soma das saídas com data anterior ao início do mês seguinte à competência */
  async somaSaidasAte(inicioMesSeguinte: string) {
    const [r] = await this.db
      .select({ total: sum(reservaSaidas.valorCentavos) })
      .from(reservaSaidas)
      .where(lt(reservaSaidas.data, inicioMesSeguinte));
    return Number(r?.total ?? 0);
  }

  async registrar(dados: { data: string; valorCentavos: number; motivo: string }) {
    const [s] = await this.db.insert(reservaSaidas).values(dados).returning();
    return s;
  }

  async excluir(id: string) {
    await this.db.delete(reservaSaidas).where(eq(reservaSaidas.id, id));
  }
}
