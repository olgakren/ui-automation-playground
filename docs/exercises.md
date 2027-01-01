# Exercises

Practise UI test automation on the [live site](https://olgakren.github.io/ui-automation-playground/). There are 71 exercises for its 18 pages. You need to know the basics of Playwright: how to write a test, find an element and check something.

## Start

1. Create your own project, outside this repository:

   ```bash
   npm init playwright@latest
   ```

2. In its `playwright.config.ts`, set the address of the site. The slash at the end matters:

   ```ts
   use: {
     baseURL: 'https://olgakren.github.io/ui-automation-playground/',
   },
   ```

3. Open pages with a path that does not start with a slash:

   ```ts
   await page.goto('auth/login')
   ```

   Why: Playwright joins the two like a link in a browser. A path with a slash at the start replaces everything after the domain, so `/auth/login` loses `/ui-automation-playground/` and opens a page that doesn't exist.

### Rules of the game

1. **Don't read the source first.** Look at the page, the accessibility tree and the network panel, as you would at work.
2. **No fixed waits**, such as `waitForTimeout`. Wait for something that happens on the page.
3. **No CSS or XPath where a role or a label works.**

### How an exercise works

Read the task and try it on the page by hand, then write the test. If you are stuck, open the hint: it says what makes the task tricky and what to read about in the [Playwright docs](https://playwright.dev/docs/intro).

The solution is a test of this site. It often checks more than the task asks for, and it uses small helper functions from the top of its file. Some tests run once for each of several values, and their names are put together in the code: if you can't find a whole name in the file, search for a few words of it.

## Suggested order

From easy to hard. The pages build on each other, but you can start anywhere.

1. [Form Layouts](#form-layouts): 2 easy, 3 medium
2. [Login](#login): 2 easy, 1 medium, 1 hard
3. [Register](#register): 1 easy, 2 medium
4. [Request Password](#request-password): 1 easy, 1 medium, 1 hard
5. [Reset Password](#reset-password): 1 easy, 2 medium
6. [Tooltip](#tooltip): 1 easy, 3 medium
7. [Dialog](#dialog): 1 easy, 2 medium, 1 hard
8. [Popover](#popover): 1 easy, 2 medium
9. [Window](#window): 1 easy, 3 medium
10. [Datepicker](#datepicker): 3 medium, 1 hard
11. [Calendar](#calendar): 3 medium
12. [Smart Table](#smart-table): 1 easy, 4 medium
13. [Tree Grid](#tree-grid): 1 easy, 1 medium, 2 hard
14. [File Download](#file-download): 2 medium, 2 hard
15. [Dashboard](#dashboard): 1 easy, 1 medium, 2 hard
16. [Toastr](#toastr): 1 easy, 2 medium, 2 hard
17. [Drag & Drop](#drag--drop): 1 easy, 2 medium, 2 hard
18. [Charts](#charts): 2 medium, 2 hard

At the end: [What you practise](#what-you-practise), a list of skills and their exercises.

## Form Layouts

Page: [`forms/layouts`](https://olgakren.github.io/ui-automation-playground/forms/layouts). Six forms that ask for similar things in different ways.

### Form Layouts 1. Send a message

**Level:** easy

In "Form without labels", enter a recipient, a subject and a message of two lines, then send it. Check that the form shows what you entered.

<details>
<summary>Hint</summary>

These fields have no label, so a search by label finds nothing. The grey text in an empty field goes out of sight when you type, but it stays in the page and still identifies the field. Read about `getByPlaceholder`. The result shows the two lines of the message as one.

</details>

<details>
<summary>Solution</summary>

[`form-layouts.spec.ts`](../tests/e2e/form-layouts.spec.ts): `submits recipient, subject and a multi-line message filled by placeholder`.

</details>

### Form Layouts 2. Fill in one form of six

**Level:** easy

Fill in the whole "Inline form" and submit it. Check that it shows your values, and that no other form shows a result.

<details>
<summary>Hint</summary>

Five forms have an "Email" field, three have a "Submit" button and two have a "Remember me" box. A search in the whole page finds several, and Playwright stops with a "strict mode violation". Every form has a name of its own: read about chaining locators. The fields of this form have no visible label, but they do have an accessible name. Look for it in the accessibility tree of the browser's developer tools.

</details>

<details>
<summary>Solution</summary>

[`form-layouts.spec.ts`](../tests/e2e/form-layouts.spec.ts):

- `submits name, email and the remember-me choice`
- `submitting one form does not show results in the others`

</details>

### Form Layouts 3. Sign in with the horizontal form

**Level:** medium

In "Horizontal form", enter an email and a password, tick "Remember me" and sign in. Check that the result shows the email and your choice, but not the password.

<details>
<summary>Hint</summary>

The labels stand in another column, but each one still belongs to its field. "Password" is the tricky one: even inside this form, a search by that label finds two elements, because the name of a button contains the same word. Read about the `exact` option of `getByLabel`.

</details>

<details>
<summary>Solution</summary>

[`form-layouts.spec.ts`](../tests/e2e/form-layouts.spec.ts): `submits email, a masked password and the remember-me choice`.

</details>

### Form Layouts 4. Show the password

**Level:** medium

Three forms ask for a password. In each of them, check that the typed password is hidden at first, that the user can make it visible, and that the text stays the same.

<details>
<summary>Hint</summary>

Both the field and the button next to it have "password" in their name, so a loose search by label finds two elements in each form. What tells you whether the text is hidden is an attribute of the field: read about `toHaveAttribute`. The three checks differ only in the form, so one loop is enough.

</details>

<details>
<summary>Solution</summary>

[`form-layouts.spec.ts`](../tests/e2e/form-layouts.spec.ts):

- `password visibility can be toggled`
- `Using the Grid: a loose getByLabel('Password') also matches the visibility toggle`

The first test covers one of the three forms.

</details>

### Form Layouts 5. Overnight delivery

**Level:** medium

In "Using the Grid", check which delivery speed is chosen at the start. Then check that "Overnight" can't be chosen, and that trying to choose it changes nothing.

<details>
<summary>Hint</summary>

A normal click on this option, or on its label, never happens: Playwright waits for the option to become enabled until the time runs out. Read about actionability checks, the `force` option of `click`, and `toBeDisabled`.

</details>

<details>
<summary>Solution</summary>

[`form-layouts.spec.ts`](../tests/e2e/form-layouts.spec.ts):

- `Standard delivery is selected by default and Overnight is disabled`
- `clicking the disabled Overnight label does not select it`

</details>

## Login

Page: [`auth/login`](https://olgakren.github.io/ui-automation-playground/auth/login). A sign-in form with a demo account. Its email and password are written on the page.

### Login 1. Sign in and out

**Level:** easy

Sign in with the demo account. Check that the page says who is signed in. Then sign out and check that the empty form is back.

<details>
<summary>Hint</summary>

A search by the label "Password" finds two elements: the field, and the button that shows the password. Read about the `exact` option, or search for the field by its role. The page also takes a moment to answer, so use an assertion that waits, such as `toBeVisible` or `toHaveText`.

</details>

<details>
<summary>Solution</summary>

[`login.spec.ts`](../tests/e2e/login.spec.ts): `signs in and out`.

</details>

### Login 2. What went wrong?

**Level:** easy

Press "Sign in" with both fields empty and check the message for each field. Then try the demo email with a wrong password. Check what the page says now, and what is left in the two fields.

<details>
<summary>Hint</summary>

The first two messages come at once. The answer to a wrong password takes a moment: a check that looks only once, right after the click, finds nothing. Read about auto-retrying assertions. To check that a message belongs to its field, and is not just somewhere on the page, read about `toHaveAccessibleDescription`.

</details>

<details>
<summary>Solution</summary>

[`login.spec.ts`](../tests/e2e/login.spec.ts):

- `empty and malformed fields`
- `refuses: the password in another case`

</details>

### Login 3. While the page is busy

**Level:** medium

After you press "Sign in", the page tells the user to wait, and the button can't be used until the answer comes. Check both, and then the result. The test has to pass every time, on a slow computer too.

<details>
<summary>Hint</summary>

The answer takes 800 ms, so on a slow computer the waiting can be over before your check begins. Read about `page.clock`: with it, the page's time moves only when you say so. The button has no `disabled` attribute, only `aria-disabled`. `toBeDisabled` accepts both, so it can't tell them apart; `toHaveAttribute` can.

</details>

<details>
<summary>Solution</summary>

[`login.spec.ts`](../tests/e2e/login.spec.ts):

- `the button keeps focus and is only aria-disabled`
- `signs in and out`

</details>

### Login 4. Start signed in

**Level:** hard

Imagine twenty tests that all need a signed-in user. Sign in through the form only once, and let another test open the page already signed in.

<details>
<summary>Hint</summary>

Every test starts with an empty browser, so a sign-in from another test is gone. And if you sign in the shortest way, there is nothing to carry over either: look at the form again and find what makes the page remember the user, also after a reload. Then read about `storageState` and the "Authentication" guide in the Playwright docs.

</details>

<details>
<summary>Solution</summary>

[`login.spec.ts`](../tests/e2e/login.spec.ts): `storageState signs a new context in`.

</details>

## Register

Page: [`auth/register`](https://olgakren.github.io/ui-automation-playground/auth/register). A longer form with rules for the password.

### Register 1. Create an account

**Level:** easy

Fill in the form correctly and create an account. Check the message, and what the page says about saving your data.

<details>
<summary>Hint</summary>

Two fields and two buttons have "password" in their name. A search by the label "Password" finds all four, and a search for a text field with that name still finds two. Read about the `exact` option. The answer takes a moment, so use an assertion that waits.

</details>

<details>
<summary>Solution</summary>

[`register.spec.ts`](../tests/e2e/register.spec.ts): `success says that nothing was saved`.

</details>

### Register 2. Password rules

**Level:** medium

The page lists four rules for a password. For each rule, try a password that breaks only this one. Check that the page says what is missing.

<details>
<summary>Hint</summary>

The four checks differ only in the password and the message: read about parameterized tests. The rules themselves stay on the page, so a search for a few words such as "uppercase letter" finds both the rule and the error. Use the full text of the error, or read about `toHaveAccessibleDescription`.

</details>

<details>
<summary>Solution</summary>

[`register.spec.ts`](../tests/e2e/register.spec.ts):

- `password rules: Abcdef1`
- `password rules: abcdefg1`
- `password rules: ABCDEFG1`
- `password rules: Abcdefgh`

</details>

### Register 3. Somebody already has this email

**Level:** medium

The demo account of the Login page, `mia.hart@example.com`, already exists. Fill in the form correctly, but with this email. Check that the page refuses it only after it has asked the server, and that the user doesn't have to type everything again.

<details>
<summary>Hint</summary>

The page finds an empty field by itself, at once. Only the "server" knows which emails are taken, so this message comes 800 ms later. To check that it is not there too early, you need control over the page's time: read about `page.clock`.

</details>

<details>
<summary>Solution</summary>

[`register.spec.ts`](../tests/e2e/register.spec.ts): `a taken email is found only by the request`.

</details>

## Request Password

Page: [`auth/request-password`](https://olgakren.github.io/ui-automation-playground/auth/request-password). A short form that asks for a link to a new password.

### Request Password 1. Ask for a link

**Level:** easy

Send the form without an email and check the message. Type `nina` and check the message again. Then enter a full email, send the form and check the answer.

<details>
<summary>Hint</summary>

The message changes while you type, without another click, and goes away when the email is right. After the answer the form is gone. Assertions that wait, such as `toHaveText` and `toBeVisible`, cope with all of this.

</details>

<details>
<summary>Solution</summary>

[`request-password.spec.ts`](../tests/e2e/request-password.spec.ts): `email is checked`.

</details>

### Request Password 2. Does the page give away who has an account?

**Level:** medium

A stranger must not learn from this page whether somebody has an account. Check that the answer for `mia.hart@example.com`, which has one, is the same as for an email that has none.

<details>
<summary>Hint</summary>

The answer takes a moment. If you read the text of the page right after the click, you get the form and not the answer, and two forms are always the same: the test passes and proves nothing. Wait for something that only the answer has, then read about `innerText`.

</details>

<details>
<summary>Solution</summary>

[`request-password.spec.ts`](../tests/e2e/request-password.spec.ts): `the same answer for every email`.

</details>

### Request Password 3. Too late to change

**Level:** hard

Between "Send link" and the answer, the user can't change the email or use the button. Check it.

<details>
<summary>Hint</summary>

Playwright's `fill` waits until a field can be edited. Here that never happens, because the form is gone when the answer comes, so `fill` runs until the timeout. Read about `toBeEditable`, about `page.keyboard`, which doesn't wait, and about `page.clock`, which gives you time to look.

</details>

<details>
<summary>Solution</summary>

[`request-password.spec.ts`](../tests/e2e/request-password.spec.ts):

- `nothing can be changed during the request`
- `the button keeps focus and is only aria-disabled`

</details>

## Reset Password

Page: [`auth/reset-password`](https://olgakren.github.io/ui-automation-playground/auth/reset-password). The page behind the link from the email. No email is sent here, so open it directly.

### Reset Password 1. An old link

**Level:** easy

Links from such emails stop working after some time. An old link has `?link=expired` at the end of the page's address. Open it, check what the page says, and check that the user can get to the page that sends a new one.

<details>
<summary>Hint</summary>

Nothing on the page leads to this state, only the address does. Read about how `page.goto` joins an address with `baseURL`, and about `toHaveURL`.

</details>

<details>
<summary>Solution</summary>

[`reset-password.spec.ts`](../tests/e2e/reset-password.spec.ts): `only ?link=expired shows the expired link`.

</details>

### Reset Password 2. Set a new password

**Level:** medium

Set a new password and check the message. The page says that the demo account keeps its old password: check that this is true.

<details>
<summary>Hint</summary>

Searching for "Password" finds both text fields, and by label also the two buttons next to them. Use the full name of each field, and read about the `exact` option for the one whose name is also a part of a button's name. The page takes a moment to save, so wait for the message before you go on.

</details>

<details>
<summary>Solution</summary>

[`reset-password.spec.ts`](../tests/e2e/reset-password.spec.ts): `success says that nothing was saved`.

</details>

### Reset Password 3. Show one password at a time

**Level:** medium

Each password field has a button that shows its text. Check that each button works for its own field only, and that no text gets lost.

<details>
<summary>Hint</summary>

The two buttons have similar names, and the words "password visibility" are in both. Read about the `exact` option and `toHaveAttribute`. After every click check both fields, or you won't notice that a button changes the wrong one.

</details>

<details>
<summary>Solution</summary>

[`reset-password.spec.ts`](../tests/e2e/reset-password.spec.ts): `each password has its own toggle`.

</details>

## Tooltip

Page: [`overlays/tooltip`](https://olgakren.github.io/ui-automation-playground/overlays/tooltip). Short texts that show up when you point at something.

### Tooltip 1. The button with a question mark

**Level:** easy

One button in "With icon" shows only a question mark. Check that it explains itself to somebody who points at it.

<details>
<summary>Hint</summary>

The button has no text, so a search by text finds nothing. It does have an accessible name, which you can see in the accessibility tree. Read about `hover`, and about the ARIA role that is made for tooltips. The tooltip is not inside the section of its button, so look for it in the whole page.

</details>

<details>
<summary>Solution</summary>

[`tooltip.spec.ts`](../tests/e2e/tooltip.spec.ts): `icon button tooltip: hovering "Help" explains what it does`.

</details>

### Tooltip 2. On the right side

**Level:** medium

Check that each of the four buttons in "Placement" shows its tooltip on the side that the button names.

<details>
<summary>Hint</summary>

Read about `boundingBox`. When the pointer goes from one button to the next, the old tooltip can still be there for a moment: if you read the text at once, you may get the previous one. Wait for the right text first, then compare positions.

</details>

<details>
<summary>Solution</summary>

[`tooltip.spec.ts`](../tests/e2e/tooltip.spec.ts): `each placement shows its tooltip on its side: Top`.

</details>

### Tooltip 3. Slow on purpose

**Level:** medium

The page says that one tooltip opens after 1 second. Check that it is not there after half a second, and that it is there later.

<details>
<summary>Hint</summary>

A check that looks only once, right after the pointer arrives, finds nothing. An assertion that waits finds the tooltip, but it can't tell you that it came too early. For that you need control over the page's time: read about `page.clock`.

</details>

<details>
<summary>Solution</summary>

[`tooltip.spec.ts`](../tests/e2e/tooltip.spec.ts): `delayed tooltip appears after a delay`.

</details>

### Tooltip 4. Why can't I delete?

**Level:** medium

Check that "Delete" can't be used, and that pointing at it tells the user why.

<details>
<summary>Hint</summary>

A normal `hover` on this button runs until the timeout, because another element lies in the way and gets the pointer. That element is also the one that shows the text. Read about actionability checks and the `force` option.

</details>

<details>
<summary>Solution</summary>

[`tooltip.spec.ts`](../tests/e2e/tooltip.spec.ts): `disabled button still explains itself`.

</details>

## Dialog

Page: [`overlays/dialog`](https://olgakren.github.io/ui-automation-playground/overlays/dialog). Windows that block the page until you close them.

### Dialog 1. Contact card

**Level:** easy

Open the contact card. Check the person's name, job and email, then close it with the button at the bottom.

<details>
<summary>Hint</summary>

The dialog is not inside the section with its button, so look for it in the whole page, by its role and name. It has two buttons with "Close" in their name, and a loose search finds both: read about the `exact` option. After the click the dialog fades out, so it is still visible for a moment: use an assertion that waits.

</details>

<details>
<summary>Solution</summary>

[`dialog.spec.ts`](../tests/e2e/dialog.spec.ts): `contact card dialog shows the component and closes with its "Close" button`.

</details>

### Dialog 2. Save or cancel

**Level:** medium

Give your name in the "Returning a value" dialog and check that the page shows it. Then open the dialog again, type another name and leave without saving. The page lists the ways to do that: check each of them.

<details>
<summary>Hint</summary>

The hard one is the click outside. If you aim at something on the page behind the dialog, Playwright refuses, because that element is covered. Click at a point of the screen instead: read about `page.mouse`, and make sure that the point is not inside the dialog.

</details>

<details>
<summary>Solution</summary>

[`dialog.spec.ts`](../tests/e2e/dialog.spec.ts):

- `name dialog focuses "Name" and returns the typed value on "Save"`
- `name dialog reports cancel after a backdrop click`
- `name dialog reports cancel after Escape`
- `name dialog reports cancel after "Cancel"`
- `name dialog reports cancel after the × button`

</details>

### Dialog 3. The page behind

**Level:** medium

Open the locked dialog. Check that the user can't press the other buttons of the page while it is open.

<details>
<summary>Hint</summary>

The buttons are still visible and enabled, so `toBeVisible` and `toBeEnabled` don't help. A normal click runs until the timeout, because a layer over the page takes the pointer. Read about the `trial` option of `click`, and about expecting an error with `rejects`.

</details>

<details>
<summary>Solution</summary>

[`dialog.spec.ts`](../tests/e2e/dialog.spec.ts): `a click on a page button behind the dialog hits the backdrop and does nothing`.

</details>

### Dialog 4. It must stay open

**Level:** hard

Check that the locked dialog can be closed only with "I understand": Escape and a click outside must not close it.

<details>
<summary>Hint</summary>

A dialog fades out for a moment, and all that time it counts as visible. So `toBeVisible` right after Escape passes even for a dialog that is closing. Try your check on the dismissible dialog: it should fail there. To look after the fading would have ended, read about `page.clock`.

</details>

<details>
<summary>Solution</summary>

[`dialog.spec.ts`](../tests/e2e/dialog.spec.ts): `locked dialog stays open on Escape and backdrop, and closes with "I understand"`.

</details>

## Popover

Page: [`overlays/popover`](https://olgakren.github.io/ui-automation-playground/overlays/popover). Small boxes that open next to a button, by a click or by pointing.

### Popover 1. Four boxes

**Level:** easy

Open each of the four popovers in "Placement" and check its text. Check that one closes with Escape and with a click somewhere else on the page.

<details>
<summary>Hint</summary>

A popover is not inside the section of its button, although it looks like it. Look for it in the whole page: every popover has the role of a dialog and the same name as its button.

</details>

<details>
<summary>Solution</summary>

[`popover.spec.ts`](../tests/e2e/popover.spec.ts):

- `each placement opens on its side: Top`
- `click popover closes on Escape and outside click`

</details>

### Popover 2. Change the nickname

**Level:** medium

Change the nickname, save it and check it on the page. Then start another change, but close the popover without saving. Check that the page keeps the saved name, and that the form shows it when you open it again.

<details>
<summary>Hint</summary>

There are two places to check: the text on the page, and the field after you open the popover again. The popover needs a moment to close, so wait until it is hidden before you open it again. Read about `toHaveValue` and `toBeHidden`.

</details>

<details>
<summary>Solution</summary>

[`popover.spec.ts`](../tests/e2e/popover.spec.ts):

- `nickname form saves`
- `nickname draft is discarded on Escape and outside click`

</details>

### Popover 3. Shipping info

**Level:** medium

Find out how fast orders ship without clicking "Shipping info". Then open the delivery terms from the same card, and check that the page notices it.

<details>
<summary>Hint</summary>

The card is not in the page until the pointer has rested on the link for 300 ms, and it goes away when the pointer leaves. A check that looks only once finds nothing. Read about `hover` and assertions that wait. Playwright's `click` moves the pointer by itself, and the card stays open while the pointer is on its way into it.

</details>

<details>
<summary>Solution</summary>

[`popover.spec.ts`](../tests/e2e/popover.spec.ts):

- `hover card opens only after its delay`
- `hover card stays open while the pointer is inside it`

</details>

## Window

Page: [`overlays/window`](https://olgakren.github.io/ui-automation-playground/overlays/window). Windows that float over the page and don't block it.

### Window 1. Send feedback

**Level:** easy

Send feedback with a subject and a message. Check that the window closes, and that the page shows which feedback was sent.

<details>
<summary>Hint</summary>

The window has the role of a dialog and a name. "Send" is disabled until there is a subject, but Playwright waits for that by itself. Read about `toHaveCount` for checking that the window is gone.

</details>

<details>
<summary>Solution</summary>

[`window.spec.ts`](../tests/e2e/window.spec.ts): `send closes the window and reports the subject`.

</details>

### Window 2. Two windows

**Level:** medium

Open both windows. Minimize the notes and check that the feedback window stays as it was. Then close the notes, and check that only the feedback window is left.

<details>
<summary>Hint</summary>

Both windows have a "Minimize" and a "Close" button, so a search in the whole page finds two of each. Read about chaining locators, and start from the window you mean.

</details>

<details>
<summary>Solution</summary>

[`window.spec.ts`](../tests/e2e/window.spec.ts): `two windows are controlled independently`.

</details>

### Window 3. Put it aside

**Level:** medium

Start writing feedback and minimize the window. Check that the form can't be seen. Then bring the window back and check that your text is still there.

<details>
<summary>Hint</summary>

The hidden fields stay in the page, so a check that there are none fails. Read about the difference between `toBeHidden` and `toBeAttached`. The button you clicked gets another name, so its old locator finds nothing any more.

</details>

<details>
<summary>Solution</summary>

[`window.spec.ts`](../tests/e2e/window.spec.ts): `minimize hides the body and keeps typed text`.

</details>

### Window 4. Escape

**Level:** medium

The page says that Escape does not close these windows. Check it for a window of normal size, a minimized one and one in full screen, and check that no text gets lost.

<details>
<summary>Hint</summary>

"Still visible" is true the moment you ask, so on its own it says little. Press the key while the focus is in the window, and then check everything that Escape could have spoiled: the focus, the text, the size and the place. Read about `toBeFocused`, `toHaveValue` and `boundingBox`. Two of the buttons change their names on the way.

</details>

<details>
<summary>Solution</summary>

[`window.spec.ts`](../tests/e2e/window.spec.ts): `Escape does nothing to a docked, minimized or full-screen window`.

</details>

## Datepicker

Page: [`forms/datepicker`](https://olgakren.github.io/ui-automation-playground/forms/datepicker). Three fields that open a calendar. The calendars open on the current month, and past days can't be chosen.

### Datepicker 1. A parcel on the first of April

**Level:** medium

Let today be 9 March 2026. Choose 1 April 2026 as the delivery date, without going to another month. Check the date in the field and below it. Then clear the field.

<details>
<summary>Hint</summary>

The page asks the browser for the date: read about `page.clock.setFixedTime`, and call it before you open the page. A search for a button named "1" finds 14 days, and the exact text "1" is there twice, because the calendar also shows days of the months around it. Look at the full names of the days in the accessibility tree. Once a date is chosen, a second button has "Delivery date" in its name: read about the `exact` option.

</details>

<details>
<summary>Solution</summary>

[`datepicker.spec.ts`](../tests/e2e/datepicker.spec.ts):

- `picking a day from the next month shown in the grid selects that date`
- `the clear button empties the input and the status`

</details>

### Datepicker 2. Free appointments

**Level:** medium

Let today be 9 March 2026. Appointments are possible for 14 days from tomorrow, here from March 10 to March 23, 2026. Check the first and the last possible day, the days next to them, and that the user can't go to another month.

<details>
<summary>Hint</summary>

Set the date with `page.clock.setFixedTime` before you open the page. Don't click to find out: a click on a day that can't be chosen runs until the timeout. Read about `toBeDisabled` and `toBeEnabled`.

</details>

<details>
<summary>Solution</summary>

[`datepicker.spec.ts`](../tests/e2e/datepicker.spec.ts):

- `only the 14 days from tomorrow can be picked`
- `previous and next month buttons are disabled`

</details>

### Datepicker 3. A trip, the other way round

**Level:** medium

Let today be 9 March 2026. Choose a trip from March 12 to March 20, 2026, but click the last day first. Check what the page shows after the first click and after the second.

<details>
<summary>Hint</summary>

Set the date with `page.clock.setFixedTime` before you open the page. A range takes two clicks. After the first one the calendar stays open and the page says what is missing; after the second one it closes. The page puts the two days in order, so check the result and not the order of your clicks. The dash between the dates is not the one on your keyboard: copy it from the page.

</details>

<details>
<summary>Solution</summary>

[`datepicker.spec.ts`](../tests/e2e/datepicker.spec.ts):

- `clicking the later day first still gives start before end`
- `the calendar stays open after the first click and closes after the second`

</details>

### Datepicker 4. Close without choosing

**Level:** hard

Open the calendar of "Delivery date" and close it with Escape. Check that no date was chosen.

<details>
<summary>Hint</summary>

If you press Escape right after the click, the calendar often stays open: it depends on the browser and the speed of the computer. Escape works only when the focus is inside the calendar, and the focus gets there a moment after it opens. Find out which button gets it, and read about `toBeFocused`.

</details>

<details>
<summary>Solution</summary>

[`datepicker.spec.ts`](../tests/e2e/datepicker.spec.ts):

- `Escape closes the calendar once focus has moved into it, without picking a date`
- `Delivery date: Escape does nothing while focus is still on the input`

</details>

## Calendar

Page: [`extra/calendar`](https://olgakren.github.io/ui-automation-playground/extra/calendar). Two calendars that are always open and start on the current month.

### Calendar 1. Today

**Level:** medium

Both calendars open on the current month and mark today. Check it with a test that gives the same result next week and next year, for example as if today was 14 May 2027.

<details>
<summary>Hint</summary>

The page asks the browser for the date, and you can change what the browser answers. Read about `page.clock.setFixedTime`, and call it before you open the page. Today is marked with a color, and also with an ARIA attribute.

</details>

<details>
<summary>Solution</summary>

[`calendar.spec.ts`](../tests/e2e/calendar.spec.ts): `both calendars open on the current month and mark today: May 2027`.

</details>

### Calendar 2. The first of May

**Level:** medium

Let today be 14 May 2027. Choose 1 May 2027 in "Single date". Check that only this day is selected, and that "Date range" stays empty.

<details>
<summary>Hint</summary>

Every day is there twice, once in each calendar, so start from the right section. Even there a search for "1 May 2027" finds four days: 11, 21 and 31 May contain it too. Read about chaining locators and the `exact` option.

</details>

<details>
<summary>Solution</summary>

[`calendar.spec.ts`](../tests/e2e/calendar.spec.ts): `picking a day`. The test chooses another day.

</details>

### Calendar 3. Far away

**Level:** medium

Go to March 2031 in "Single date" without clicking through every month, and choose 5 March 2031.

<details>
<summary>Hint</summary>

The heading between the arrows is a button. It takes you to the months and then to the years, and its name changes on the way, so a locator for the old name finds nothing any more. In the last view it is only text. Look for the button again after every step.

</details>

<details>
<summary>Solution</summary>

[`calendar.spec.ts`](../tests/e2e/calendar.spec.ts): `month, year and decade navigation`.

</details>

## Smart Table

Page: [`tables/smart-table`](https://olgakren.github.io/ui-automation-playground/tables/smart-table). 25 people on three pages, with filters, sorting and editing.

### Smart Table 1. Find a person

**Level:** easy

Find everybody who is 34 and has "ha" in the last name. Check the row that is left, and what the page says about the number of rows.

<details>
<summary>Hint</summary>

The table has two rows at the top that are not people: the headings and the filters. A search for all rows finds them too, so one person makes three rows. Read about `filter` on a locator, and about `toHaveText`.

</details>

<details>
<summary>Solution</summary>

[`smart-table.spec.ts`](../tests/e2e/smart-table.spec.ts): `filters combine and ignore outer spaces`.

</details>

### Smart Table 2. Youngest first

**Level:** medium

Sort the people by age, first from the youngest and then from the oldest. Check the order of the rows, and that the heading of the column says which order it is.

<details>
<summary>Hint</summary>

A search for a button named "Age" finds six, because the letters are also in "Page 1" and "Next page". Read about the `exact` option. `toHaveText` can take a list and then checks the order too. For the heading, look at its ARIA attributes.

</details>

<details>
<summary>Solution</summary>

[`smart-table.spec.ts`](../tests/e2e/smart-table.spec.ts): `sorts in three steps`.

</details>

### Smart Table 3. Two people, one name

**Level:** medium

Two people are called Ann Lee. Show only them, and change the last name of the one who is 28 to Park. Check that the other one is still Ann Lee.

<details>
<summary>Hint</summary>

Only the ID tells the two apart, and the name of the button for ID 2 is also a part of the name of the button for ID 21. While you edit, a search for "Last name" finds two fields, because the filter has these words in its name too. Read about the `exact` option, and about chaining locators to stay inside one row. After you save, the filter works on the new name too: if the person no longer matches it, the row goes away, and the page says so.

</details>

<details>
<summary>Solution</summary>

[`smart-table.spec.ts`](../tests/e2e/smart-table.spec.ts): `edits a row`. The test edits the same person, without a filter.

</details>

### Smart Table 4. Delete, or not

**Level:** medium

Delete a person and check that they are gone. Then start to delete another one, change your mind, and check that nothing has changed.

<details>
<summary>Hint</summary>

If you only click "Delete", nothing happens, and there is no error either. The question comes from the browser and not from the page, and Playwright answers "no" when nobody else does. Read about the `dialog` event of the page.

</details>

<details>
<summary>Solution</summary>

[`smart-table.spec.ts`](../tests/e2e/smart-table.spec.ts):

- `deletes a row`
- `a declined delete changes nothing`

</details>

### Smart Table 5. One thing at a time

**Level:** medium

Start to edit a person. Check that adding, filtering, sorting, changing pages and the buttons of the other rows are not possible until you save or cancel.

<details>
<summary>Hint</summary>

Don't try it with clicks: a click on such a button runs until the timeout. Read about `toBeDisabled` and `toBeEnabled`. Check the same controls again after you cancel.

</details>

<details>
<summary>Solution</summary>

[`smart-table.spec.ts`](../tests/e2e/smart-table.spec.ts): `disables everything else`.

</details>

## Tree Grid

Page: [`tables/tree-grid`](https://olgakren.github.io/ui-automation-playground/tables/tree-grid). A table of files and folders that open and close.

### Tree Grid 1. Look into a folder

**Level:** easy

Open the folder "Pictures" and check what is in it. Close it and check that its content is gone.

<details>
<summary>Hint</summary>

While a folder is closed, its files are not hidden but missing from the page: read about `toHaveCount`. The button gets another name when the folder opens, so its old locator finds nothing any more.

</details>

<details>
<summary>Solution</summary>

[`tree-grid.spec.ts`](../tests/e2e/tree-grid.spec.ts): `expands and collapses with the button`.

</details>

### Tree Grid 2. Size and kind

**Level:** medium

Check the size and the kind of "Garden.jpg", which is in "Pictures", and the number of items in "Documents".

<details>
<summary>Hint</summary>

It looks like a table, but a search for the role `cell` finds nothing. Look at the accessibility tree to see which role the cells have here. The cell and the row of a folder also have the name of its button in their own name, so a search for exactly "Documents" doesn't find them. Read about `filter` with a text.

</details>

<details>
<summary>Solution</summary>

[`tree-grid.spec.ts`](../tests/e2e/tree-grid.spec.ts): `shows every item with its cells`.

</details>

### Tree Grid 3. How deep is the beach?

**Level:** hard

Open "Pictures" and then "Holidays". Check that "Beach.jpg" is on the third level, and that a screen reader user can tell which folders are open.

<details>
<summary>Hint</summary>

In the page all rows lie side by side, so a search inside the row of "Pictures" doesn't find "Garden.jpg". The level, and whether a folder is open, are only in ARIA attributes. Read about the options `level` and `expanded` of `getByRole`.

</details>

<details>
<summary>Solution</summary>

[`tree-grid.spec.ts`](../tests/e2e/tree-grid.spec.ts): `expands and collapses with the button`.

</details>

### Tree Grid 4. Without a mouse

**Level:** hard

Open every folder using only the keyboard, and check that all 18 items are shown.

<details>
<summary>Hint</summary>

Tab doesn't go from row to row: after one row and its button it leaves the table. The other rows are reached with the arrow keys, and these also open and close folders. Read about `page.keyboard` and `toBeFocused`.

</details>

<details>
<summary>Solution</summary>

[`tree-grid.spec.ts`](../tests/e2e/tree-grid.spec.ts): `every folder can be opened by keyboard only`.

</details>

## File Download

Page: [`extra/file-download`](https://olgakren.github.io/ui-automation-playground/extra/file-download). A page that makes a PDF.

### File Download 1. Get the file

**Level:** medium

Download a delivery note for Ann. Check the name of the file, and that Ann is really in it.

<details>
<summary>Hint</summary>

The PDF is made in the browser, so waiting for a response with a PDF in it doesn't help: there is none. Read about the `download` event, and start waiting for it before you click. The first download takes longer than the next ones. The recipient's name can be found in the file as plain text.

</details>

<details>
<summary>Solution</summary>

[`file-download.spec.ts`](../tests/e2e/file-download.spec.ts): `downloads a PDF with the recipient`.

</details>

### File Download 2. Not every name is allowed

**Level:** medium

Try to download the note with no recipient, with 41 characters, and with a name that has an accent. Check the message each time, and that no file comes.

<details>
<summary>Hint</summary>

How do you check that something does not come? If you look at once, a wrong file may still be on its way. One answer: download a correct file afterwards and check that it is the only one. Read about `page.on` for collecting downloads, and about parameterized tests.

</details>

<details>
<summary>Solution</summary>

[`file-download.spec.ts`](../tests/e2e/file-download.spec.ts):

- `rejects an invalid recipient: empty`
- `rejects an invalid recipient: 41 characters`
- `rejects an invalid recipient: an accent`

</details>

### File Download 3. Impatient user

**Level:** hard

During the first download the button changes, and pressing it again must not give the user a second file. Check both.

<details>
<summary>Hint</summary>

This state is short, but you can make it last: the first download loads a separate script, and you can hold it back. Read about `page.route`. The button has no `disabled` attribute, only `aria-disabled`, and a normal click waits until it is enabled again. So a click in the meantime needs the `force` option.

</details>

<details>
<summary>Solution</summary>

[`file-download.spec.ts`](../tests/e2e/file-download.spec.ts): `shows that it is loading and ignores a second click`.

</details>

### File Download 4. When the network fails

**Level:** hard

The first download also loads the PDF generator. Check what the user sees if that fails, and that the next try works.

<details>
<summary>Hint</summary>

Watch the network panel during the first download to find the file. Part of its name changes when the site gets a new version, so match only the part that stays. Read about `page.route`, `abort` and `unroute`.

</details>

<details>
<summary>Solution</summary>

[`file-download.spec.ts`](../tests/e2e/file-download.spec.ts): `a failed load shows an error, and the next try works`.

</details>

## Dashboard

Page: [`./`](https://olgakren.github.io/ui-automation-playground/). Devices, a temperature slider, contacts and a log of events. This is the home page, so its path is `./`.

### Dashboard 1. Switch on the fan

**Level:** easy

Switch on the fan and check that its card says so. Then check that the event log has noticed it.

<details>
<summary>Hint</summary>

Until you open the "Event log" tab, the log is in the page but hidden, and a search by role doesn't find it. The log also gets events of its own, so don't expect yours to stay the first one.

</details>

<details>
<summary>Solution</summary>

[`dashboard.spec.ts`](../tests/e2e/dashboard.spec.ts): `switches a device`.

</details>

### Dashboard 2. Set the temperature

**Level:** medium

Set the temperature to 24 °C with the keyboard, then to 27 °C with the mouse. Check the value each time, and check that one drag adds only one event to the log.

<details>
<summary>Hint</summary>

`fill` fails with an error, because the slider is not an input. Read about `press` for the keyboard, and about `page.mouse` and `boundingBox` for the drag. The log can be paused, so that no other events get in between.

</details>

<details>
<summary>Solution</summary>

[`dashboard.spec.ts`](../tests/e2e/dashboard.spec.ts):

- `slider by keyboard`
- `one drag adds one event`

</details>

### Dashboard 3. Every five seconds

**Level:** hard

The page says how often the log gets a new event. Check that this is true, and that "Pause" stops it. Your test shouldn't take longer than a few seconds.

<details>
<summary>Hint</summary>

If you count the events twice, the number may have changed in between without any mistake of the page. And waiting for real makes the test slow. Read about `page.clock`: `install` before you open the page, then `pauseAt` and `runFor`.

</details>

<details>
<summary>Solution</summary>

[`dashboard.spec.ts`](../tests/e2e/dashboard.spec.ts): `the interval`.

</details>

### Dashboard 4. What time is it in India?

**Level:** hard

The log shows when each event happened, in the user's own time. Switch on a device at 10:00 UTC and check the time that a user in India sees.

<details>
<summary>Hint</summary>

Without preparation this test depends on the computer it runs on. You need two things: a time zone for the browser and a fixed time for the page. Read about the `timezoneId` option and `page.clock`. Each time in the log also has an attribute with the same moment in UTC.

</details>

<details>
<summary>Solution</summary>

[`dashboard.spec.ts`](../tests/e2e/dashboard.spec.ts): `events while paused`.

</details>

## Toastr

Page: [`overlays/toastr`](https://olgakren.github.io/ui-automation-playground/overlays/toastr). Short messages that show up at the edge of the screen. You choose how they look and behave.

### Toastr 1. Bad news

**Level:** easy

Show a message of the type "Error" with your own title and text. Check that it says what you wrote and looks like an error.

<details>
<summary>Hint</summary>

The message is outside the main part of the page, so look for it in the whole page: it has the role of an alert. It goes away after 3 seconds, unless you change that in the settings. The type is shown by an icon, and the icon has a name.

</details>

<details>
<summary>Solution</summary>

[`toastr.spec.ts`](../tests/e2e/toastr.spec.ts): `shows a toast with the chosen type, title and message`.

</details>

### Toastr 2. Twice the same

**Level:** medium

Show the same message twice and let both stay on the screen. Close one of them and check that the other is still there.

<details>
<summary>Hint</summary>

The two messages are the same, so filtering by text finds both, and there are two buttons for closing. Read about `first` and `nth`, and about `toHaveCount`. The duration in the settings decides whether the messages stay.

</details>

<details>
<summary>Solution</summary>

[`toastr.spec.ts`](../tests/e2e/toastr.spec.ts): `close button: "Close toast" closes only its own toast`. The test gives the two messages different titles.

</details>

### Toastr 3. Too many messages

**Level:** medium

Show five messages with different titles in the same corner and let them stay. Check how many the user sees, and what happens when one is closed. Then remove them all at once.

<details>
<summary>Hint</summary>

The page shows only three at a time in one place. The others wait and are not in the page yet, although the counter already includes them. Read about `toHaveCount`. After you remove all, make sure that no waiting message moves up.

</details>

<details>
<summary>Solution</summary>

[`toastr.spec.ts`](../tests/e2e/toastr.spec.ts):

- `only 3 toasts at once per position, the rest queue`
- `counter counts every shown toast and survives Clear all`
- `"Clear all" removes queued toasts too`

</details>

### Toastr 4. Click on it

**Level:** hard

With "Close on click" switched on, a click on the message closes it. Check that with the setting off the same click does nothing.

<details>
<summary>Hint</summary>

A message fades out when it closes, and all that time it counts as visible. So "still visible" right after the click passes even when the message is closing. Try your check with the setting on: it should fail there. To look after the fading would have ended, read about `page.clock`.

</details>

<details>
<summary>Solution</summary>

[`toastr.spec.ts`](../tests/e2e/toastr.spec.ts):

- `close on click, on: a click anywhere on the toast closes it`
- `close on click, off: a click on the toast does nothing`

</details>

### Toastr 5. Give me time to read

**Level:** hard

Show two messages that go away after 1 second. Check that both stay while the user points at one of them, and find out how long they stay after the pointer leaves.

<details>
<summary>Hint</summary>

Pointing at one message stops the time for all of them, and afterwards the time starts again from the beginning. In a test with real time you would only guess. Read about `page.clock`, `runFor` and `hover`. Move the pointer away on purpose, by pointing at something else.

</details>

<details>
<summary>Solution</summary>

[`toastr.spec.ts`](../tests/e2e/toastr.spec.ts): `hovering one toast pauses all, and leaving restarts the full duration`.

</details>

## Drag & Drop

Page: [`extra/drag-drop`](https://olgakren.github.io/ui-automation-playground/extra/drag-drop). Two lists of tasks. A task can be moved from one to the other.

### Drag & Drop 1. Done with the plants

**Level:** easy

Delete the task "Water the plants". Check that the other three tasks are still there.

<details>
<summary>Hint</summary>

Another task begins with the same words, so a loose search finds two buttons and two texts. Read about the `exact` option.

</details>

<details>
<summary>Solution</summary>

[`drag-drop.spec.ts`](../tests/e2e/drag-drop.spec.ts): `a middle task: focus goes to the next "Delete"`. The test deletes the other, longer task.

</details>

### Drag & Drop 2. Not done after all

**Level:** medium

Move "Buy stamps" from "Done" to "To do" with the mouse. Check both lists.

<details>
<summary>Hint</summary>

If you drag the text of the task, nothing happens. Look for the part of the card that can be dragged, and at its name. Read about `dragTo`, and about `page.mouse` for doing the same step by step.

</details>

<details>
<summary>Solution</summary>

[`drag-drop.spec.ts`](../tests/e2e/drag-drop.spec.ts):

- `moves a task to Done and back, to the end of the list`
- `only the handle starts a drag`

</details>

### Drag & Drop 3. For those who can't see it

**Level:** medium

A screen reader tells its user what happens during a drag. Pick up a task with the mouse, take it out of its list and drop it outside both lists. Check that each step has its message.

<details>
<summary>Hint</summary>

The messages are in the page, but too small to see. Find the element in the accessibility tree by its role, the one for status messages. `dragTo` does all steps at once and leaves you no time to check in between: read about `page.mouse`.

</details>

<details>
<summary>Solution</summary>

[`drag-drop.spec.ts`](../tests/e2e/drag-drop.spec.ts): `a mouse drag announces leaving the columns and a drop outside`.

</details>

### Drag & Drop 4. Between the lists

**Level:** hard

Drag a task out of "To do", but let go of it in the space between the two lists. Check that it stays in "To do".

<details>
<summary>Hint</summary>

The pointer decides where a task goes, not the card, even when the card already covers a part of "Done". `dragTo` aims at an element, and here there is none to aim at. Work out the point from the positions of the two lists: read about `boundingBox` and `page.mouse`.

</details>

<details>
<summary>Solution</summary>

[`drag-drop.spec.ts`](../tests/e2e/drag-drop.spec.ts): `a drop with the pointer between the columns changes nothing`.

</details>

### Drag & Drop 5. Without a mouse

**Level:** hard

Move a task to the other list with the keyboard, as the page describes. The test has to pass every time.

<details>
<summary>Hint</summary>

If you press the keys one right after the other, the task sometimes moves and sometimes doesn't. After the task is picked up, the page needs a moment before it listens to the next key, and it doesn't show when it is ready. Read about `page.clock`: with a paused clock you decide when that moment is over. The hidden messages from Drag & Drop 3 tell you whether a key has arrived.

</details>

<details>
<summary>Solution</summary>

[`drag-drop.spec.ts`](../tests/e2e/drag-drop.spec.ts): `Space picks up, one arrow moves, Space drops`.

</details>

## Charts

Page: [`charts`](https://olgakren.github.io/ui-automation-playground/charts). Three charts with buttons that switch parts of them on and off.

### Charts 1. Drinks in June

**Level:** medium

Check the three numbers in "Drinks sold in June". Then switch off "Tea" in this chart, and check that it is gone from here but not from "Drinks sold per month".

<details>
<summary>Hint</summary>

This chart is one picture, so there are no elements for the numbers in it. A screen reader user gets the numbers as a description: read about `toHaveAccessibleDescription`. "Tea" is a button in two charts, so start from the right one.

</details>

<details>
<summary>Solution</summary>

[`charts.spec.ts`](../tests/e2e/charts.spec.ts):

- `the description follows the buttons`
- `a button affects only its own chart`

</details>

### Charts 2. Does the picture change?

**Level:** medium

The numbers of "Drinks sold in June" change when "Tea" is switched off. Check that the drawing itself changes too.

<details>
<summary>Hint</summary>

You can't ask a picture what is in it, but you can compare two. Read about `screenshot` on a locator. First take two pictures without a change and check that they are the same, or a difference proves nothing. Keep the pointer away from the chart: it changes the drawing too.

</details>

<details>
<summary>Solution</summary>

[`charts.spec.ts`](../tests/e2e/charts.spec.ts): `a button changes the pie`.

</details>

### Charts 3. Point at the coffee

**Level:** hard

Point at the slice for coffee in "Drinks sold in June" and check what the chart shows.

<details>
<summary>Hint</summary>

`hover` goes to the middle of the chart, and there you get the numbers for juice. Work out a point inside the right slice from the position of the chart: read about `boundingBox` and `page.mouse`. The chart is far down on the page, so scroll to it first. The box that opens doesn't have the role of a tooltip. Look for its text inside the chart.

</details>

<details>
<summary>Solution</summary>

[`charts.spec.ts`](../tests/e2e/charts.spec.ts): `pie tooltips`.

</details>

### Charts 4. Charts that don't come

**Level:** hard

The charts are loaded separately from the page. Check what the user sees while they are on their way, what happens if they can't be loaded, and that the user can try again.

<details>
<summary>Hint</summary>

Watch the network panel to find the file. Part of its name changes when the site gets a new version, so match only the part that stays. Read about `page.route`: it can hold a file back, stop it, and let it through later.

</details>

<details>
<summary>Solution</summary>

[`charts.spec.ts`](../tests/e2e/charts.spec.ts):

- `shows that it is loading`
- `a failed load, and trying again`

</details>

## What you practise

| Skill                                          | Read about                                               | Exercises                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ---------------------------------------------- | -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Exact names                                    | `exact`                                                  | [Form Layouts 3](#form-layouts-3-sign-in-with-the-horizontal-form), [Form Layouts 4](#form-layouts-4-show-the-password), [Login 1](#login-1-sign-in-and-out), [Register 1](#register-1-create-an-account), [Reset Password 2](#reset-password-2-set-a-new-password), [Reset Password 3](#reset-password-3-show-one-password-at-a-time), [Dialog 1](#dialog-1-contact-card), [Datepicker 1](#datepicker-1-a-parcel-on-the-first-of-april), [Calendar 2](#calendar-2-the-first-of-may), [Smart Table 2](#smart-table-2-youngest-first), [Smart Table 3](#smart-table-3-two-people-one-name), [Drag & Drop 1](#drag--drop-1-done-with-the-plants)                                                       |
| Scoping: searching inside one part of the page | chaining locators, `filter`                              | [Form Layouts 2](#form-layouts-2-fill-in-one-form-of-six), [Window 2](#window-2-two-windows), [Calendar 2](#calendar-2-the-first-of-may), [Smart Table 3](#smart-table-3-two-people-one-name), [Charts 1](#charts-1-drinks-in-june)                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Fields without a visible label                 | `getByPlaceholder`, accessible names                     | [Form Layouts 1](#form-layouts-1-send-a-message), [Form Layouts 2](#form-layouts-2-fill-in-one-form-of-six), [Tooltip 1](#tooltip-1-the-button-with-a-question-mark)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Things outside their section                   | roles, searching the whole page                          | [Tooltip 1](#tooltip-1-the-button-with-a-question-mark), [Dialog 1](#dialog-1-contact-card), [Popover 1](#popover-1-four-boxes), [Toastr 1](#toastr-1-bad-news)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Reading the accessibility tree                 | ARIA roles and attributes                                | [Tree Grid 2](#tree-grid-2-size-and-kind), [Tree Grid 3](#tree-grid-3-how-deep-is-the-beach), [Charts 1](#charts-1-drinks-in-june), [Drag & Drop 3](#drag--drop-3-for-those-who-cant-see-it)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Messages that belong to a field                | `toHaveAccessibleDescription`                            | [Login 2](#login-2-what-went-wrong), [Register 2](#register-2-password-rules)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Waiting for a result                           | assertions that wait                                     | [Login 1](#login-1-sign-in-and-out), [Login 2](#login-2-what-went-wrong), [Register 1](#register-1-create-an-account), [Request Password 1](#request-password-1-ask-for-a-link), [Request Password 2](#request-password-2-does-the-page-give-away-who-has-an-account), [Reset Password 2](#reset-password-2-set-a-new-password), [Popover 2](#popover-2-change-the-nickname), [Popover 3](#popover-3-shipping-info), [Window 1](#window-1-send-feedback), [Datepicker 3](#datepicker-3-a-trip-the-other-way-round)                                                                                                                                                                                   |
| Names that change                              | looking for the element again                            | [Window 3](#window-3-put-it-aside), [Window 4](#window-4-escape), [Calendar 3](#calendar-3-far-away), [Tree Grid 1](#tree-grid-1-look-into-a-folder)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Hidden, or not in the page                     | `toBeHidden`, `toHaveCount`                              | [Window 3](#window-3-put-it-aside), [Tree Grid 1](#tree-grid-1-look-into-a-folder), [Dashboard 1](#dashboard-1-switch-on-the-fan), [Toastr 3](#toastr-3-too-many-messages)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Disabled controls                              | `toBeDisabled`, `force`                                  | [Form Layouts 5](#form-layouts-5-overnight-delivery), [Login 3](#login-3-while-the-page-is-busy), [Request Password 3](#request-password-3-too-late-to-change), [Tooltip 4](#tooltip-4-why-cant-i-delete), [Datepicker 2](#datepicker-2-free-appointments), [Smart Table 5](#smart-table-5-one-thing-at-a-time), [File Download 3](#file-download-3-impatient-user)                                                                                                                                                                                                                                                                                                                                  |
| A fake clock                                   | `page.clock`                                             | [Login 3](#login-3-while-the-page-is-busy), [Register 3](#register-3-somebody-already-has-this-email), [Request Password 3](#request-password-3-too-late-to-change), [Tooltip 3](#tooltip-3-slow-on-purpose), [Dialog 4](#dialog-4-it-must-stay-open), [Datepicker 1](#datepicker-1-a-parcel-on-the-first-of-april), [Datepicker 2](#datepicker-2-free-appointments), [Datepicker 3](#datepicker-3-a-trip-the-other-way-round), [Calendar 1](#calendar-1-today), [Dashboard 3](#dashboard-3-every-five-seconds), [Dashboard 4](#dashboard-4-what-time-is-it-in-india), [Toastr 4](#toastr-4-click-on-it), [Toastr 5](#toastr-5-give-me-time-to-read), [Drag & Drop 5](#drag--drop-5-without-a-mouse) |
| Checking that nothing happened                 | `page.clock`, comparing with a case where it does happen | [Dialog 4](#dialog-4-it-must-stay-open), [Window 4](#window-4-escape), [Popover 2](#popover-2-change-the-nickname), [Smart Table 4](#smart-table-4-delete-or-not), [File Download 2](#file-download-2-not-every-name-is-allowed), [Toastr 4](#toastr-4-click-on-it), [Drag & Drop 4](#drag--drop-4-between-the-lists)                                                                                                                                                                                                                                                                                                                                                                                |
| Repeated and equal elements                    | `first`, `nth`, `toHaveCount`                            | [Toastr 2](#toastr-2-twice-the-same), [Toastr 3](#toastr-3-too-many-messages)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Rows of a table                                | `filter`, `toHaveText` with a list                       | [Smart Table 1](#smart-table-1-find-a-person), [Smart Table 2](#smart-table-2-youngest-first), [Tree Grid 2](#tree-grid-2-size-and-kind)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Covered elements                               | actionability checks                                     | [Tooltip 4](#tooltip-4-why-cant-i-delete), [Dialog 2](#dialog-2-save-or-cancel), [Dialog 3](#dialog-3-the-page-behind)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| One test for many values                       | parameterized tests                                      | [Form Layouts 4](#form-layouts-4-show-the-password), [Register 2](#register-2-password-rules), [File Download 2](#file-download-2-not-every-name-is-allowed)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Hover                                          | `hover`                                                  | [Tooltip 1](#tooltip-1-the-button-with-a-question-mark), [Tooltip 2](#tooltip-2-on-the-right-side), [Tooltip 3](#tooltip-3-slow-on-purpose), [Tooltip 4](#tooltip-4-why-cant-i-delete), [Popover 3](#popover-3-shipping-info), [Toastr 5](#toastr-5-give-me-time-to-read)                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Mouse and coordinates                          | `page.mouse`, `boundingBox`                              | [Tooltip 2](#tooltip-2-on-the-right-side), [Dialog 2](#dialog-2-save-or-cancel), [Window 4](#window-4-escape), [Dashboard 2](#dashboard-2-set-the-temperature), [Drag & Drop 3](#drag--drop-3-for-those-who-cant-see-it), [Drag & Drop 4](#drag--drop-4-between-the-lists), [Charts 3](#charts-3-point-at-the-coffee)                                                                                                                                                                                                                                                                                                                                                                                |
| Drag and drop                                  | `dragTo`, `page.mouse`                                   | [Dashboard 2](#dashboard-2-set-the-temperature), [Drag & Drop 2](#drag--drop-2-not-done-after-all), [Drag & Drop 3](#drag--drop-3-for-those-who-cant-see-it), [Drag & Drop 4](#drag--drop-4-between-the-lists), [Drag & Drop 5](#drag--drop-5-without-a-mouse)                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Keyboard and focus                             | `page.keyboard`, `toBeFocused`                           | [Datepicker 4](#datepicker-4-close-without-choosing), [Request Password 3](#request-password-3-too-late-to-change), [Tree Grid 4](#tree-grid-4-without-a-mouse), [Dashboard 2](#dashboard-2-set-the-temperature), [Drag & Drop 5](#drag--drop-5-without-a-mouse), [Window 4](#window-4-escape)                                                                                                                                                                                                                                                                                                                                                                                                       |
| Native dialogs                                 | the `dialog` event                                       | [Smart Table 4](#smart-table-4-delete-or-not)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Downloads                                      | the `download` event                                     | [File Download 1](#file-download-1-get-the-file), [File Download 2](#file-download-2-not-every-name-is-allowed)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Network                                        | `page.route`                                             | [File Download 3](#file-download-3-impatient-user), [File Download 4](#file-download-4-when-the-network-fails), [Charts 4](#charts-4-charts-that-dont-come)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Saved sign-in                                  | `storageState`                                           | [Login 4](#login-4-start-signed-in)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Addresses                                      | `page.goto`, `toHaveURL`                                 | [Reset Password 1](#reset-password-1-an-old-link)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Time zones                                     | `timezoneId`                                             | [Dashboard 4](#dashboard-4-what-time-is-it-in-india)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Pictures                                       | `screenshot`                                             | [Charts 2](#charts-2-does-the-picture-change)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
