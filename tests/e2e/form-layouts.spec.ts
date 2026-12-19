import { expect, test, type Locator, type Page } from '@playwright/test'

// Every form on the page is a landmark named after its section heading, and shows
// a "Form submitted" status with one list item per field after it is submitted.
const form = (page: Page, name: string) => page.getByRole('form', { name })
const result = (scope: Locator) => scope.getByRole('status', { name: 'Form submitted' })

test.beforeEach(async ({ page }) => {
  await page.goto('forms/layouts')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Form Layouts')
})

test.describe('page', () => {
  test('shows six named forms, each with its own heading', async ({ page }) => {
    const names = [
      'Inline form',
      'Using the Grid',
      'Form without labels',
      'Basic form',
      'Block form',
      'Horizontal form',
    ]
    for (const name of names) {
      await expect(page.getByRole('heading', { level: 2, name })).toBeVisible()
      await expect(form(page, name)).toBeVisible()
    }
    await expect(page.getByRole('form')).toHaveCount(names.length)
  })

  test('a notice under the title says the forms do not validate input', async ({ page }) => {
    await expect(
      page.getByText('These forms do not validate input: each one shows what was submitted.', {
        exact: true,
      }),
    ).toBeVisible()
  })

  for (const name of ['Using the Grid', 'Basic form', 'Horizontal form']) {
    test(`${name}: Tab from the password field reaches the visibility toggle`, async ({ page }) => {
      const scope = form(page, name)
      await scope.getByRole('textbox', { name: 'Password' }).focus()
      await page.keyboard.press('Tab')
      await expect(scope.getByRole('button', { name: 'Toggle password visibility' })).toBeFocused()
    })

    test(`${name}: a loose getByLabel('Password') also matches the visibility toggle`, async ({
      page,
    }) => {
      // Page design: getByLabel matches by case-insensitive substring, so the toggle's
      // "Toggle password visibility" name collides with the "Password" field label.
      const scope = form(page, name)
      await expect(scope.getByLabel('Password')).toHaveCount(2)
      await expect(
        scope.getByLabel('Password').and(scope.getByRole('button')),
      ).toHaveAccessibleName('Toggle password visibility')

      const exact = scope.getByLabel('Password', { exact: true })
      await expect(exact).toHaveCount(1)
      await expect(exact).toHaveAttribute('type', 'password')
      await expect(scope.getByRole('button', { name: 'Toggle password visibility' })).toHaveCount(1)
    })
  }

  test('no form shows a result before it is submitted', async ({ page }) => {
    await expect(page.getByRole('status', { name: 'Form submitted' })).toHaveCount(0)
  })

  test('submitting one form does not show results in the others', async ({ page }) => {
    await form(page, 'Basic form').getByRole('button', { name: 'Submit' }).click()
    await expect(result(form(page, 'Basic form'))).toBeVisible()
    await expect(page.getByRole('status', { name: 'Form submitted' })).toHaveCount(1)
  })
})

test.describe('Inline form', () => {
  test('fields are described by placeholders and accessible names', async ({ page }) => {
    const inline = form(page, 'Inline form')
    await expect(inline.getByRole('textbox', { name: 'Full name' })).toHaveAttribute(
      'placeholder',
      'Jane Doe',
    )
    await expect(inline.getByRole('textbox', { name: 'Email' })).toHaveAttribute(
      'placeholder',
      'jane@example.test',
    )
    await expect(inline.getByRole('checkbox', { name: 'Remember me' })).not.toBeChecked()
  })

  test('submits name, email and the remember-me choice', async ({ page }) => {
    const inline = form(page, 'Inline form')
    await inline.getByRole('textbox', { name: 'Full name' }).fill('Ada Testerson')
    await inline.getByRole('textbox', { name: 'Email' }).fill('ada@example.test')
    await inline.getByRole('checkbox', { name: 'Remember me' }).check()
    await inline.getByRole('button', { name: 'Submit' }).click()

    await expect(result(inline).getByRole('listitem')).toHaveText([
      'Full name: Ada Testerson',
      'Email: ada@example.test',
      'Remember me: Yes',
    ])
  })

  test('an empty submit reports every field as empty', async ({ page }) => {
    const inline = form(page, 'Inline form')
    await inline.getByRole('button', { name: 'Submit' }).click()

    await expect(result(inline).getByRole('listitem')).toHaveText([
      'Full name: (empty)',
      'Email: (empty)',
      'Remember me: No',
    ])
  })

  test('the result is a snapshot that only changes on the next submit', async ({ page }) => {
    const inline = form(page, 'Inline form')
    const name = inline.getByRole('textbox', { name: 'Full name' })
    await name.fill('First Try')
    await inline.getByRole('button', { name: 'Submit' }).click()
    await expect(result(inline)).toContainText('Full name: First Try')

    await name.fill('Second Try')
    await expect(result(inline)).toContainText('Full name: First Try')

    await inline.getByRole('button', { name: 'Submit' }).click()
    await expect(result(inline)).toContainText('Full name: Second Try')
  })
})

test.describe('Using the Grid', () => {
  test('Standard delivery is selected by default and Overnight is disabled', async ({ page }) => {
    const speed = form(page, 'Using the Grid').getByRole('radiogroup', { name: 'Delivery speed' })
    await expect(speed.getByRole('radio')).toHaveCount(3)
    await expect(speed.getByRole('radio', { name: 'Standard' })).toBeChecked()
    await expect(speed.getByRole('radio', { name: 'Express' })).not.toBeChecked()
    await expect(speed.getByRole('radio', { name: 'Express' })).toBeEnabled()
    await expect(speed.getByRole('radio', { name: 'Overnight' })).toBeDisabled()
  })

  test('the delivery speed group explains why Overnight is unavailable', async ({ page }) => {
    const speed = form(page, 'Using the Grid').getByRole('radiogroup', { name: 'Delivery speed' })
    await expect(speed).toHaveAccessibleName('Delivery speed')
    await expect(speed).toHaveAccessibleDescription('Overnight delivery is currently unavailable.')
  })

  test('clicking the disabled Overnight label does not select it', async ({ page }) => {
    const speed = form(page, 'Using the Grid').getByRole('radiogroup', { name: 'Delivery speed' })
    // force: the label belongs to a disabled control, so Playwright would refuse a normal click.
    await speed.getByText('Overnight', { exact: true }).click({ force: true })
    await expect(speed.getByRole('radio', { name: 'Overnight' })).not.toBeChecked()
    await expect(speed.getByRole('radio', { name: 'Standard' })).toBeChecked()
  })

  test('arrow keys move the selection and skip the disabled option', async ({ page }) => {
    const speed = form(page, 'Using the Grid').getByRole('radiogroup', { name: 'Delivery speed' })
    await speed.getByRole('radio', { name: 'Standard' }).focus()

    await page.keyboard.press('ArrowDown')
    await expect(speed.getByRole('radio', { name: 'Express' })).toBeChecked()

    await page.keyboard.press('ArrowDown')
    await expect(speed.getByRole('radio', { name: 'Overnight' })).not.toBeChecked()
    await expect(speed.getByRole('radio', { name: 'Standard' })).toBeChecked()
  })

  test('password visibility can be toggled', async ({ page }) => {
    const grid = form(page, 'Using the Grid')
    const password = grid.getByRole('textbox', { name: 'Password' })
    const toggle = grid.getByRole('button', { name: 'Toggle password visibility' })
    await password.fill('s3cret!')

    await expect(password).toHaveAttribute('type', 'password')
    await expect(toggle).toHaveAttribute('aria-pressed', 'false')
    await toggle.click()
    await expect(password).toHaveAttribute('type', 'text')
    await expect(toggle).toHaveAttribute('aria-pressed', 'true')
    await expect(password).toHaveValue('s3cret!')
  })

  test('submits email, a masked password and the chosen delivery speed', async ({ page }) => {
    const grid = form(page, 'Using the Grid')
    await grid.getByRole('textbox', { name: 'Email' }).fill('alex.q@example.test')
    await grid.getByRole('textbox', { name: 'Password' }).fill('s3cret!')
    await grid.getByRole('radio', { name: 'Express' }).check()
    await grid.getByRole('button', { name: 'Sign in' }).click()

    await expect(result(grid).getByRole('listitem')).toHaveText([
      'Email: alex.q@example.test',
      'Password: (hidden, 7 characters)',
      'Delivery speed: Express',
    ])
  })

  test('an empty submit keeps the default delivery speed', async ({ page }) => {
    const grid = form(page, 'Using the Grid')
    await grid.getByRole('button', { name: 'Sign in' }).click()

    await expect(result(grid).getByRole('listitem')).toHaveText([
      'Email: (empty)',
      'Password: (empty)',
      'Delivery speed: Standard',
    ])
  })
})

test.describe('Form without labels', () => {
  test('fields have placeholders and no visible labels', async ({ page }) => {
    const noLabels = form(page, 'Form without labels')
    for (const placeholder of ['Recipient', 'Subject', 'Message']) {
      await expect(noLabels.getByPlaceholder(placeholder, { exact: true })).toBeVisible()
      await expect(noLabels.getByText(placeholder, { exact: true })).toHaveCount(0)
    }
  })

  test('fields have no label or aria-label, only a placeholder', async ({ page }) => {
    // getByLabel finds <label>, aria-label and aria-labelledby but not placeholders,
    // so a count of 0 means the placeholder is the only thing naming each field.
    const noLabels = form(page, 'Form without labels')
    for (const placeholder of ['Recipient', 'Subject', 'Message']) {
      await expect(noLabels.getByLabel(placeholder, { exact: true })).toHaveCount(0)
      await expect(noLabels.getByPlaceholder(placeholder, { exact: true })).toHaveCount(1)
    }
    // Control: the same kind of query does find a labelled field in another form.
    await expect(form(page, 'Block form').getByLabel('First name', { exact: true })).toHaveCount(1)
  })

  test('submits recipient, subject and a multi-line message filled by placeholder', async ({
    page,
  }) => {
    const noLabels = form(page, 'Form without labels')
    await noLabels.getByPlaceholder('Recipient', { exact: true }).fill('pat@example.test')
    await noLabels.getByPlaceholder('Subject', { exact: true }).fill('Weekly sync')
    await noLabels.getByPlaceholder('Message', { exact: true }).fill('Line one\nLine two')
    await noLabels.getByRole('button', { name: 'Send' }).click()

    await expect(result(noLabels).getByRole('listitem')).toHaveText([
      'Recipient: pat@example.test',
      'Subject: Weekly sync',
      // The result list collapses the newline into whitespace.
      /^Message: Line one\s+Line two$/,
    ])
  })

  test('an empty submit reports every field as empty', async ({ page }) => {
    const noLabels = form(page, 'Form without labels')
    await noLabels.getByRole('button', { name: 'Send' }).click()

    await expect(result(noLabels).getByRole('listitem')).toHaveText([
      'Recipient: (empty)',
      'Subject: (empty)',
      'Message: (empty)',
    ])
  })
})

test.describe('Basic form', () => {
  test('email field carries a privacy hint as its description', async ({ page }) => {
    const basic = form(page, 'Basic form')
    await expect(basic.getByRole('textbox', { name: 'Email' })).toHaveAccessibleDescription(
      'We will never share your email.',
    )
  })

  test('submits email, a masked password and the newsletter choice', async ({ page }) => {
    const basic = form(page, 'Basic form')
    await basic.getByRole('textbox', { name: 'Email' }).fill('sam.x@example.test')
    await basic.getByRole('textbox', { name: 'Password' }).fill('pw123')
    const newsletter = basic.getByRole('checkbox', { name: 'Subscribe to newsletter' })
    await expect(newsletter).not.toBeChecked()
    await newsletter.check()
    await basic.getByRole('button', { name: 'Submit' }).click()

    await expect(result(basic).getByRole('listitem')).toHaveText([
      'Email: sam.x@example.test',
      'Password: (hidden, 5 characters)',
      'Subscribe to newsletter: Yes',
    ])
  })

  test('unchecking the newsletter box is reflected on the next submit', async ({ page }) => {
    const basic = form(page, 'Basic form')
    const newsletter = basic.getByRole('checkbox', { name: 'Subscribe to newsletter' })
    await newsletter.check()
    await basic.getByRole('button', { name: 'Submit' }).click()
    await expect(result(basic)).toContainText('Subscribe to newsletter: Yes')

    await newsletter.uncheck()
    await basic.getByRole('button', { name: 'Submit' }).click()
    await expect(result(basic)).toContainText('Subscribe to newsletter: No')
  })
})

test.describe('Block form', () => {
  test('submits first name, last name, email and website', async ({ page }) => {
    const block = form(page, 'Block form')
    await block.getByLabel('First name').fill('Robin')
    await block.getByLabel('Last name').fill('Quill')
    await block.getByLabel('Email').fill('robin.q@example.test')
    await block.getByLabel('Website').fill('https://quill.example.test')
    await block.getByRole('button', { name: 'Submit' }).click()

    await expect(result(block).getByRole('listitem')).toHaveText([
      'First name: Robin',
      'Last name: Quill',
      'Email: robin.q@example.test',
      'Website: https://quill.example.test',
    ])
  })

  test('an empty submit reports every field as empty', async ({ page }) => {
    const block = form(page, 'Block form')
    await block.getByRole('button', { name: 'Submit' }).click()

    await expect(result(block).getByRole('listitem')).toHaveText([
      'First name: (empty)',
      'Last name: (empty)',
      'Email: (empty)',
      'Website: (empty)',
    ])
  })
})

test.describe('Horizontal form', () => {
  test('submits email, a masked password and the remember-me choice', async ({ page }) => {
    const horizontal = form(page, 'Horizontal form')
    await horizontal.getByRole('textbox', { name: 'Email' }).fill('casey.z@example.test')
    await horizontal.getByRole('textbox', { name: 'Password' }).fill('abc')
    await horizontal.getByRole('checkbox', { name: 'Remember me' }).check()
    await horizontal.getByRole('button', { name: 'Sign in' }).click()

    await expect(result(horizontal).getByRole('listitem')).toHaveText([
      'Email: casey.z@example.test',
      'Password: (hidden, 3 characters)',
      'Remember me: Yes',
    ])
  })

  test('pressing Enter in a field submits the form', async ({ page }) => {
    const horizontal = form(page, 'Horizontal form')
    const email = horizontal.getByRole('textbox', { name: 'Email' })
    await email.fill('casey.k@example.test')
    await email.press('Enter')

    await expect(result(horizontal).getByRole('listitem')).toHaveText([
      'Email: casey.k@example.test',
      'Password: (empty)',
      'Remember me: No',
    ])
  })
})
