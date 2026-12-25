import { Button, Group, Table } from '@mantine/core'

import { isRepeatedClick, ROW_BUTTON_PROPS } from './buttons'
import { describePerson, type Person } from './people'
import classes from './smart-table.module.css'

type PersonRowProps = {
  person: Person
  editButtonId: string
  deleteButtonId: string
  disabled: boolean
  onEdit: () => void
  onDelete: () => void
}

export function PersonRow({
  person,
  editButtonId,
  deleteButtonId,
  disabled,
  onEdit,
  onDelete,
}: PersonRowProps) {
  const description = describePerson(person)

  return (
    <Table.Tr>
      {[
        person.id,
        person.firstName,
        person.lastName,
        person.username,
        person.email,
        person.age,
      ].map((value, index) => (
        <Table.Td key={index}>
          <div className={classes.text}>{value}</div>
        </Table.Td>
      ))}
      <Table.Td>
        <Group gap={8} wrap="nowrap">
          <Button
            {...ROW_BUTTON_PROPS}
            id={editButtonId}
            variant="light"
            aria-label={`Edit ${description}`}
            disabled={disabled}
            // The second click of a double-click on "Save" or "Cancel" can land here.
            onClick={(event) => {
              if (!isRepeatedClick(event)) onEdit()
            }}
          >
            Edit
          </Button>
          <Button
            {...ROW_BUTTON_PROPS}
            id={deleteButtonId}
            variant="light"
            color="red"
            aria-label={`Delete ${description}`}
            disabled={disabled}
            // The second click of a double-click on "Cancel" lands here.
            onClick={(event) => {
              if (!isRepeatedClick(event)) onDelete()
            }}
          >
            Delete
          </Button>
        </Group>
      </Table.Td>
    </Table.Tr>
  )
}
