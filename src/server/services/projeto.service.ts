import {
  toProjetoDTO,
  type AtualizarProjetoDTO,
  type CriarProjetoDTO,
  type PainelProjetosDTO,
  type ProjetoDTO,
  type ProjetoResumoAnoDTO,
  type RepasseDTO,
  type RepasseInputDTO,
} from "../dto/projeto.dto";
import { competenciaDe, hojeISO } from "../lib/competencia";
import { ConflictError, NotFoundError, ValidationError } from "../lib/errors";
import { REGRAS } from "../lib/regras";
import type { LancamentoRepository } from "../repositories/lancamento.repository";
import type { ProjetoRepository } from "../repositories/projeto.repository";
import type { RepasseRepository } from "../repositories/repasse.repository";
import type { SocioRepository } from "../repositories/socio.repository";
import type { RecorrenciaService } from "./recorrencia.service";
import type { ResultadoService } from "./resultado.service";

export class ProjetoService {
  constructor(
    private readonly projetos: ProjetoRepository,
    private readonly repasses: RepasseRepository,
    private readonly lancamentos: LancamentoRepository,
    private readonly socios: SocioRepository,
    private readonly resultado: ResultadoService,
    private readonly recorrenciaService: RecorrenciaService,
  ) {}

  async listar(): Promise<ProjetoDTO[]> {
    return (await this.projetos.listar()).map(toProjetoDTO);
  }

  async criar(dto: CriarProjetoDTO): Promise<ProjetoDTO> {
    const { participantes, ...dados } = dto;
    const p = await this.projetos.criar(dados, participantes);
    return this.buscar(p.id);
  }

  async atualizar(id: string, dto: AtualizarProjetoDTO): Promise<ProjetoDTO> {
    const atual = await this.projetos.buscarPorId(id);
    if (!atual) throw new NotFoundError("Projeto");
    const { participantes, ...dados } = dto;
    const invalido = participantes?.find((x) => x.id && !atual.participantes.some((a) => a.id === x.id));
    if (invalido) throw new ValidationError([{ campo: "participantes", mensagem: "Participante de outro projeto." }]);
    await this.projetos.atualizar(id, dados, participantes);
    return this.buscar(id);
  }

  async excluir(id: string) {
    if (!(await this.projetos.buscarPorId(id))) throw new NotFoundError("Projeto");
    if (await this.lancamentos.contarPorProjeto(id)) {
      throw new ConflictError("O projeto tem lançamentos. Encerre o projeto (desmarque Ativo) em vez de excluir.");
    }
    await this.projetos.excluir(id);
  }

  /** registra o pagamento do repasse de um terceiro, com o valor calculado na competência */
  async marcarRepasse(dto: RepasseInputDTO) {
    const r = await this.resultado.mes(dto.competencia);
    const part = r.projetos.flatMap((p) => p.participantes).find((x) => x.id === dto.participanteId && x.tipo === "terceiro");
    if (!part || part.valorCentavos <= 0) throw new NotFoundError("Repasse nesta competência");
    await this.repasses.marcarPago(dto.participanteId, dto.competencia, part.valorCentavos, dto.pagoEm ?? hojeISO());
  }

  async desfazerRepasse(dto: RepasseInputDTO) {
    await this.repasses.desfazer(dto.participanteId, dto.competencia);
  }

  async painel(ano: number): Promise<PainelProjetosDTO> {
    const atual = competenciaDe();
    const de = `${ano}-01`;
    const ate = `${ano}-12`;
    if (de <= atual) await this.recorrenciaService.gerarAte(ate < atual ? ate : atual);
    const [projetos, meses, socios] = await Promise.all([this.projetos.listar(), this.resultado.periodo(de, ate), this.socios.listar()]);

    const resumo: ProjetoResumoAnoDTO[] = projetos.map((p) => {
      const doProjeto = meses.flatMap((m) => m.projetos.filter((x) => x.projeto.id === p.id));
      const terceiros = doProjeto.flatMap((x) => x.participantes.filter((y) => y.tipo === "terceiro" && y.valorCentavos > 0));
      return {
        projeto: toProjetoDTO(p),
        recebidoCentavos: doProjeto.reduce((s, x) => s + x.recebidoCentavos, 0),
        custosCentavos: doProjeto.reduce((s, x) => s + x.custosCentavos + x.impostosCentavos, 0),
        lucroCentavos: doProjeto.reduce((s, x) => s + x.lucroCentavos, 0),
        parteEmpresaCentavos: doProjeto.reduce((s, x) => s + x.parteEmpresaCentavos, 0),
        repassadoCentavos: terceiros.filter((y) => y.pagoEm).reduce((s, y) => s + (y.valorPagoCentavos ?? y.valorCentavos), 0),
        aRepassarCentavos: terceiros.filter((y) => !y.pagoEm).reduce((s, y) => s + y.valorCentavos, 0),
      };
    });

    const repasses: RepasseDTO[] = meses
      .flatMap((m) =>
        m.projetos.flatMap((p) =>
          p.participantes
            .filter((y) => y.tipo === "terceiro" && (y.valorCentavos > 0 || y.pagoEm))
            .map((y) => ({
              competencia: m.competencia,
              projeto: p.projeto,
              participante: { id: y.id, nome: y.nome, percentualBp: y.percentualBp },
              lucroProjetoCentavos: p.lucroCentavos,
              valorCentavos: y.valorCentavos,
              pagoEm: y.pagoEm,
              valorPagoCentavos: y.valorPagoCentavos,
            })),
        ),
      )
      .sort((a, b) => b.competencia.localeCompare(a.competencia) || a.projeto.nome.localeCompare(b.projeto.nome));

    const recebidoProjetos = resumo.reduce((s, x) => s + x.recebidoCentavos, 0);
    return {
      ano,
      empresaNome: REGRAS.nomeEmpresa,
      operacao: {
        recebidoCentavos: meses.reduce((s, m) => s + m.recebimentosCentavos, 0) - recebidoProjetos,
        socios: socios.map((s) => ({ nome: s.nome, percentualBp: s.percentualBp })),
      },
      projetos: resumo,
      recebidoCentavos: recebidoProjetos,
      repassadoCentavos: resumo.reduce((s, x) => s + x.repassadoCentavos, 0),
      aRepassarCentavos: resumo.reduce((s, x) => s + x.aRepassarCentavos, 0),
      repassesPendentes: repasses.filter((r) => !r.pagoEm && r.valorCentavos > 0).length,
      parteEmpresaCentavos: resumo.reduce((s, x) => s + x.parteEmpresaCentavos, 0),
      repasses,
    };
  }

  private async buscar(id: string) {
    const p = await this.projetos.buscarPorId(id);
    if (!p) throw new NotFoundError("Projeto");
    return toProjetoDTO(p);
  }
}
