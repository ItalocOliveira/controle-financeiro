import type { RegistrarSaidaDTO, ReservaDTO, SaidaReservaDTO } from "../dto/reserva.dto";
import { somarMeses } from "../lib/competencia";
import { NotFoundError } from "../lib/errors";
import type { LancamentoRepository } from "../repositories/lancamento.repository";
import type { ReservaRepository } from "../repositories/reserva.repository";
import type { ResultadoService } from "./resultado.service";

/**
 * Reserva em caixa:
 *   saldo = Σ reserva de cada mês (ver ResultadoService: % do lucro e/ou lançamentos da categoria de reserva) − Σ saídas
 * As saídas não contam como despesa.
 */
export class ReservaService {
  constructor(
    private readonly reserva: ReservaRepository,
    private readonly lancamentos: LancamentoRepository,
    private readonly resultado: ResultadoService,
  ) {}

  async resumo(competencia: string): Promise<ReservaDTO> {
    const primeira = (await this.lancamentos.primeiraCompetencia()) ?? competencia;
    const [meses, saidasAte, saidas] = await Promise.all([
      this.resultado.periodo(primeira < competencia ? primeira : competencia, competencia),
      this.reserva.somaSaidasAte(`${somarMeses(competencia, 1)}-01`),
      this.reserva.saidasDoMes(competencia),
    ]);
    const doMes = meses[meses.length - 1];
    const entradasAte = meses.reduce((s, m) => s + m.reservaCentavos, 0);
    const saidasMes: SaidaReservaDTO[] = saidas.map((s) => ({
      id: s.id,
      data: s.data,
      valorCentavos: s.valorCentavos,
      motivo: s.motivo,
    }));
    return {
      competencia,
      regra: doMes.reservaRegra,
      percentualBp: doMes.reservaPercentualBp,
      saldoCentavos: entradasAte - saidasAte,
      entradasMesCentavos: doMes.reservaCentavos,
      saidasMesCentavos: saidasMes.reduce((s, x) => s + x.valorCentavos, 0),
      saidasMes,
    };
  }

  async registrarSaida(dto: RegistrarSaidaDTO): Promise<SaidaReservaDTO> {
    const s = await this.reserva.registrar(dto);
    return { id: s.id, data: s.data, valorCentavos: s.valorCentavos, motivo: s.motivo };
  }

  async excluirSaida(id: string) {
    if (!id) throw new NotFoundError("Saída");
    await this.reserva.excluir(id);
  }
}
