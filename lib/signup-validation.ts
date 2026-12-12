/** What the sign-up form checks before sending, mirroring the server rules. */
export type SignupFields = { name: string; email: string; password: string; phone?: string };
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

export const PHONE_EXAMPLE = "(11) 98765-4321";

/** Optional phone: empty is fine; otherwise DDD + number, as the server stores it. */
export function phoneError(value: string): string | undefined {
  const phone = value.trim();
  if (!phone) return undefined;
  if (!/^[0-9+()\-.\s]+$/.test(phone))
    return `Use só números no telefone, com DDD (ex.: ${PHONE_EXAMPLE}).`;
  const digits = phone.replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "");
  if (digits.length < 10) {
    const missing = 10 - digits.length;
    return `Telefone com DDD: falta${missing === 1 ? "" : "m"} ${missing} número${missing === 1 ? "" : "s"} (ex.: ${PHONE_EXAMPLE}).`;
  }
  if (digits.length > 11) return `Confira o telefone: são 10 ou 11 números com o DDD (ex.: ${PHONE_EXAMPLE}).`;
  return undefined;
}

/** CEP with 8 numbers; says how many are missing while typing stops short. */
export function postalCodeError(value: string): string | undefined {
  const digits = value.replace(/\D/g, "");
  if (!digits) return "Informe o CEP.";
  if (digits.length < 8) {
    const missing = 8 - digits.length;
    return `O CEP tem 8 números (falta${missing === 1 ? "" : "m"} ${missing}).`;
  }
  return undefined;
}

/** The 8-number password reset code. */
export function resetCodeError(value: string): string | undefined {
  const code = value.trim();
  if (!code) return "Informe o código de 8 números.";
  if (/\D/.test(code)) return "O código tem só números.";
  if (code.length < 8) {
    const missing = 8 - code.length;
    return `O código tem 8 números (falta${missing === 1 ? "" : "m"} ${missing}).`;
  }
  return undefined;
}

/** A new password: the sign-up rule, and different from the current one. */
export function newPasswordError(next: string, current?: string): string | undefined {
  const base = passwordError(next);
  if (base) return base;
  if (current && next === current) return "A nova senha precisa ser diferente da atual.";
  return undefined;
}

export type AddressFields = {
  recipientName: string;
  postalCode: string;
  street: string;
  number: string;
  neighborhood: string;
  city: string;
  state: string;
};
export type AddressFieldErrors = Partial<Record<keyof AddressFields, string>>;

/** The address form checks, mirroring the server schema. */
export function addressFieldErrors(fields: AddressFields): AddressFieldErrors {
  const errors: AddressFieldErrors = {};
  if (fields.recipientName.trim().length < 2) errors.recipientName = "Informe o nome de quem recebe.";
  const cep = postalCodeError(fields.postalCode);
  if (cep) errors.postalCode = cep;
  if (fields.street.trim().length < 2) errors.street = "Informe a rua.";
  if (!fields.number.trim()) errors.number = "Informe o número (ou S/N).";
  if (fields.neighborhood.trim().length < 2) errors.neighborhood = "Informe o bairro.";
  if (fields.city.trim().length < 2) errors.city = "Informe a cidade.";
  if (!/^[A-Za-z]{2}$/.test(fields.state.trim())) errors.state = "Use a sigla com 2 letras (ex.: SP).";
  return errors;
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
  const phone = fields.phone === undefined ? undefined : phoneError(fields.phone);
  if (phone) errors.phone = phone;
  return errors;
}

const FIELD_LABEL: Record<keyof SignupFields, string> = {
  name: "o nome",
  email: "o e-mail",
  phone: "o telefone",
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
    // The unticked terms box is named too, so it is not the next surprise (R3-05).
    return acceptedLegal
      ? `Para continuar, confira ${list}.`
      : `Para continuar, confira ${list} e marque a caixa dos Termos de uso e da Política de privacidade.`;
  }
  if (!acceptedLegal)
    return "Para continuar, marque que você leu e aceita os Termos de uso e a Política de privacidade.";
  return undefined;
}
