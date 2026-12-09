/** Erros de domínio: os controllers os traduzem em status HTTP. */
export class AppError extends Error {
  constructor(
    message: string,
    public readonly status: number = 400,
    public readonly code: string = "erro",
    public readonly details?: unknown,
  ) {
    super(message);
  }
}
export class NotFoundError extends AppError {
  constructor(recurso: string) {
    super(`${recurso} não encontrado(a).`, 404, "nao_encontrado");
  }
}
export class ValidationError extends AppError {
  constructor(details: unknown) {
    super("Dados inválidos.", 422, "validacao", details);
  }
}
export class UnauthorizedError extends AppError {
  constructor(message = "Não autenticado.") {
    super(message, 401, "nao_autenticado");
  }
}
export class ConflictError extends AppError {
  constructor(message: string) {
    super(message, 409, "conflito");
  }
}
