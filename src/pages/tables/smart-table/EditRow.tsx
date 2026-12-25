import { Button, Group, Table, TextInput } from '@mantine/core'

import { isRepeatedClick, ROW_BUTTON_PROPS } from './buttons'
import { COLUMN_LABELS, FIELDS, type Field, type FieldErrors, type FieldValues } from './people'
import classes from './smart-table.module.css'

type EditRowProps = {
  /** The person's ID, or "New". */
  idText: string
  /** The form is outside the table: a form can't wrap a table row. */
  formId: string
  fieldId: (field: Field) => string
  values: FieldValues
  errors: FieldErrors
  onChange: (field: Field, value: string) => void
  onCancel: () => void
}

export function EditRow({
  idText,
  formId,
  fieldId,
  values,
  errors,
  onChange,
  onCancel,
}: EditRowProps) {
  return (
    <Table.Tr
      onKeyDown={(event) => {
        // While an input method is composing, Escape belongs to it.
        if (event.key === 'Escape' && !event.nativeEvent.isComposing) onCancel()
      }}
    >
      <Table.Td>
        <div className={classes.text}>{idText}</div>
      </Table.Td>
      {FIELDS.map((field) => (
        <Table.Td key={field}>
          {/* PLAYGROUND-CHALLENGE: "First name" is inside "Filter by first name", so a non-exact
              label finds two inputs during an edit: trains exact: true or scoping to the row.
              Page design: a filter's label has to name its column. */}
          <TextInput
            id={fieldId(field)}
            form={formId}
            size="xs"
            aria-label={COLUMN_LABELS[field]}
            autoComplete="off"
            // No maxLength: it would cut the text, and the "too long" error could never show.
            value={values[field]}
            error={errors[field]}
            onChange={(event) => onChange(field, event.currentTarget.value)}
          />
        </Table.Td>
      ))}
      <Table.Td>
        <Group gap={8} wrap="nowrap">
          <Button
            {...ROW_BUTTON_PROPS}
            type="submit"
            form={formId}
            // The second click of a double-click on "Edit" lands here. It must not submit.
            onClick={(event) => {
              if (isRepeatedClick(event)) event.preventDefault()
            }}
          >
            Save
          </Button>
          <Button
            {...ROW_BUTTON_PROPS}
            variant="default"
            onClick={(event) => {
              if (!isRepeatedClick(event)) onCancel()
            }}
          >
            Cancel
          </Button>
        </Group>
      </Table.Td>
    </Table.Tr>
  )
}
