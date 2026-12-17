import type { Metadata } from "next";
import Link from "next/link";
import { Donut } from "@/components/graficos";
import { Icone } from "@/components/icone";
import { ProjetoMesCard } from "@/components/projetos";
import { Chip, EscopoSeg, MesNav } from "@/components/ui";
import { brl, pct } from "@/lib/format";
import { lerFiltros, type SP } from "@/lib/params";
import { sessaoAtual } from "@/server/auth/session";
import { container } from "@/server/container";
import type { ResumoMesDTO } from "@/server/dto/dashboard.dto";
import { AbasMes } from "./abas";
import { AcoesMes, CardReserva } from "./acoes";
import { ContasMes } from "./contas";
import { HeroMes } from "./hero";

export const metadata: Metadata = { title: "Mês" };

const COR_SALDO = "#2dd4bf";

export default async function MesPage({ searchParams }: { searchParams: SP }) {
  const { competencia, escopo } = await lerFiltros(searchParams);
  const sessao = await sessaoAtual();
  const [r, categorias, projetos, cartoes] = await Promise.all([
    container.dashboard.mes({ competencia, escopo }, sessao?.usuarioId),
    container.categorias.listar({ escopo }),
    container.projetos.listar(),
    container.cartoes.listar(),
  ]);
  const qs = `?c=${competencia}&e=${escopo}`;
  const empresaNome = r.resultado?.empresaNome ?? r.pessoal?.empresaNome ?? "Empresa";
  const temHero = escopo === "empresa" ? !!r.resultado : !!r.pessoal?.socio;

  return (
    <>
      <div className="top">
        <h1>Visão do mês</h1>
        <EscopoSeg escopo={escopo} />
        <MesNav competencia={competencia} />
        <AcoesMes escopo={escopo} competencia={competencia} categorias={categorias} projetos={projetos} cartoes={cartoes} empresaNome={empresaNome} />
      </div>

      <div className="mes-grid">
        {temHero && <HeroMes r={r} competencia={competencia} />}
        <div className="mes-corpo">
          <AbasMes anoHref={`/ano${qs}`}
            resumo={<>
              {escopo === "empresa" ? <KpisEmpresa r={r} competencia={competencia} /> : <KpisPessoal r={r} competencia={competencia} />}

              {escopo === "empresa" && r.resultado && r.resultado.projetos.length > 0 && (
                <div className="panel" style={{ marginBottom: 14 }}>
                  <h2><Icone nome="handshake" />Projetos com terceiros<Link className="btn" href={`/projetos${qs}`}>Ver projetos</Link></h2>
                  <div className="projs">
                    {r.resultado.projetos.map((p) => (
                      <ProjetoMesCard key={p.projeto.id} p={p} competencia={competencia} empresaNome={empresaNome}
                        socios={r.resultado!.socios.map((s) => `${s.nome} ${pct(s.percentualBp)}`).join(" · ")} />
                    ))}
                  </div>
                </div>
              )}

              {escopo === "pessoal" && r.pessoal?.socio && r.pessoal.repasseCentavos > 0 && <ParaOndeVai r={r} />}

              <Ranking r={r} />
            </>}
            contas={<ContasMes contas={r.contas} cartoes={cartoes} competencia={competencia} />}
            grafico={<>
              <div className="panel dist" style={{ marginBottom: 14 }}>
                <h2>Distribuição de gastos</h2>
                {r.porCategoria.length === 0 ? <p className="vazio">Nenhuma despesa neste mês.</p> : (
                  <div className="donut-wrap">
                    <Donut dados={r.porCategoria.map((t) => ({ nome: t.categoria.nome, cor: t.categoria.cor, valor: t.totalCentavos }))} />
                    <div className="legend">
                      {r.porCategoria.map((t) => (
                        <div key={t.categoria.id} style={{ "--c": t.categoria.cor } as React.CSSProperties}>
                          <i /><span>{t.categoria.nome}</span><span>{pct(t.percentualBp)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              <Ranking r={r} />
              <div className="panel">
                <h2>Últimos lançamentos<Link className="btn" href={`/lancamentos${qs}`}>Ver todos</Link></h2>
                <table><tbody>
                  {escopo === "pessoal" && r.pessoal?.socio && r.pessoal.repasseCentavos !== 0 && (
                    <tr>
                      <td><Chip cor={COR_SALDO} icone="hand-coins" nome={`Repasse da ${empresaNome}`} /></td>
                      <td>Lucro do mês ({pct(r.pessoal.socio.percentualBp)}) <span className="tag">automático</span>{" "}
                        {r.pessoal.previsto ? <span className="tag warn">previsto</span> : <span className="tag on">fechado</span>}</td>
                      <td className="r pos">+ {brl(r.pessoal.repasseCentavos)}</td>
                    </tr>
                  )}
                  {r.ultimos.map((l) => (
                    <tr key={l.id}>
                      <td>{l.categoria && <Chip {...l.categoria} />}</td>
                      <td>{l.descricao}{l.recorrente && <> <span className="tag">recorrente</span></>}</td>
                      <td className="r">{brl(l.totalCentavos)}</td>
                    </tr>
                  ))}
                </tbody></table>
                {!r.ultimos.length && <p className="hint" style={{ textAlign: "left" }}>Nada lançado ainda.</p>}
              </div>
            </>}
          />
        </div>
      </div>
    </>
  );
}

/** despesas por categoria, da maior para a menor */
function Ranking({ r }: { r: ResumoMesDTO }) {
  if (r.porCategoria.length === 0) return <div className="panel vazio">Nenhuma despesa neste mês.</div>;
  const maior = r.porCategoria[0].totalCentavos || 1;
  return (
    <div className="panel" style={{ marginBottom: 14 }}>
      <h2>Despesas por categoria<span className="tag">{brl(r.despesasCentavos)}</span></h2>
      <ol className="rank">
        {r.porCategoria.map((t) => (
          <li key={t.categoria.id} style={{ "--c": t.categoria.cor } as React.CSSProperties}>
            <span className="ic"><Icone nome={t.categoria.icone} size={16} /></span>
            <div className="meio">
              <div className="linha"><b>{t.categoria.nome}</b><span>{brl(t.totalCentavos)}</span></div>
              <div className="bar"><i style={{ width: `${(t.totalCentavos / maior) * 100}%` }} /></div>
            </div>
            <small>{pct(t.percentualBp, 1)}</small>
          </li>
        ))}
      </ol>
    </div>
  );
}

function KpisEmpresa({ r, competencia }: { r: ResumoMesDTO; competencia: string }) {
  const x = r.resultado!;
  const projetos = x.projetos.reduce((s, p) => s + p.recebidoCentavos, 0);
  const terceiros = [...new Set(x.projetos.flatMap((p) => p.participantes.filter((y) => y.tipo === "terceiro" && y.valorCentavos > 0).map((y) => y.nome)))];
  const pendentes = x.projetos.flatMap((p) => p.participantes).filter((y) => y.tipo === "terceiro" && y.valorCentavos > 0 && !y.pagoEm).length;
  // enquanto houver recebimento a receber, o resultado é uma previsão
  const previsto = x.aReceberCentavos > 0 ? <span className="tag warn">previsto</span> : null;
  return (
    <div className="grid kpis">
      <div className="kpi"><small>Recebido</small><b className="good">{brl(x.recebimentosCentavos - x.aReceberCentavos)}</b>
        {x.aReceberCentavos > 0 && <div className="sub"><span className="warn">+ {brl(x.aReceberCentavos)} a receber</span> · {brl(x.recebimentosCentavos)} previsto no mês</div>}
        {projetos > 0 && <div className="sub">inclui {brl(projetos)} de projetos</div>}</div>
      <div className="kpi"><small>Repasses a terceiros</small><b className={x.repassesCentavos ? "warn" : ""}>{x.repassesCentavos ? "− " : ""}{brl(x.repassesCentavos)}</b>
        <div className="sub">{x.repassesCentavos ? `${terceiros.join(", ")} · ${pendentes ? `${pendentes} a pagar` : "pagos"}` : "nenhum projeto com terceiros no mês"}</div></div>
      <div className="kpi"><small>Receita da {x.empresaNome} {previsto}</small><b>{brl(x.receitaEmpresaCentavos)}</b><div className="sub">recebimentos{previsto ? " previstos" : ""} − repasses</div></div>
      <div className="kpi"><small>Despesas</small><b className="bad">{brl(x.despesasCentavos)}</b>
        {x.impostosCentavos > 0 && <div className="sub">inclui {brl(x.impostosCentavos)} de impostos</div>}</div>
      {r.reserva && <CardReserva reserva={r.reserva} />}
      {x.socios.map((s) => (
        <Link className="kpi socio" key={s.id} href={`/historico?p=socio:${s.id}&c=${competencia}`}>
          <small>{s.nome} ({pct(s.percentualBp)}){s.voce ? " · você" : ""} {previsto}</small>
          <b>{brl(s.valorCentavos)}</b>
          <div className="sub">{brl(s.operacaoCentavos)} da operação{s.projetosCentavos ? ` · ${brl(s.projetosCentavos)} de projetos` : ""}{s.voce && <><br />entra como saldo no seu Pessoal</>}</div>
          <span className="ver">Ver de onde vem →</span>
        </Link>
      ))}
    </div>
  );
}

function KpisPessoal({ r, competencia }: { r: ResumoMesDTO; competencia: string }) {
  const p = r.pessoal;
  if (!p?.socio) {
    return (
      <div className="grid kpis">
        <div className="kpi"><small>Total de despesas</small><b className="bad">{brl(r.despesasCentavos)}</b></div>
        <div className="kpi"><small>Recorrentes</small><b>{brl(r.recorrentesCentavos)}</b></div>
        <div className="kpi"><small>Lançamentos</small><b>{r.quantidadeLancamentos}</b></div>
        <div className="kpi"><small>Repasse da empresa</small><b>—</b>
          <div className="sub">Vincule seu usuário a um sócio para ver aqui a sua parte no lucro: <code>npm run socio:vincular</code></div></div>
      </div>
    );
  }
  const status = p.previsto ? <span className="tag warn">previsto</span> : <span className="tag on">fechado</span>;
  return (
    <div className="grid kpis">
      <Link className="kpi socio" href={`/historico?c=${competencia}`}>
        <small>Repasse da {p.empresaNome} {status}</small>
        <b>{brl(p.repasseCentavos)}</b>
        <div className="sub">
          {p.previsto ? "Pode mudar até o fim do mês, conforme a empresa recebe e gasta" : "Mês fechado: valor definitivo"}<br />
          {pct(p.socio.percentualBp)} do lucro da {p.empresaNome} após a reserva<br />
          {brl(p.operacaoCentavos)} da operação{p.projetosCentavos ? ` · ${brl(p.projetosCentavos)} de projetos` : ""}
          {p.receitasCentavos > 0 && <><br />+ {brl(p.receitasCentavos)} de outras receitas</>}
        </div>
        <span className="ver">Ver de onde vem →</span>
      </Link>
    </div>
  );
}

function ParaOndeVai({ r }: { r: ResumoMesDTO }) {
  const p = r.pessoal!;
  const entrada = p.repasseCentavos + p.receitasCentavos;
  const sobra = Math.max(entrada - p.despesasCentavos, 0);
  const partes = [
    ...r.porCategoria.map((t) => ({ nome: t.categoria.nome, cor: t.categoria.cor, v: t.totalCentavos })),
    { nome: "Sobrou (saldo)", cor: COR_SALDO, v: sobra },
  ].filter((x) => x.v > 0);
  const pc = (v: number) => pct(Math.round((v / entrada) * 10_000), 1);
  return (
    <div className="panel apos-kpis" style={{ marginBottom: 18 }}>
      <h2><Icone nome="chart" />Para onde vai o seu repasse</h2>
      <div className="uso">{partes.map((x) => <i key={x.nome} title={`${x.nome}: ${brl(x.v)}`} style={{ "--c": x.cor, flex: x.v } as React.CSSProperties} />)}</div>
      <div className="leg">{partes.map((x) => <span key={x.nome} style={{ "--c": x.cor } as React.CSSProperties}><i />{x.nome} · {brl(x.v)} ({pc(x.v)})</span>)}</div>
    </div>
  );
}
