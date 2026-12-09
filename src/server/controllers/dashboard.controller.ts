import { z } from "zod";
import { escopoSchema, filtroMesSchema } from "../dto/comum.dto";
import { validar } from "../lib/validar";
import type { DashboardService } from "../services/dashboard.service";

export class DashboardController {
  constructor(private readonly service: DashboardService) {}

  mes(query: { competencia?: string | null; escopo?: string | null }, usuarioId?: string) {
    const f = validar(filtroMesSchema.extend({ escopo: escopoSchema }), query);
    return this.service.mes(f.competencia, f.escopo, usuarioId);
  }
  ano(query: { ano?: string | number | null; escopo?: string | null }) {
    const f = validar(z.object({ ano: z.coerce.number().int().min(2000).max(2100), escopo: escopoSchema }), query);
    return this.service.ano(f.ano, f.escopo);
  }
}
