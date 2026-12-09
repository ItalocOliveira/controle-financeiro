import { hash, verify } from "@node-rs/argon2";
import type { CriarUsuarioDTO, LoginDTO, SessaoDTO } from "../dto/auth.dto";
import { AppError, ConflictError, UnauthorizedError } from "../lib/errors";
import type { UsuarioRepository } from "../repositories/usuario.repository";

const MAX_TENTATIVAS = 5;
const JANELA_MS = 15 * 60_000;

export class AuthService {
  /** tentativas falhas por chave (e-mail + IP). Em memória: limita força bruta por instância. */
  private tentativas = new Map<string, { n: number; desde: number }>();

  constructor(private readonly usuarios: UsuarioRepository) {}

  async autenticar(dto: LoginDTO, origem: string): Promise<SessaoDTO> {
    const chave = `${dto.email}|${origem}`;
    const t = this.tentativas.get(chave);
    if (t && Date.now() - t.desde < JANELA_MS && t.n >= MAX_TENTATIVAS) {
      throw new AppError("Muitas tentativas. Aguarde alguns minutos.", 429, "muitas_tentativas");
    }
    const u = await this.usuarios.buscarPorEmail(dto.email);
    const ok = u ? await verify(u.senhaHash, dto.senha) : false;
    if (!u || !ok) {
      const atual = t && Date.now() - t.desde < JANELA_MS ? t : { n: 0, desde: Date.now() };
      this.tentativas.set(chave, { ...atual, n: atual.n + 1 });
      throw new UnauthorizedError("E-mail ou senha incorretos.");
    }
    this.tentativas.delete(chave);
    return { usuarioId: u.id, nome: u.nome, email: u.email };
  }

  async criarUsuario(dto: CriarUsuarioDTO) {
    if (await this.usuarios.buscarPorEmail(dto.email)) throw new ConflictError("E-mail já cadastrado.");
    const senhaHash = await hash(dto.senha);
    const u = await this.usuarios.criar({ nome: dto.nome, email: dto.email, senhaHash });
    return { usuarioId: u.id, nome: u.nome, email: u.email } satisfies SessaoDTO;
  }
}
