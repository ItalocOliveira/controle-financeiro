import { z } from "zod";
import { escopoSchema } from "../dto/comum.dto";
import { competenciaDe, COMPETENCIA_RE } from "../lib/competencia";
import { validar } from "../lib/validar";
import type { RelatorioService } from "../services/relatorio.service";

const relatorioSchema = z.object({
  competencia: z.string().regex(COMPETENCIA_RE, "Competência inválida (AAAA-MM).").nullish(),
  escopo: escopoSchema,
  detalhe: z.enum(["0", "1"]).nullish(),
});

export class RelatorioController {
  constructor(private readonly service: RelatorioService) {}

  mes(query: { competencia?: string | null; escopo?: string | null; detalhe?: string | null }, usuario: { id: string; nome: string }) {
    const f = validar(relatorioSchema, query);
    return this.service.mes(f.competencia ?? competenciaDe(), f.escopo, usuario, f.detalhe !== "0");
  }
}
