import type { Metadata } from "next";
import { Suspense } from "react";
import { FormLogin } from "./form-login";

export const metadata: Metadata = { title: "Entrar" };

export default function LoginPage() {
  return (
    <section id="login">
      <Suspense>
        <FormLogin />
      </Suspense>
    </section>
  );
}
