export type Passwords = {
  password: string
  repeat: string
}

export const EMPTY_PASSWORDS: Passwords = { password: '', repeat: '' }

/** In the order of the form: a failed submit moves focus to the first invalid one. */
export const FIELDS = ['password', 'repeat'] as const
export type Field = (typeof FIELDS)[number]

export function findError(field: Field, { password, repeat }: Passwords): string | null {
  if (field === 'password') return passwordError(password)
  if (repeat === '') return 'Repeat the password.'
  return repeat === password ? null : 'The passwords do not match.'
}

/** The first broken rule. */
function passwordError(password: string) {
  if (password === '') return 'Enter a password.'
  if (password.length < 8) return 'Use at least 8 characters.'
  if (!/\p{Lu}/u.test(password)) return 'Add an uppercase letter.'
  if (!/\p{Ll}/u.test(password)) return 'Add a lowercase letter.'
  if (!/[0-9]/.test(password)) return 'Add a number.'
  return null
}
