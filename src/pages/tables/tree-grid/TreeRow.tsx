import { ActionIcon, Table } from '@mantine/core'
import { IconChevronDown, IconChevronRight } from '@tabler/icons-react'
import type { CSSProperties, KeyboardEvent, MouseEvent } from 'react'

import { formatSize } from './files'
import type { FileRow } from './table'
import classes from './tree-grid.module.css'

type TreeRowProps = {
  row: FileRow
  /** From 1, among the siblings shown now. */
  position: number
  siblingCount: number
  /** The one row, with its button, that is in the Tab order. */
  isCurrent: boolean
  onCurrent: () => void
}

/** Holding Enter toggles once. Only Enter: held arrow keys must repeat. */
function ignoreHeldEnter(event: KeyboardEvent) {
  if (event.key === 'Enter' && event.repeat) event.preventDefault()
}

export function TreeRow({ row, position, siblingCount, isCurrent, onCurrent }: TreeRowProps) {
  const { name, kind, sizeKb, children } = row.original
  // False for an empty folder.
  const canExpand = row.getCanExpand()
  const isExpanded = row.getIsExpanded()
  const level = row.depth + 1
  const tabIndex = isCurrent ? 0 : -1

  function toggle(expanded: boolean) {
    row.toggleExpanded(expanded)
    onCurrent()
  }

  function handleButtonClick(event: MouseEvent<HTMLButtonElement>) {
    // The second click of a double-click. A click made by the keyboard has 0.
    if (event.detail > 1) return
    // Safari doesn't focus a button on click. The button is under the pointer, so don't scroll.
    event.currentTarget.focus({ preventScroll: true })
    toggle(!isExpanded)
  }

  /** The same keys do the same on the row and, as the event bubbles, on its button. */
  function handleKeyDown(event: KeyboardEvent<HTMLTableRowElement>) {
    const { key, ctrlKey, altKey, shiftKey, metaKey } = event
    const isHomeOrEnd = key === 'Home' || key === 'End'
    // Other combinations belong to the browser: Alt+Left and Cmd+Left mean "back".
    if (altKey || shiftKey || metaKey || (ctrlKey && !isHomeOrEnd)) return

    const element = event.currentTarget
    const focus = (target: Element | null | undefined) => (target as HTMLElement | null)?.focus()

    switch (key) {
      case 'ArrowDown':
        focus(element.nextElementSibling)
        break
      case 'ArrowUp':
        focus(element.previousElementSibling)
        break
      case 'Home':
        focus(element.parentElement?.firstElementChild)
        break
      case 'End':
        focus(element.parentElement?.lastElementChild)
        break
      case 'ArrowRight':
        if (canExpand && !isExpanded) toggle(true)
        break
      case 'ArrowLeft':
        if (canExpand && isExpanded) toggle(false)
        break
      default:
        return
    }
    // Also when the key did nothing: these keys never scroll the page.
    event.preventDefault()
  }

  const ToggleIcon = isExpanded ? IconChevronDown : IconChevronRight

  return (
    // PLAYGROUND-CHALLENGE: the structure is only in aria-level and aria-expanded, not in nested
    // elements: trains getByRole('row', { level, expanded }).
    // Page design: this is how a treegrid is built.
    <Table.Tr
      aria-level={level}
      aria-posinset={position}
      aria-setsize={siblingCount}
      aria-expanded={canExpand ? isExpanded : undefined}
      // PLAYGROUND-CHALLENGE: only one row is in the Tab order: trains arrow-key navigation.
      // Page design: the APG pattern.
      tabIndex={tabIndex}
      onFocus={onCurrent}
      onKeyDown={handleKeyDown}
    >
      <Table.Td>
        <div className={classes.name} style={{ '--level': level } as CSSProperties}>
          {/* PLAYGROUND-CHALLENGE: a folder's Name cell and row are named with the button too
              ("Expand Pictures Pictures"), and that changes on expanding: trains re-locating after
              a state change and filtering by text.
              Page design: the button belongs in the Name cell, and its name has to say what it
              does now. */}
          {canExpand ? (
            <ActionIcon
              variant="subtle"
              color="gray"
              size={24}
              aria-label={`${isExpanded ? 'Collapse' : 'Expand'} ${name}`}
              tabIndex={tabIndex}
              onClick={handleButtonClick}
              onKeyDown={ignoreHeldEnter}
            >
              <ToggleIcon size={16} aria-hidden />
            </ActionIcon>
          ) : (
            <span className={classes.noButton} />
          )}
          <span>{name}</span>
        </div>
      </Table.Td>
      <Table.Td>{formatSize(sizeKb)}</Table.Td>
      <Table.Td>{kind}</Table.Td>
      <Table.Td>{children?.length ?? '—'}</Table.Td>
    </Table.Tr>
  )
}
