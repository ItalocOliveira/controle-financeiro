import { z } from "zod";

export const loginSchema = z.object({
  email: z.email("E-mail inválido.").trim().toLowerCase(),
  senha: z.string().min(1, "Informe a senha."),
});
export type LoginDTO = z.infer<typeof loginSchema>;

export const criarUsuarioSchema = z.object({
  nome: z.string().trim().min(1),
  email: z.email().trim().toLowerCase(),
  senha: z.string().min(10, "A senha precisa de pelo menos 10 caracteres."),
});
export type CriarUsuarioDTO = z.infer<typeof criarUsuarioSchema>;

export interface SessaoDTO {
  usuarioId: string;
  nome: string;
  email: string;
}
