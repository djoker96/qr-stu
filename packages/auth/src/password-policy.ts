export const PASSWORD_MIN_LENGTH = 8;

export function getPasswordRules(password: string) {
  return {
    minLength: password.length >= PASSWORD_MIN_LENGTH,
    uppercase: /\p{Lu}/u.test(password),
    number: /\p{N}/u.test(password),
    special: /[^\p{L}\p{N}\s]/u.test(password),
  };
}

export function isPasswordValid(password: string): boolean {
  return Object.values(getPasswordRules(password)).every(Boolean);
}
