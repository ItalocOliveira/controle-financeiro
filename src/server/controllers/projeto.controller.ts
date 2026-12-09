import { z } from "zod";
import { idSchema } from "../dto/comum.dto";
import { atualizarProjetoSchema, criarProjetoSchema, repasseSchema } from "../dto/projeto.dto";
import { validar } from "../lib/validar";
import type { ProjetoService } from "../services/projeto.service";

export class ProjetoController {
  constructor(private readonly service: ProjetoService) {}

  listar() {
    return this.service.listar();
  }
  criar(corpo: unknown) {
    return this.service.criar(validar(criarProjetoSchema, corpo));
  }
  atualizar(id: string, corpo: unknown) {
    return this.service.atualizar(validar(idSchema, id), validar(atualizarProjetoSchema, corpo));
  }
  excluir(id: string) {
    return this.service.excluir(validar(idSchema, id));
  }
  painel(query: { ano?: string | number | null }) {
    return this.service.painel(validar(z.object({ ano: z.coerce.number().int().min(2000).max(2100) }), query).ano);
  }
  marcarRepasse(corpo: unknown) {
    return this.service.marcarRepasse(validar(repasseSchema, corpo));
  }
  desfazerRepasse(corpo: unknown) {
    return this.service.desfazerRepasse(validar(repasseSchema, corpo));
  }
}
