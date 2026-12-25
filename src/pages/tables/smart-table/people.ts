export type Person = {
  id: number
  firstName: string
  lastName: string
  username: string
  email: string
  age: number
}

/** The fields a user can edit, in the order of the columns. */
export const FIELDS = ['firstName', 'lastName', 'username', 'email', 'age'] as const

export type Field = (typeof FIELDS)[number]
/** What the inputs hold: always text, also for the age. */
export type FieldValues = Record<Field, string>
export type FieldErrors = Partial<Record<Field, string>>

export const COLUMN_LABELS: Record<keyof Person, string> = {
  id: 'ID',
  firstName: 'First name',
  lastName: 'Last name',
  username: 'Username',
  email: 'E-mail',
  age: 'Age',
}

export const EMPTY_VALUES: FieldValues = {
  firstName: '',
  lastName: '',
  username: '',
  email: '',
  age: '',
}

// PLAYGROUND-CHALLENGE: two people are called Ann Lee, and "Edit Ann Lee, ID 2" is inside
// "Edit Ann Lee, ID 21": trains exact: true and telling rows apart by ID.
// Page design: people do share names, and only the ID is unique.
//
// ID 18 is "snow.alice", so that sorting by username differs from sorting by first name.
const SEED: [firstName: string, lastName: string, age: number, username?: string][] = [
  ['Mia', 'Hart', 34],
  ['Ann', 'Lee', 28],
  ['Oscar', 'Brook', 45],
  ['Lena', 'Fields', 28],
  ['Hugo', 'Marsh', 61],
  ['Nora', 'Stone', 39],
  ['Felix', 'Wood', 22],
  ['Iris', 'Vale', 53],
  ['Theo', 'Banks', 47],
  ['Clara', 'Moss', 31],
  ['Joel', 'Reed', 19],
  ['Eva', 'Frost', 66],
  ['Liam', 'Glen', 42],
  ['Ruby', 'Lane', 25],
  ['Max', 'Pond', 58],
  ['Sofia', 'Dale', 37],
  ['Otto', 'Hill', 73],
  ['Alice', 'Snow', 30, 'snow.alice'],
  ['Ben', 'Rivers', 49],
  ['Zoe', 'Ash', 21],
  ['Ann', 'Lee', 52, 'ann.lee2'],
  ['Paul', 'Meadow', 34],
  ['Ida', 'North', 99],
  ['Leo', 'Bright', 18],
  ['Vera', 'Field', 64],
]

export const INITIAL_PEOPLE: Person[] = SEED.map(([firstName, lastName, age, name], index) => {
  const username = name ?? `${firstName}.${lastName}`.toLowerCase()
  return { id: index + 1, firstName, lastName, username, email: `${username}@example.com`, age }
})

/** "Ann Lee, ID 2": the name alone is not unique. */
export const describePerson = ({ firstName, lastName, id }: Person) =>
  `${firstName} ${lastName}, ID ${id}`

export const toValues = ({ firstName, lastName, username, email, age }: Person): FieldValues => ({
  firstName,
  lastName,
  username,
  email,
  age: String(age),
})

export const trimValues = (values: FieldValues): FieldValues => ({
  firstName: values.firstName.trim(),
  lastName: values.lastName.trim(),
  username: values.username.trim(),
  email: values.email.trim(),
  age: values.age.trim(),
})

function validateUsername(username: string, others: Person[]) {
  if (!username) return 'Enter a username'
  if (!/^[A-Za-z0-9._-]{3,20}$/.test(username)) {
    return 'Use 3 to 20 letters, digits, dots, hyphens or underscores'
  }
  const lowerCased = username.toLowerCase()
  if (others.some((person) => person.username.toLowerCase() === lowerCased)) {
    return 'This username is already taken'
  }
}

function validateEmail(email: string) {
  if (!email) return 'Enter an e-mail address'
  if (email.length > 60) return 'Use 60 characters or fewer'
  if (!/^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(email)) {
    return 'Enter an e-mail address like name@example.com'
  }
}

function validateName(name: string, emptyError: string) {
  if (!name) return emptyError
  if (name.length > 40) return 'Use 40 characters or fewer'
}

/** Expects trimmed values. `others` is everybody except the person being edited. */
export function validate(values: FieldValues, others: Person[]): FieldErrors {
  return {
    firstName: validateName(values.firstName, 'Enter a first name'),
    lastName: validateName(values.lastName, 'Enter a last name'),
    username: validateUsername(values.username, others),
    email: validateEmail(values.email),
    age: /^(1[89]|[2-9]\d)$/.test(values.age) ? undefined : 'Enter a whole number from 18 to 99',
  }
}
