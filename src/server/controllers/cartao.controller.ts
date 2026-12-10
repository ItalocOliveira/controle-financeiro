import { atualizarCartaoSchema, criarCartaoSchema } from "../dto/cartao.dto";
import { idSchema } from "../dto/comum.dto";
import { validar } from "../lib/validar";
import type { CartaoService } from "../services/cartao.service";

export class CartaoController {
  constructor(private readonly service: CartaoService) {}

  listar() {
    return this.service.listar();
  }
  criar(corpo: unknown) {
    return this.service.criar(validar(criarCartaoSchema, corpo));
  }
  atualizar(id: string, corpo: unknown) {
    return this.service.atualizar(validar(idSchema, id), validar(atualizarCartaoSchema, corpo));
  }
  excluir(id: string) {
    return this.service.excluir(validar(idSchema, id));
  }
}
