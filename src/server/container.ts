import "server-only";
import { db } from "./db";
import { AuthController } from "./controllers/auth.controller";
import { CartaoController } from "./controllers/cartao.controller";
import { CategoriaController } from "./controllers/categoria.controller";
import { ClienteController } from "./controllers/cliente.controller";
import { DashboardController } from "./controllers/dashboard.controller";
import { HistoricoController } from "./controllers/historico.controller";
import { ProjetoController } from "./controllers/projeto.controller";
import { RelatorioController } from "./controllers/relatorio.controller";
import { LancamentoController } from "./controllers/lancamento.controller";
import { RecorrenciaController } from "./controllers/recorrencia.controller";
import { ReservaController } from "./controllers/reserva.controller";
import { CartaoRepository } from "./repositories/cartao.repository";
import { CategoriaRepository } from "./repositories/categoria.repository";
import { ClienteRepository } from "./repositories/cliente.repository";
import { LancamentoRepository } from "./repositories/lancamento.repository";
import { ProjetoRepository } from "./repositories/projeto.repository";
import { RepasseRepository } from "./repositories/repasse.repository";
import { RecorrenciaExcecaoRepository, RecorrenciaRepository } from "./repositories/recorrencia.repository";
import { ReservaRepository } from "./repositories/reserva.repository";
import { SocioRepository } from "./repositories/socio.repository";
import { UsuarioRepository } from "./repositories/usuario.repository";
import { AuthService } from "./services/auth.service";
import { CartaoService } from "./services/cartao.service";
import { CategoriaService } from "./services/categoria.service";
import { ClienteService } from "./services/cliente.service";
import { DashboardService } from "./services/dashboard.service";
import { HistoricoService } from "./services/historico.service";
import { ProjetoService } from "./services/projeto.service";
import { RelatorioService } from "./services/relatorio.service";
import { ResultadoService } from "./services/resultado.service";
import { LancamentoService } from "./services/lancamento.service";
import { RecorrenciaService } from "./services/recorrencia.service";
import { ReservaService } from "./services/reserva.service";

/** Raiz de composição: monta repositories → services → controllers uma única vez por processo. */
function montar() {
  const repos = {
    usuarios: new UsuarioRepository(db),
    categorias: new CategoriaRepository(db),
    cartoes: new CartaoRepository(db),
    lancamentos: new LancamentoRepository(db),
    recorrencias: new RecorrenciaRepository(db),
    excecoes: new RecorrenciaExcecaoRepository(db),
    clientes: new ClienteRepository(db),
    reserva: new ReservaRepository(db),
    socios: new SocioRepository(db),
    projetos: new ProjetoRepository(db),
    repasses: new RepasseRepository(db),
  };
  const recorrencia = new RecorrenciaService(repos.recorrencias, repos.excecoes, repos.lancamentos, repos.clientes, repos.categorias);
  const resultado = new ResultadoService(repos.lancamentos, repos.projetos, repos.repasses, repos.socios);
  const reserva = new ReservaService(repos.reserva, repos.lancamentos, resultado);
  const services = {
    auth: new AuthService(repos.usuarios),
    categoria: new CategoriaService(repos.categorias, repos.lancamentos),
    cartao: new CartaoService(repos.cartoes),
    recorrencia,
    reserva,
    resultado,
    lancamento: new LancamentoService(repos.lancamentos, repos.categorias, repos.recorrencias, repos.excecoes, recorrencia, repos.projetos, repos.cartoes),
    cliente: new ClienteService(repos.clientes, repos.recorrencias, repos.lancamentos, recorrencia),
    dashboard: new DashboardService(repos.lancamentos, repos.categorias, repos.socios, recorrencia, reserva, resultado),
    projeto: new ProjetoService(repos.projetos, repos.repasses, repos.lancamentos, repos.socios, resultado, recorrencia),
    historico: new HistoricoService(resultado, repos.lancamentos, repos.projetos, repos.socios, recorrencia),
  };
  const relatorio = new RelatorioService(services.dashboard, services.lancamento, resultado, repos.categorias, repos.clientes, repos.projetos);
  return {
    services: { ...services, relatorio },
    auth: new AuthController(services.auth),
    categorias: new CategoriaController(services.categoria),
    cartoes: new CartaoController(services.cartao),
    lancamentos: new LancamentoController(services.lancamento),
    recorrencias: new RecorrenciaController(services.recorrencia),
    clientes: new ClienteController(services.cliente),
    reserva: new ReservaController(services.reserva),
    dashboard: new DashboardController(services.dashboard),
    projetos: new ProjetoController(services.projeto),
    historico: new HistoricoController(services.historico),
    relatorios: new RelatorioController(relatorio),
  };
}

// só o banco é guardado em globalThis; o container é refeito a cada recarga do módulo (hot reload em dev)
export const container = montar();
