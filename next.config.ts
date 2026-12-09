import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // pacotes nativos / com WASM ficam fora do bundle do servidor
  serverExternalPackages: ["@electric-sql/pglite", "@node-rs/argon2", "postgres"],
  // o logo é lido do disco ao gerar o PDF do relatório
  outputFileTracingIncludes: { "/api/relatorios/mes": ["./public/logo.png"] },
};

export default nextConfig;
