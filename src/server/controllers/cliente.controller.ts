import { atualizarClienteSchema, criarClienteSchema, marcarRecebidoSchema } from "../dto/cliente.dto";
import { competenciaSchema, idSchema } from "../dto/comum.dto";
import { validar } from "../lib/validar";
import type { ClienteService } from "../services/cliente.service";

export class ClienteController {
  constructor(private readonly service: ClienteService) {}

  listar() {
    return this.service.listar();
  }
  painel(query: { competencia?: string | null }) {
    return this.service.painel(validar(competenciaSchema, query.competencia));
  }
  criar(corpo: unknown) {
    return this.service.criar(validar(criarClienteSchema, corpo));
  }
  atualizar(id: string, corpo: unknown) {
    return this.service.atualizar(validar(idSchema, id), validar(atualizarClienteSchema, corpo));
  }
  excluir(id: string) {
    return this.service.excluir(validar(idSchema, id));
  }
  marcarRecebido(corpo: unknown) {
    return this.service.marcarRecebido(validar(marcarRecebidoSchema, corpo));
  }
  desmarcarRecebido(corpo: unknown) {
    return this.service.desmarcarRecebido(validar(marcarRecebidoSchema, corpo));
  }
}
