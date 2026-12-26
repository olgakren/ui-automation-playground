/** The only account. It is written on the page. */
export const DEMO_EMAIL = 'mia.hart@example.com'
export const DEMO_PASSWORD = 'Playground1'

export function isDemoAccount(email: string, password: string) {
  return email.toLowerCase() === DEMO_EMAIL && password === DEMO_PASSWORD
}

export function emailError(email: string) {
  if (email === '') return 'Enter your email.'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    return 'Enter a valid email, like name@example.com.'
  return null
}

export function passwordError(password: string) {
  return password === '' ? 'Enter your password.' : null
}
