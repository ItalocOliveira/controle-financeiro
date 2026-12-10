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
import { AcoesMes, CardReserva } from "./acoes";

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

  return (
    <>
      <div className="top">
        <h1>Visão do mês</h1>
        <EscopoSeg escopo={escopo} />
        <MesNav competencia={competencia} />
        <AcoesMes escopo={escopo} competencia={competencia} categorias={categorias} projetos={projetos} cartoes={cartoes} empresaNome={empresaNome} />
      </div>

      {escopo === "empresa" ? <KpisEmpresa r={r} competencia={competencia} /> : <KpisPessoal r={r} competencia={competencia} />}

      {escopo === "empresa" && r.resultado && r.resultado.projetos.length > 0 && (
        <div className="panel apos-kpis" style={{ marginBottom: 18 }}>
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

      <hr className="divisor" />

      {r.porCategoria.length === 0 ? (
        <div className="panel vazio">Nenhuma despesa neste mês.</div>
      ) : (
        <div className="grid cats">
          {r.porCategoria.map((t) => (
            <div className="cat" key={t.categoria.id} style={{ "--c": t.categoria.cor } as React.CSSProperties}>
              <div className="ic"><Icone nome={t.categoria.icone} /></div>
              <h3>{t.categoria.nome}</h3>
              <b>{brl(t.totalCentavos)}</b>
              <div className="bar"><i style={{ width: `${t.percentualBp / 100}%` }} /></div>
              <small>{pct(t.percentualBp, 1)} do total</small>
            </div>
          ))}
        </div>
      )}

      <div className="grid row2">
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
        <div className="panel dist">
          <h2>Distribuição de gastos</h2>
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
        </div>
      </div>
    </>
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
      <div className="kpi"><small>Lucro da {x.empresaNome} {previsto}</small><b>{brl(x.lucroCentavos)}</b>
        <div className="sub">− {brl(x.reservaCentavos)} para a reserva{x.reservaRegra === "lucro" ? ` (${pct(x.reservaPercentualBp)})` : ""}<br />= <b>{brl(x.restoCentavos)}</b> a dividir entre os sócios</div></div>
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
      <div className="kpi"><small>Despesas pessoais</small><b className="bad">{brl(p.despesasCentavos)}</b>
        {p.repasseCentavos > 0 && <div className="sub">{pct(Math.round((p.despesasCentavos / p.repasseCentavos) * 10_000), 1)} do repasse</div>}</div>
      <div className="kpi"><small>Saldo do mês {p.previsto && <span className="tag warn">previsto</span>}</small>
        <b className={p.saldoMesCentavos >= 0 ? "good" : "bad"}>{brl(p.saldoMesCentavos)}</b>
        <div className="sub">repasse{p.receitasCentavos ? " + receitas" : ""} − despesas</div></div>
      <div className="kpi"><small>Saldo acumulado</small>
        <b>{brl(p.previsto ? p.acumuladoFechadoCentavos : p.acumuladoComPrevistoCentavos)}</b>
        <div className="sub">
          {p.previsto ? <>meses fechados{p.desde ? ` desde ${p.desde.slice(5)}/${p.desde.slice(0, 4)}` : ""}<br />com os meses previstos: {brl(p.acumuladoComPrevistoCentavos)}</>
            : <>desde {p.desde ? `${p.desde.slice(5)}/${p.desde.slice(0, 4)}` : "o início"}</>}
        </div></div>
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
