import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const aqui = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      "@": aqui("./src"),
      // o pacote só existe para falhar se um módulo de servidor for importado no cliente; nos testes não faz nada
      "server-only": aqui("./tests/stubs/server-only.ts"),
    },
  },
  test: {
    include: ["tests/**/*.test.ts"],
    environment: "node",
    // cada arquivo de integração sobe o seu próprio Postgres em memória (PGlite) e aplica as migrations
    testTimeout: 30_000,
    hookTimeout: 60_000,
    env: {
      // regras de negócio fixas, independentes do .env.local de quem roda
      NOME_EMPRESA: "Empresa Teste",
      RESERVA_PERCENTUAL: "5",
      RESERVA_SOBRE_LUCRO_DESDE: "2026-01",
      TZ: "America/Sao_Paulo",
    },
  },
});
