import type { z } from "zod";
import { ValidationError } from "./errors";

/** valida a entrada contra o DTO; erros viram ValidationError (422) com os campos */
export function validar<S extends z.ZodType>(schema: S, entrada: unknown): z.infer<S> {
  const r = schema.safeParse(entrada);
  if (!r.success) {
    throw new ValidationError(
      r.error.issues.map((i) => ({ campo: i.path.join("."), mensagem: i.message })),
    );
  }
  return r.data;
}
