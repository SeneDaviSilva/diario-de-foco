export function translateAuthError(message?: string | null): string {
  if (!message) {
    return "Não foi possível concluir a ação. Tente novamente.";
  }

  const normalized = message.toLowerCase();

  if (normalized.includes("invalid login credentials")) {
    return "E-mail ou senha incorretos.";
  }

  if (normalized.includes("email not confirmed")) {
    return "Confirme seu e-mail antes de entrar. Verifique sua caixa de entrada e o spam.";
  }

  if (
    normalized.includes("user already registered") ||
    normalized.includes("already been registered")
  ) {
    return "Já existe uma conta cadastrada com este e-mail.";
  }

  if (normalized.includes("password should be at least")) {
    return "A senha precisa ter pelo menos 6 caracteres.";
  }

  if (
    normalized.includes("rate limit") ||
    normalized.includes("too many requests") ||
    normalized.includes("for security purposes")
  ) {
    return "Muitas tentativas em pouco tempo. Aguarde alguns segundos e tente novamente.";
  }

  if (normalized.includes("invalid email")) {
    return "Digite um endereço de e-mail válido.";
  }

  if (
    normalized.includes("auth session missing") ||
    normalized.includes("session expired")
  ) {
    return "Sua sessão expirou. Solicite um novo link de recuperação.";
  }

  if (
    normalized.includes("new password should be different") ||
    normalized.includes("same password")
  ) {
    return "A nova senha precisa ser diferente da senha atual.";
  }

  return "Ocorreu um erro na autenticação. Tente novamente em instantes.";
}
