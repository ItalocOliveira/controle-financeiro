import type { Cliente } from "../db/schema";
import type {
  AtrasoDTO,
  AtualizarClienteDTO,
  ClienteDTO,
  ClienteSituacaoDTO,
  CriarClienteDTO,
  MarcarRecebidoDTO,
  PainelClientesDTO,
  SituacaoRecebimento,
} from "../dto/cliente.dto";
import { competenciaDe, dataNaCompetencia, diasEntre, hojeISO, somarMeses } from "../lib/competencia";
import { NotFoundError } from "../lib/errors";
import type { ClienteRepository } from "../repositories/cliente.repository";
import type { LancamentoRepository } from "../repositories/lancamento.repository";
import type { RecorrenciaRepository } from "../repositories/recorrencia.repository";
import type { RecorrenciaService } from "./recorrencia.service";

const toClienteDTO = (c: Cliente): ClienteDTO => ({
  id: c.id,
  nome: c.nome,
  documento: c.documento,
  contato: c.contato,
  ativo: c.ativo,
  desde: c.desde,
  projetoId: c.projetoId,
});

export class ClienteService {
  constructor(
    private readonly clientes: ClienteRepository,
    private readonly recorrencias: RecorrenciaRepository,
    private readonly lancamentos: LancamentoRepository,
    private readonly recorrenciaService: RecorrenciaService,
  ) {}

  async listar(): Promise<ClienteDTO[]> {
    return (await this.clientes.listar()).map(toClienteDTO);
  }

  async criar(dto: CriarClienteDTO): Promise<ClienteDTO> {
    const c = await this.clientes.criar({
      nome: dto.nome,
      documento: dto.documento ?? null,
      contato: dto.contato ?? null,
      desde: dto.desde,
      projetoId: dto.projetoId ?? null,
    });
    if (dto.valorMensalCentavos && dto.valorMensalCentavos > 0) {
      await this.recorrencias.criar({
        tipo: "receita",
        escopo: "empresa",
        clienteId: c.id,
        projetoId: dto.projetoId ?? null,
        descricao: "Mensalidade",
        modo: "fixo",
        valorCentavos: dto.valorMensalCentavos,
        dia: dto.diaRecebimento ?? 5,
        inicio: (dto.desde ?? hojeISO()).slice(0, 7),
      });
    }
    return toClienteDTO(c);
  }

  async atualizar(id: string, dto: AtualizarClienteDTO): Promise<ClienteDTO> {
    const atual = await this.clientes.buscarPorId(id);
    if (!atual) throw new NotFoundError("Cliente");
    if (dto.projetoId !== undefined && dto.projetoId !== atual.projetoId) {
      // os recebimentos recorrentes acompanham o projeto do cliente, a partir do mês atual
      for (const r of await this.recorrencias.doCliente(id)) await this.recorrencias.atualizar(r.id, { projetoId: dto.projetoId });
      await this.lancamentos.definirProjetoDoCliente(id, competenciaDe(), dto.projetoId);
    }
    return toClienteDTO(await this.clientes.atualizar(id, dto));
  }

  async excluir(id: string) {
    if (!(await this.clientes.buscarPorId(id))) throw new NotFoundError("Cliente");
    await this.clientes.excluir(id);
  }

  async marcarRecebido(dto: MarcarRecebidoDTO, hoje = hojeISO()) {
    await this.recorrenciaService.gerarCompetencia(dto.competencia);
    const l = await this.lancamentos.recebimentoDoCliente(dto.clienteId, dto.competencia);
    if (!l) throw new NotFoundError("Recebimento do cliente nesta competência");
    await this.lancamentos.atualizar(l.id, { status: "pago", pagoEm: dto.pagoEm ?? hoje });
  }

  async desmarcarRecebido(dto: MarcarRecebidoDTO) {
    const l = await this.lancamentos.recebimentoDoCliente(dto.clienteId, dto.competencia);
    if (!l) throw new NotFoundError("Recebimento do cliente nesta competência");
    await this.lancamentos.atualizar(l.id, { status: "pendente", pagoEm: null });
  }

  /** situação dos recebimentos da competência + atrasos de meses anteriores */
  async painel(competencia: string, hoje = hojeISO()): Promise<PainelClientesDTO> {
    // gera o mês e os anteriores (atrasos não somem se um mês não foi aberto)
    await this.recorrenciaService.gerarAte(competencia);

    const clientes = await this.clientes.listar();
    const recebimentos = await this.lancamentos.recebimentosDeClientes(competencia, competencia);
    const recorrencias = (await this.recorrencias.listar({ tipo: "receita" })).map((r) => r.recorrencia);

    const linhas = clientes.map((c) => {
      const recs = recorrencias.filter((r) => r.clienteId === c.id && r.ativa && r.inicio <= competencia && (!r.fim || r.fim >= competencia));
      const doMes = recebimentos.filter((l) => l.clienteId === c.id);
      const valor = doMes.length ? doMes.reduce((s, l) => s + l.totalCentavos, 0) : recs.reduce((s, r) => s + r.valorCentavos, 0);
      const dia = recs[0]?.dia ?? null;
      const vencimento = doMes[0]?.data ?? (dia ? dataNaCompetencia(competencia, dia) : null);
      let situacao: SituacaoRecebimento = "sem_cobranca";
      let dias: number | null = null;
      if (doMes.length && doMes.every((l) => l.status === "pago")) situacao = "pago";
      else if (vencimento && (doMes.length || recs.length)) {
        dias = diasEntre(hoje, vencimento);
        situacao = dias < 0 ? "atraso" : dias === 0 ? "hoje" : "pendente";
      }
      return { c, valor, dia, vencimento, situacao, dias, pagoEm: doMes.find((l) => l.pagoEm)?.pagoEm ?? null };
    });

    const ativos = linhas.filter((l) => l.c.ativo);
    const previsto = ativos.reduce((s, l) => s + l.valor, 0);
    const soma = (f: (l: (typeof linhas)[number]) => boolean) => ativos.filter(f).reduce((s, l) => s + l.valor, 0);

    const pendentesAntes = await this.lancamentos.recebimentosPendentesAntes(competencia);
    const nomes = new Map(clientes.map((c) => [c.id, c.nome]));
    const atrasosAnteriores: AtrasoDTO[] = pendentesAntes
      .filter((l) => l.data < hoje)
      .map((l) => ({
        cliente: { id: l.clienteId!, nome: nomes.get(l.clienteId!) ?? "—" },
        competencia: l.competencia,
        vencimento: l.data,
        diasAtraso: diasEntre(l.data, hoje),
        valorCentavos: l.totalCentavos,
      }))
      .sort((a, b) => a.vencimento.localeCompare(b.vencimento));

    const clientesDTO: ClienteSituacaoDTO[] = linhas.map((l) => ({
      ...toClienteDTO(l.c),
      valorMensalCentavos: l.valor,
      diaRecebimento: l.dia,
      vencimento: l.vencimento,
      situacao: l.situacao,
      dias: l.dias,
      pagoEm: l.pagoEm,
      percentualReceitaBp: l.c.ativo && previsto ? Math.round((l.valor / previsto) * 10_000) : 0,
    }));

    return {
      competencia,
      clientes: clientesDTO,
      previstoCentavos: previsto,
      recebidoCentavos: soma((l) => l.situacao === "pago"),
      aReceberCentavos: soma((l) => l.situacao === "pendente" || l.situacao === "hoje"),
      atrasoMesCentavos: soma((l) => l.situacao === "atraso"),
      atrasoAnterioresCentavos: atrasosAnteriores.reduce((s, a) => s + a.valorCentavos, 0),
      atrasosAnteriores,
    };
  }
}
