import { z } from "zod";
import { competenciaSchema, escopoSchema, idSchema, tipoSchema } from "../dto/comum.dto";
import { atualizarRecorrenciaSchema, criarRecorrenciaSchema } from "../dto/recorrencia.dto";
import { validar } from "../lib/validar";
import type { RecorrenciaService } from "../services/recorrencia.service";

const filtroSchema = z.object({ tipo: tipoSchema.optional(), escopo: escopoSchema.optional() });

export class RecorrenciaController {
  constructor(private readonly service: RecorrenciaService) {}

  listar(query: { tipo?: string | null; escopo?: string | null }) {
    return this.service.listar(validar(filtroSchema, { tipo: query.tipo ?? undefined, escopo: query.escopo ?? undefined }));
  }
  criar(corpo: unknown) {
    return this.service.criar(validar(criarRecorrenciaSchema, corpo));
  }
  atualizar(id: string, corpo: unknown) {
    return this.service.atualizar(validar(idSchema, id), validar(atualizarRecorrenciaSchema, corpo));
  }
  excluir(id: string) {
    return this.service.excluir(validar(idSchema, id));
  }
  gerar(competencia: unknown) {
    return this.service.gerarCompetencia(validar(competenciaSchema, competencia));
  }
}
