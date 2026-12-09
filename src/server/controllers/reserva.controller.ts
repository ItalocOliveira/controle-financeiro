import { competenciaSchema, idSchema } from "../dto/comum.dto";
import { registrarSaidaSchema } from "../dto/reserva.dto";
import { validar } from "../lib/validar";
import type { ReservaService } from "../services/reserva.service";

export class ReservaController {
  constructor(private readonly service: ReservaService) {}

  resumo(query: { competencia?: string | null }) {
    return this.service.resumo(validar(competenciaSchema, query.competencia));
  }
  registrarSaida(corpo: unknown) {
    return this.service.registrarSaida(validar(registrarSaidaSchema, corpo));
  }
  excluirSaida(id: string) {
    return this.service.excluirSaida(validar(idSchema, id));
  }
}
