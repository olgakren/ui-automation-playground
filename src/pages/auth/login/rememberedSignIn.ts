import { DEMO_EMAIL } from './account'

const KEY = 'ui-automation-playground:signed-in'

// Every access is in a `try`: the browser can block localStorage. The user is then signed in for
// this visit only.

/** Any value but the account's email is ignored and left alone. */
export function isRemembered() {
  try {
    return localStorage.getItem(KEY) === DEMO_EMAIL
  } catch {
    return false
  }
}

export function remember() {
  try {
    localStorage.setItem(KEY, DEMO_EMAIL)
  } catch {
    // Signed in for this visit only.
  }
}

export function forget() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    // Nothing could be stored either.
  }
}
