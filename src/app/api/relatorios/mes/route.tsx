import { renderToBuffer } from "@react-pdf/renderer";
import { NextResponse } from "next/server";
import { exigirSessao } from "@/server/auth/session";
import { container } from "@/server/container";
import { AppError } from "@/server/lib/errors";
import { RelatorioMesPdf } from "@/server/relatorios/relatorio-pdf";

/** GET ?competencia=AAAA-MM&escopo=pessoal|empresa&detalhe=0|1 → PDF do mês para download */
export async function GET(req: Request) {
  try {
    const sessao = await exigirSessao();
    const q = new URL(req.url).searchParams;
    const r = await container.relatorios.mes(
      { competencia: q.get("competencia"), escopo: q.get("escopo"), detalhe: q.get("detalhe") },
      { id: sessao.usuarioId, nome: sessao.nome },
    );
    const pdf = await renderToBuffer(<RelatorioMesPdf r={r} />);
    return new Response(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="relatorio-${r.escopo}-${r.competencia}.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    if (e instanceof AppError) return NextResponse.json({ erro: e.message, codigo: e.code, detalhes: e.details }, { status: e.status });
    console.error(e);
    return NextResponse.json({ erro: "Erro ao gerar o PDF.", codigo: "interno" }, { status: 500 });
  }
}
