/** The demo account of the Login page. Its email is the only one already taken. */
const TAKEN_EMAIL = 'mia.hart@example.com'

export type Registration = {
  name: string
  email: string
  password: string
  repeat: string
  isAccepted: boolean
  /** The answer to the last request, about `email` as it is now. A changed email clears it. */
  isEmailTaken: boolean
}

export const EMPTY_REGISTRATION: Registration = {
  name: '',
  email: '',
  password: '',
  repeat: '',
  isAccepted: false,
  isEmailTaken: false,
}

/** In the order of the form: a failed submit moves focus to the first invalid one. */
export const FIELDS = ['name', 'email', 'password', 'repeat', 'terms'] as const
export type Field = (typeof FIELDS)[number]

/** What the simulated server knows. */
export function isTaken(email: string) {
  return email.toLowerCase() === TAKEN_EMAIL
}

export function findError(field: Field, registration: Registration): string | null {
  const { name, email, password, repeat, isAccepted, isEmailTaken } = registration
  switch (field) {
    case 'name':
      return name.trim() === '' ? 'Enter your full name.' : null
    case 'email':
      return isEmailTaken ? 'This email is already taken.' : emailError(email)
    case 'password':
      return passwordError(password)
    case 'repeat':
      if (repeat === '') return 'Repeat the password.'
      return repeat === password ? null : 'The passwords do not match.'
    case 'terms':
      return isAccepted ? null : 'Accept the terms to continue.'
  }
}

function emailError(email: string) {
  if (email === '') return 'Enter your email.'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    return 'Enter a valid email, like name@example.com.'
  return null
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
