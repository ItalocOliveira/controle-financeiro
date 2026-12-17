"use client";

import { useEffect, useState } from "react";
import type { CartaoDTO } from "@/server/dto/cartao.dto";
import type { CategoriaDTO } from "@/server/dto/categoria.dto";
import type { LancamentoDTO } from "@/server/dto/lancamento.dto";
import type { ProjetoDTO } from "@/server/dto/projeto.dto";
import { competenciaDaCompra } from "@/server/lib/competencia";
import { CampoProjeto } from "./projetos";
import { centavosParaTexto, hojeISO, nomeCompetencia, paraCentavos } from "@/lib/format";
import { api } from "./api";
import { Campo, InputDinheiro, Modal, useAcao } from "./ui";

type Props = {
  aberto: boolean;
  onFechar: () => void;
  escopo: "pessoal" | "empresa";
  categorias: CategoriaDTO[];
  competencia: string;
  /** quando informado, edita */
  lancamento?: LancamentoDTO | null;
  projetos?: ProjetoDTO[];
  cartoes?: CartaoDTO[];
  empresaNome?: string;
};

type Repeticao = "nenhuma" | "mensal" | "parcelado";

type Estado = {
  tipo: string; descricao: string; categoriaId: string; projetoId: string; cartaoId: string; quantidade: string; valor: string;
  data: string;
  /** mês de cobrança (fatura); acompanha a data e o cartão até ser alterado à mão */
  competencia: string; manual: boolean;
  repeticao: Repeticao; parcelas: string; parcelaAtual: string;
};

export function LancamentoModal({ aberto, onFechar, escopo: escopoAba, categorias, competencia, lancamento, projetos = [], cartoes = [], empresaNome }: Props) {
  const { executar, erro, setErro, ocupado } = useAcao();
  // o cartão é um só para os dois lados: novo lançamento pode ir para Pessoal ou Empresa (a aba aberta vem marcada)
  const [escopoEsc, setEscopoEsc] = useState<"pessoal" | "empresa">(escopoAba);
  const escopo = lancamento ? lancamento.escopo : escopoEsc;
  const cats = categorias.filter((c) => c.escopo === escopo && c.tipo === "despesa");
  const dataPadrao = hojeISO().startsWith(competencia) ? hojeISO() : `${competencia}-01`;
  const sugerida = (data: string, cartaoId: string) => competenciaDaCompra(data, cartoes.find((c) => c.id === cartaoId)?.diaFechamento);
  const novo = (): Estado => ({
    tipo: "despesa", descricao: "", categoriaId: cats[0]?.id ?? "", projetoId: "", cartaoId: "", quantidade: "1", valor: "", data: dataPadrao,
    competencia: sugerida(dataPadrao, ""), manual: false, repeticao: "nenhuma", parcelas: "", parcelaAtual: "1",
  });
  const [f, setF] = useState<Estado>(novo);

  useEffect(() => {
    if (!aberto) return;
    setErro(null);
    setEscopoEsc(escopoAba);
    setF(
      lancamento
        ? {
            tipo: lancamento.tipo,
            descricao: lancamento.descricao,
            categoriaId: lancamento.categoria?.id ?? "",
            projetoId: lancamento.projetoId ?? "",
            cartaoId: lancamento.cartaoId ?? "",
            quantidade: String(lancamento.quantidade),
            valor: centavosParaTexto(lancamento.valorUnitCentavos),
            data: lancamento.data,
            competencia: lancamento.competencia,
            manual: lancamento.competencia !== sugerida(lancamento.data, lancamento.cartaoId ?? ""),
            repeticao: "nenhuma", parcelas: "", parcelaAtual: "1",
          }
        : novo(),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberto, lancamento]);

  /** atualiza o estado e, enquanto o mês de cobrança não foi mexido à mão, recalcula pelo cartão e pela data */
  function mudar(p: Partial<Estado>) {
    setF((x) => {
      const n = { ...x, ...p };
      if (!n.manual && ("data" in p || "cartaoId" in p)) n.competencia = sugerida(n.data, n.cartaoId);
      return n;
    });
  }
  const set = (k: keyof Estado) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => mudar({ [k]: e.target.value });

  const despesa = f.tipo === "despesa";
  const auto = sugerida(f.data, f.cartaoId);
  const travada = !!lancamento?.recorrente; // o mês de um lançamento gerado por recorrência é a identidade dele

  function salvar() {
    const valor = paraCentavos(f.valor);
    if (!valor) return setErro("Informe o valor.");
    const quantidade = Number(f.quantidade.replace(",", "."));
    const corpo = {
      descricao: f.descricao,
      categoriaId: despesa ? f.categoriaId || null : null,
      projetoId: escopo === "empresa" ? f.projetoId || null : null,
      cartaoId: despesa ? f.cartaoId || null : null,
      quantidade,
      valorUnitCentavos: valor,
      data: f.data,
      competencia: f.competencia,
    };
    const repeticao = {
      repeticao: f.repeticao,
      ...(f.repeticao === "parcelado" ? { parcelas: Number(f.parcelas) || null, parcelaAtual: Number(f.parcelaAtual) || 1 } : {}),
    };
    executar(
      () =>
        lancamento
          ? api(`/api/lancamentos/${lancamento.id}`, "PATCH", travada ? { ...corpo, competencia: undefined } : corpo)
          : api("/api/lancamentos", "POST", { ...corpo, tipo: f.tipo, escopo, ...repeticao }),
      onFechar,
    );
  }

  function excluir() {
    if (!lancamento || !confirm(`Excluir "${lancamento.descricao}"?`)) return;
    executar(() => api(`/api/lancamentos/${lancamento.id}`, "DELETE"), onFechar);
  }

  const parcelas = Number(f.parcelas) || 0;
  const atual = Number(f.parcelaAtual) || 1;
  return (
    <Modal
      titulo={lancamento ? "Editar lançamento" : "Novo lançamento"}
      aberto={aberto}
      onFechar={onFechar}
      acoes={
        <>
          {lancamento && <button className="btn danger" style={{ marginRight: "auto" }} onClick={excluir} disabled={ocupado}>Excluir</button>}
          <button className="btn" onClick={onFechar}>Cancelar</button>
          <button className="btn primary" onClick={salvar} disabled={ocupado}>Salvar</button>
        </>
      }
    >
      {!lancamento && (
        <Campo rotulo="Lançar em">
          <div className="seg seg-form">
            {(["pessoal", "empresa"] as const).map((e) => (
              <button key={e} type="button" className={escopo === e ? "on" : ""}
                onClick={() => { setEscopoEsc(e); mudar({ categoriaId: categorias.find((c) => c.escopo === e && c.tipo === "despesa")?.id ?? "", projetoId: "" }); }}>
                {e === "pessoal" ? "Pessoal" : empresaNome ?? "Empresa"}
              </button>
            ))}
          </div>
          <span className="note">Gasto misto no mesmo cartão: lance duas vezes, uma em cada lado.</span>
        </Campo>
      )}
      {!lancamento && (
        <Campo rotulo="Tipo">
          <div className="seg">
            <button className={f.tipo === "despesa" ? "on" : ""} onClick={() => mudar({ tipo: "despesa" })}>Despesa</button>
            <button className={f.tipo === "receita" ? "on" : ""} onClick={() => mudar({ tipo: "receita" })}>Recebimento</button>
          </div>
        </Campo>
      )}
      {despesa && (
        <Campo rotulo="Categoria">
          <select className="input" value={f.categoriaId} onChange={set("categoriaId")}>
            {cats.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select>
        </Campo>
      )}
      {escopo === "empresa" && (
        <CampoProjeto projetos={projetos} valor={f.projetoId} onChange={(v) => mudar({ projetoId: v })} empresaNome={empresaNome} />
      )}
      <Campo rotulo="Descrição">
        <input className="input" value={f.descricao} onChange={set("descricao")} placeholder="Ex.: Claude" autoFocus />
      </Campo>
      <div className="two">
        <Campo rotulo="Quantidade"><input className="input" inputMode="decimal" value={f.quantidade} onChange={set("quantidade")} /></Campo>
        <Campo rotulo="Valor unitário (R$)"><InputDinheiro value={f.valor} onChange={(v) => mudar({ valor: v })} /></Campo>
      </div>
      {despesa && cartoes.length > 0 && (
        <Campo rotulo="Cartão">
          <select className="input" value={f.cartaoId} onChange={set("cartaoId")}>
            <option value="">Sem cartão</option>
            {cartoes.map((c) => <option key={c.id} value={c.id}>{c.nome} · fecha dia {c.diaFechamento}</option>)}
          </select>
        </Campo>
      )}
      <div className="two">
        <Campo rotulo={despesa ? "Data da compra" : "Data"}><input className="input" type="date" value={f.data} onChange={set("data")} /></Campo>
        <Campo rotulo="Mês de cobrança">
          <input className="input" type="month" value={f.competencia} disabled={travada}
            onChange={(e) => e.target.value && mudar({ competencia: e.target.value, manual: true })} />
        </Campo>
      </div>
      {travada ? (
        <p className="hint" style={{ textAlign: "left" }}>Gerado por recorrência: o mês de cobrança é fixo e editar aqui não altera a regra.</p>
      ) : f.manual && f.competencia !== auto ? (
        <p className="hint" style={{ textAlign: "left" }}>
          Pela data{f.cartaoId ? " e pelo fechamento do cartão" : ""}, o mês seria {nomeCompetencia(auto)}.{" "}
          <button type="button" className="btn" style={{ padding: "2px 8px" }} onClick={() => mudar({ competencia: auto, manual: false })}>Usar {nomeCompetencia(auto)}</button>
        </p>
      ) : f.cartaoId ? (
        <p className="hint" style={{ textAlign: "left" }}>Mês de cobrança calculado pelo fechamento do cartão. Você pode trocá-lo.</p>
      ) : null}
      {!lancamento && (
        <>
          <Campo rotulo="Repetição">
            <select className="input" value={f.repeticao} onChange={(e) => mudar({ repeticao: e.target.value as Repeticao })}>
              <option value="nenhuma">Não repete</option>
              <option value="mensal">Todo mês, sem data para acabar</option>
              <option value="parcelado">Por um número de meses (parcelado)</option>
            </select>
          </Campo>
          {f.repeticao === "parcelado" && (
            <>
              <div className="two">
                <Campo rotulo="Total de parcelas"><input className="input" type="number" min={2} value={f.parcelas} onChange={set("parcelas")} placeholder="Ex.: 4" /></Campo>
                <Campo rotulo="Esta é a parcela"><input className="input" type="number" min={1} value={f.parcelaAtual} onChange={set("parcelaAtual")} /></Campo>
              </div>
              <p className="hint" style={{ textAlign: "left" }}>
                {parcelas >= 2 && atual <= parcelas
                  ? atual >= parcelas
                    ? "É a última parcela: nada será repetido."
                    : `Este lançamento é a parcela ${atual}/${parcelas}; as outras ${parcelas - atual} entram nos meses seguintes e a recorrência é excluída depois da última.`
                  : "Informe o total de parcelas e qual delas é esta (compra em andamento: 4 de 5, por exemplo)."}
              </p>
            </>
          )}
        </>
      )}
      {erro && <div className="erro-box">{erro}</div>}
    </Modal>
  );
}
