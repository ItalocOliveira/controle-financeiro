import { loginSchema, type SessaoDTO } from "../dto/auth.dto";
import { validar } from "../lib/validar";
import type { AuthService } from "../services/auth.service";

export class AuthController {
  constructor(private readonly service: AuthService) {}

  /** valida credenciais; quem chama (rota/ação) abre a sessão com o resultado */
  login(entrada: unknown, origem: string): Promise<SessaoDTO> {
    return this.service.autenticar(validar(loginSchema, entrada), origem);
  }
}
