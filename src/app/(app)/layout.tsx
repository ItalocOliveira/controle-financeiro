import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Shell } from "@/components/shell";
import { sessaoAtual } from "@/server/auth/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  // o proxy já barra quem não tem sessão; esta checagem é a defesa em profundidade
  if (!(await sessaoAtual())) redirect("/login");
  return (
    <Suspense>
      <Shell>{children}</Shell>
    </Suspense>
  );
}
