/** What the sign-up form checks before sending, mirroring the server rules. */
export type SignupFields = { name: string; email: string; password: string };
export type SignupFieldErrors = Partial<Record<keyof SignupFields, string>>;

export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 72;

const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function emailError(value: string): string | undefined {
  const email = value.trim();
  if (!email) return "Informe seu e-mail.";
  if (/\s/.test(email)) return "Tire os espaços do e-mail.";
  if (!email.includes("@")) return "Falta o @ no e-mail (ex.: nome@gmail.com).";
  if (!EMAIL_SHAPE.test(email))
    return "Confira o final do e-mail, depois do @ (ex.: @gmail.com).";
  return undefined;
}

export function passwordError(value: string): string | undefined {
  if (!value) return `Crie uma senha com pelo menos ${PASSWORD_MIN} caracteres.`;
  if (value.length < PASSWORD_MIN) {
    const missing = PASSWORD_MIN - value.length;
    return `A senha precisa ter pelo menos ${PASSWORD_MIN} caracteres (falta${missing === 1 ? "" : "m"} ${missing}).`;
  }
  if (value.length > PASSWORD_MAX)
    return `A senha pode ter no máximo ${PASSWORD_MAX} caracteres.`;
  return undefined;
}

export function nameError(value: string): string | undefined {
  const name = value.trim();
  if (!name) return "Informe seu nome.";
  if (name.length < 2) return "O nome precisa ter pelo menos 2 letras.";
  return undefined;
}

/** Field-by-field messages; an empty object means the form can be sent. */
export function signupFieldErrors(fields: SignupFields): SignupFieldErrors {
  const errors: SignupFieldErrors = {};
  const name = nameError(fields.name);
  const email = emailError(fields.email);
  const password = passwordError(fields.password);
  if (name) errors.name = name;
  if (email) errors.email = email;
  if (password) errors.password = password;
  return errors;
}

const FIELD_LABEL: Record<keyof SignupFields, string> = {
  name: "o nome",
  email: "o e-mail",
  password: "a senha",
};

/** One line next to the button saying what still blocks it. */
export function signupBlockerSummary(
  errors: SignupFieldErrors,
  acceptedLegal: boolean,
): string | undefined {
  const fields = (Object.keys(FIELD_LABEL) as (keyof SignupFields)[]).filter(
    (key) => errors[key],
  );
  if (fields.length) {
    const names = fields.map((key) => FIELD_LABEL[key]);
    const list =
      names.length === 1
        ? names[0]
        : `${names.slice(0, -1).join(", ")} e ${names[names.length - 1]}`;
    return `Para continuar, confira ${list}.`;
  }
  if (!acceptedLegal)
    return "Para continuar, marque que você leu e aceita os Termos de uso e a Política de privacidade.";
  return undefined;
}
