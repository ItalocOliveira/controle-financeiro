"use client";

/** chamada à API REST; lança Error com a mensagem do servidor (e detalhes de validação) */
export async function api<T = unknown>(caminho: string, metodo = "GET", corpo?: unknown): Promise<T> {
  const r = await fetch(caminho, {
    method: metodo,
    headers: corpo !== undefined ? { "content-type": "application/json" } : undefined,
    body: corpo !== undefined ? JSON.stringify(corpo) : undefined,
  });
  if (r.status === 401 && !caminho.startsWith("/api/auth")) {
    window.location.href = "/login";
    throw new Error("Sessão expirada.");
  }
  if (r.status === 204) return undefined as T;
  const json = await r.json().catch(() => ({}));
  if (!r.ok) {
    const det = Array.isArray(json.detalhes) ? " " + json.detalhes.map((d: { mensagem: string }) => d.mensagem).join(" ") : "";
    throw new Error((json.erro ?? "Erro inesperado.") + det);
  }
  return json as T;
}
