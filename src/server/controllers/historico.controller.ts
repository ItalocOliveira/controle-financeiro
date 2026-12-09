import { z } from "zod";
import { validar } from "../lib/validar";
import type { HistoricoService } from "../services/historico.service";

export class HistoricoController {
  constructor(private readonly service: HistoricoService) {}

  /** pessoa = "socio:<id>" ou "terceiro:<nome>"; vazio = o usuário (ou o primeiro sócio) */
  historico(query: { pessoa?: string | null }, usuarioId?: string) {
    const f = validar(z.object({ pessoa: z.string().max(120).nullish() }), query);
    return this.service.historico(f.pessoa ?? undefined, usuarioId);
  }
}
