import {
  Alert,
  Button,
  Card,
  Checkbox,
  Grid,
  Group,
  List,
  PasswordInput,
  Radio,
  SimpleGrid,
  Stack,
  Text,
  Textarea,
  TextInput,
  Title,
} from '@mantine/core'
import { useId, useState, type FormEvent, type ReactNode } from 'react'

/** One line of a submitted-values summary: [field name, shown value]. */
type SummaryEntry = [string, string]

function show(value: string): string {
  return value.trim() === '' ? '(empty)' : value
}

function maskPassword(value: string): string {
  return value === '' ? '(empty)' : `(hidden, ${value.length} characters)`
}

function yesNo(value: boolean): string {
  return value ? 'Yes' : 'No'
}

/** Shows what the form sent. Rendered inside the form so tests can scope to it. */
function SubmitResult({ entries }: { entries: SummaryEntry[] | null }) {
  if (!entries) return null
  return (
    <Alert role="status" color="teal" variant="light" title="Form submitted">
      <List size="sm" spacing={2}>
        {entries.map(([name, value]) => (
          <List.Item key={name}>
            {name}: {value}
          </List.Item>
        ))}
      </List>
    </Alert>
  )
}

/**
 * A card with an h2 heading and a <form> whose accessible name is that heading,
 * so each form can be located with getByRole('form', { name: ... }).
 */
function FormCard({
  title,
  description,
  onSubmit,
  children,
}: {
  title: string
  description: string
  onSubmit: () => void
  children: ReactNode
}) {
  const headingId = useId()
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    onSubmit()
  }
  return (
    <Card withBorder radius="md" padding="lg" h="100%">
      <Title order={2} size="h4" id={headingId}>
        {title}
      </Title>
      <Text size="sm" c="dimmed" mb="md">
        {description}
      </Text>
      <form aria-labelledby={headingId} onSubmit={handleSubmit} noValidate>
        {children}
      </form>
    </Card>
  )
}

// ---------------------------------------------------------------------------
// 1. Inline form
// ---------------------------------------------------------------------------

function InlineForm() {
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [remember, setRemember] = useState(false)
  const [result, setResult] = useState<SummaryEntry[] | null>(null)

  return (
    <FormCard
      title="Inline form"
      description="All fields in one row."
      onSubmit={() =>
        setResult([
          ['Full name', show(fullName)],
          ['Email', show(email)],
          ['Remember me', yesNo(remember)],
        ])
      }
    >
      <Stack gap="md">
        <Group align="center" gap="sm">
          {/* PLAYGROUND-CHALLENGE: inputs have no visible label, only aria-label + placeholder — trains getByLabel vs getByPlaceholder on the same field */}
          <TextInput
            aria-label="Full name"
            placeholder="Jane Doe"
            value={fullName}
            onChange={(e) => setFullName(e.currentTarget.value)}
          />
          {/* PLAYGROUND-CHALLENGE: "Email" also exists in other forms — trains scoping locators to the right form */}
          <TextInput
            aria-label="Email"
            type="email"
            placeholder="jane@example.test"
            value={email}
            onChange={(e) => setEmail(e.currentTarget.value)}
          />
          {/* PLAYGROUND-CHALLENGE: "Remember me" also exists in the Horizontal form — trains scoping checkbox locators */}
          <Checkbox
            label="Remember me"
            checked={remember}
            onChange={(e) => setRemember(e.currentTarget.checked)}
          />
          {/* PLAYGROUND-CHALLENGE: several forms have a "Submit" button — trains scoping button locators */}
          <Button type="submit">Submit</Button>
        </Group>
        <SubmitResult entries={result} />
      </Stack>
    </FormCard>
  )
}

// ---------------------------------------------------------------------------
// 2. Using the Grid (with radios, one disabled)
// ---------------------------------------------------------------------------

function GridForm() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [delivery, setDelivery] = useState('standard')
  const [result, setResult] = useState<SummaryEntry[] | null>(null)

  const deliveryLabels: Record<string, string> = {
    standard: 'Standard',
    express: 'Express',
    overnight: 'Overnight',
  }

  return (
    <FormCard
      title="Using the Grid"
      description="Fields arranged in a two-column grid, with a radio group."
      onSubmit={() =>
        setResult([
          ['Email', show(email)],
          ['Password', maskPassword(password)],
          ['Delivery speed', deliveryLabels[delivery] ?? delivery],
        ])
      }
    >
      <Stack gap="md">
        <SimpleGrid cols={{ base: 1, xs: 2 }} spacing="sm">
          <TextInput
            label="Email"
            type="email"
            placeholder="alex@example.test"
            value={email}
            onChange={(e) => setEmail(e.currentTarget.value)}
          />
          {/* PLAYGROUND-CHALLENGE: "Password" also exists in other forms — trains scoping locators to the right form */}
          {/* PLAYGROUND-CHALLENGE: getByLabel('Password') matches by substring, ignoring case, so it
              also hits the "Toggle password visibility" button: trains exact: true or
              getByRole('textbox', { name: 'Password' }) for the input, and getByRole('button')
              for the toggle.
              Page design: the name is Mantine's default, kept on purpose. Real sites name such
              toggles "Show password" or similar, and any clear name contains "password"; a name
              without it would only remove the challenge and be less clear to screen-reader users. */}
          <PasswordInput
            visibilityToggleFocusable
            label="Password"
            placeholder="Your password"
            value={password}
            onChange={(e) => setPassword(e.currentTarget.value)}
          />
        </SimpleGrid>
        <Radio.Group
          label="Delivery speed"
          description="Overnight delivery is currently unavailable."
          value={delivery}
          onChange={setDelivery}
        >
          <Group mt="xs" gap="lg">
            <Radio value="standard" label="Standard" />
            <Radio value="express" label="Express" />
            {/* PLAYGROUND-CHALLENGE: a disabled radio option — trains asserting toBeDisabled and that it cannot be selected */}
            <Radio value="overnight" label="Overnight" disabled />
          </Group>
        </Radio.Group>
        <Group>
          <Button type="submit">Sign in</Button>
        </Group>
        <SubmitResult entries={result} />
      </Stack>
    </FormCard>
  )
}

// ---------------------------------------------------------------------------
// 3. Form without labels
// ---------------------------------------------------------------------------

function NoLabelsForm() {
  const [recipient, setRecipient] = useState('')
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const [result, setResult] = useState<SummaryEntry[] | null>(null)

  return (
    <FormCard
      title="Form without labels"
      description="Only placeholders describe the fields."
      onSubmit={() =>
        setResult([
          ['Recipient', show(recipient)],
          ['Subject', show(subject)],
          ['Message', show(message)],
        ])
      }
    >
      <Stack gap="sm">
        {/* PLAYGROUND-CHALLENGE: no labels at all (no <label>, no aria-label) — trains getByPlaceholder; the placeholder disappears once text is typed */}
        <TextInput
          placeholder="Recipient"
          value={recipient}
          onChange={(e) => setRecipient(e.currentTarget.value)}
        />
        <TextInput
          placeholder="Subject"
          value={subject}
          onChange={(e) => setSubject(e.currentTarget.value)}
        />
        <Textarea
          placeholder="Message"
          minRows={3}
          autosize
          value={message}
          onChange={(e) => setMessage(e.currentTarget.value)}
        />
        <Group>
          <Button type="submit">Send</Button>
        </Group>
        <SubmitResult entries={result} />
      </Stack>
    </FormCard>
  )
}

// ---------------------------------------------------------------------------
// 4. Basic form (with checkbox)
// ---------------------------------------------------------------------------

function BasicForm() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [newsletter, setNewsletter] = useState(false)
  const [result, setResult] = useState<SummaryEntry[] | null>(null)

  return (
    <FormCard
      title="Basic form"
      description="Stacked fields with a checkbox."
      onSubmit={() =>
        setResult([
          ['Email', show(email)],
          ['Password', maskPassword(password)],
          ['Subscribe to newsletter', yesNo(newsletter)],
        ])
      }
    >
      <Stack gap="sm">
        <TextInput
          label="Email"
          description="We will never share your email."
          type="email"
          placeholder="sam@example.test"
          value={email}
          onChange={(e) => setEmail(e.currentTarget.value)}
        />
        {/* PLAYGROUND-CHALLENGE: getByLabel('Password') matches by substring, ignoring case, so it
            also hits the "Toggle password visibility" button: trains exact: true or
            getByRole('textbox', { name: 'Password' }) for the input, and getByRole('button')
            for the toggle.
            Page design: the name is Mantine's default, kept on purpose. Real sites name such
            toggles "Show password" or similar, and any clear name contains "password"; a name
            without it would only remove the challenge and be less clear to screen-reader users. */}
        <PasswordInput
          visibilityToggleFocusable
          label="Password"
          placeholder="Your password"
          value={password}
          onChange={(e) => setPassword(e.currentTarget.value)}
        />
        <Checkbox
          label="Subscribe to newsletter"
          checked={newsletter}
          onChange={(e) => setNewsletter(e.currentTarget.checked)}
        />
        <Group>
          <Button type="submit">Submit</Button>
        </Group>
        <SubmitResult entries={result} />
      </Stack>
    </FormCard>
  )
}

// ---------------------------------------------------------------------------
// 5. Block form
// ---------------------------------------------------------------------------

function BlockForm() {
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [email, setEmail] = useState('')
  const [website, setWebsite] = useState('')
  const [result, setResult] = useState<SummaryEntry[] | null>(null)

  return (
    <FormCard
      title="Block form"
      description="Full-width blocks of fields, two per row."
      onSubmit={() =>
        setResult([
          ['First name', show(firstName)],
          ['Last name', show(lastName)],
          ['Email', show(email)],
          ['Website', show(website)],
        ])
      }
    >
      <Stack gap="sm">
        <SimpleGrid cols={{ base: 1, xs: 2 }} spacing="sm">
          <TextInput
            label="First name"
            placeholder="Robin"
            value={firstName}
            onChange={(e) => setFirstName(e.currentTarget.value)}
          />
          <TextInput
            label="Last name"
            placeholder="Fairweather"
            value={lastName}
            onChange={(e) => setLastName(e.currentTarget.value)}
          />
          <TextInput
            label="Email"
            type="email"
            placeholder="robin@example.test"
            value={email}
            onChange={(e) => setEmail(e.currentTarget.value)}
          />
          <TextInput
            label="Website"
            type="url"
            placeholder="https://robin.example.test"
            value={website}
            onChange={(e) => setWebsite(e.currentTarget.value)}
          />
        </SimpleGrid>
        <Button type="submit" fullWidth>
          Submit
        </Button>
        <SubmitResult entries={result} />
      </Stack>
    </FormCard>
  )
}

// ---------------------------------------------------------------------------
// 6. Horizontal form (labels to the left)
// ---------------------------------------------------------------------------

function HorizontalRow({
  label,
  inputId,
  children,
}: {
  label: string
  inputId: string
  children: ReactNode
}) {
  return (
    <Grid align="center" gap="sm">
      <Grid.Col span={{ base: 12, xs: 3 }}>
        <Text component="label" htmlFor={inputId} size="sm" fw={500}>
          {label}
        </Text>
      </Grid.Col>
      <Grid.Col span={{ base: 12, xs: 9 }}>{children}</Grid.Col>
    </Grid>
  )
}

function HorizontalForm() {
  const emailId = useId()
  const passwordId = useId()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(false)
  const [result, setResult] = useState<SummaryEntry[] | null>(null)

  return (
    <FormCard
      title="Horizontal form"
      description="Labels sit to the left of the inputs."
      onSubmit={() =>
        setResult([
          ['Email', show(email)],
          ['Password', maskPassword(password)],
          ['Remember me', yesNo(remember)],
        ])
      }
    >
      <Stack gap="sm">
        {/* PLAYGROUND-CHALLENGE: the label is a separate element in another grid column, linked only by for/id — trains getByLabel when label and input are not siblings */}
        <HorizontalRow label="Email" inputId={emailId}>
          <TextInput
            id={emailId}
            type="email"
            placeholder="casey@example.test"
            value={email}
            onChange={(e) => setEmail(e.currentTarget.value)}
          />
        </HorizontalRow>
        <HorizontalRow label="Password" inputId={passwordId}>
          {/* PLAYGROUND-CHALLENGE: getByLabel('Password') matches by substring, ignoring case, so it
              also hits the "Toggle password visibility" button: trains exact: true or
              getByRole('textbox', { name: 'Password' }) for the input, and getByRole('button')
              for the toggle.
              Page design: the name is Mantine's default, kept on purpose. Real sites name such
              toggles "Show password" or similar, and any clear name contains "password"; a name
              without it would only remove the challenge and be less clear to screen-reader users. */}
          <PasswordInput
            visibilityToggleFocusable
            id={passwordId}
            placeholder="Your password"
            value={password}
            onChange={(e) => setPassword(e.currentTarget.value)}
          />
        </HorizontalRow>
        <Grid gap="sm">
          <Grid.Col span={{ base: 12, xs: 9 }} offset={{ base: 0, xs: 3 }}>
            <Stack gap="sm" align="flex-start">
              <Checkbox
                label="Remember me"
                checked={remember}
                onChange={(e) => setRemember(e.currentTarget.checked)}
              />
              {/* PLAYGROUND-CHALLENGE: "Sign in" also exists in the Using the Grid form — trains scoping button locators */}
              <Button type="submit">Sign in</Button>
            </Stack>
          </Grid.Col>
        </Grid>
        <SubmitResult entries={result} />
      </Stack>
    </FormCard>
  )
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function FormLayoutsPage() {
  return (
    <Stack gap="lg">
      <div>
        <Title order={1}>Form Layouts</Title>
        <Text c="dimmed">
          These forms do not validate input: each one shows what was submitted.
        </Text>
      </div>
      <SimpleGrid cols={{ base: 1, lg: 2 }} spacing="lg">
        <InlineForm />
        <GridForm />
        <NoLabelsForm />
        <BasicForm />
        <BlockForm />
        <HorizontalForm />
      </SimpleGrid>
    </Stack>
  )
}
