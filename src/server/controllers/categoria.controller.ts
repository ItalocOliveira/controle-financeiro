import { atualizarCategoriaSchema, criarCategoriaSchema, reordenarCategoriasSchema } from "../dto/categoria.dto";
import { escopoSchema, idSchema } from "../dto/comum.dto";
import { validar } from "../lib/validar";
import type { CategoriaService } from "../services/categoria.service";

export class CategoriaController {
  constructor(private readonly service: CategoriaService) {}

  listar(query: { escopo?: string | null }) {
    return this.service.listar(query.escopo ? validar(escopoSchema, query.escopo) : undefined);
  }
  criar(corpo: unknown) {
    return this.service.criar(validar(criarCategoriaSchema, corpo));
  }
  atualizar(id: string, corpo: unknown) {
    return this.service.atualizar(validar(idSchema, id), validar(atualizarCategoriaSchema, corpo));
  }
  reordenar(corpo: unknown) {
    return this.service.reordenar(validar(reordenarCategoriasSchema, corpo).ids);
  }
  excluir(id: string) {
    return this.service.excluir(validar(idSchema, id));
  }
}
