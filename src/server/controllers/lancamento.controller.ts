import { escopoSchema, filtroMesSchema, idSchema } from "../dto/comum.dto";
import { atualizarLancamentoSchema, criarLancamentoSchema } from "../dto/lancamento.dto";
import { validar } from "../lib/validar";
import type { LancamentoService } from "../services/lancamento.service";

export class LancamentoController {
  constructor(private readonly service: LancamentoService) {}

  listar(query: { competencia?: string | null; escopo?: string | null }) {
    const f = validar(filtroMesSchema.extend({ escopo: escopoSchema }), query);
    return this.service.listarDoMes(f.competencia, f.escopo);
  }
  criar(corpo: unknown) {
    return this.service.criar(validar(criarLancamentoSchema, corpo));
  }
  atualizar(id: string, corpo: unknown) {
    return this.service.atualizar(validar(idSchema, id), validar(atualizarLancamentoSchema, corpo));
  }
  excluir(id: string) {
    return this.service.excluir(validar(idSchema, id));
  }
}
