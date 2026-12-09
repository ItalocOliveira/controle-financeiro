import { asc, eq, inArray } from "drizzle-orm";
import type { Db } from "../db/client";
import { projetoParticipantes, projetos, type Projeto, type ProjetoParticipante } from "../db/schema";

export interface ProjetoComParticipantes extends Projeto {
  participantes: ProjetoParticipante[];
}

type NovoParticipante = { id?: string; nome: string; tipo: "empresa" | "terceiro"; percentualBp: number };

export class ProjetoRepository {
  constructor(private readonly db: Db) {}

  async listar(): Promise<ProjetoComParticipantes[]> {
    const lista = await this.db.select().from(projetos).orderBy(asc(projetos.inicio), asc(projetos.nome));
    if (!lista.length) return [];
    const parts = await this.db
      .select()
      .from(projetoParticipantes)
      .where(inArray(projetoParticipantes.projetoId, lista.map((p) => p.id)))
      .orderBy(asc(projetoParticipantes.ordem));
    return lista.map((p) => ({ ...p, participantes: parts.filter((x) => x.projetoId === p.id) }));
  }

  async buscarPorId(id: string) {
    return (await this.listar()).find((p) => p.id === id);
  }

  async criar(dados: { nome: string; cor: string; icone: string; inicio: string; ativo: boolean }, participantes: NovoParticipante[]) {
    return this.db.transaction(async (tx) => {
      const [p] = await tx.insert(projetos).values(dados).returning();
      await tx.insert(projetoParticipantes).values(
        participantes.map((x, i) => ({ projetoId: p.id, nome: x.nome, tipo: x.tipo, percentualBp: x.percentualBp, ordem: i })),
      );
      return p;
    });
  }

  /**
   * Atualiza o projeto e sincroniza os participantes: os que vêm com id são atualizados (mantendo
   * o histórico de repasses pagos), os novos são inseridos e os que sumiram são removidos.
   */
  async atualizar(
    id: string,
    dados: Partial<{ nome: string; cor: string; icone: string; inicio: string; ativo: boolean }>,
    participantes?: NovoParticipante[],
  ) {
    await this.db.transaction(async (tx) => {
      if (Object.keys(dados).length) await tx.update(projetos).set(dados).where(eq(projetos.id, id));
      if (!participantes) return;
      const atuais = await tx.select().from(projetoParticipantes).where(eq(projetoParticipantes.projetoId, id));
      const manter = new Set(participantes.filter((x) => x.id).map((x) => x.id!));
      const remover = atuais.filter((a) => !manter.has(a.id)).map((a) => a.id);
      if (remover.length) await tx.delete(projetoParticipantes).where(inArray(projetoParticipantes.id, remover));
      for (const [i, x] of participantes.entries()) {
        const valores = { nome: x.nome, tipo: x.tipo, percentualBp: x.percentualBp, ordem: i };
        if (x.id && atuais.some((a) => a.id === x.id)) {
          await tx.update(projetoParticipantes).set(valores).where(eq(projetoParticipantes.id, x.id));
        } else {
          await tx.insert(projetoParticipantes).values({ ...valores, projetoId: id });
        }
      }
    });
  }

  async excluir(id: string) {
    await this.db.delete(projetos).where(eq(projetos.id, id));
  }
}
