import { getFirstCollision, type Collision } from '@dnd-kit/core'

import type { ColumnId } from './tasks'

/**
 * The column a drop would go to right now, or null outside both. dnd-kit's own `over` is updated a
 * few milliseconds after the collisions, so a key pressed right after an arrow would still see the
 * old column there.
 */
export function columnUnderCard(collisions: Collision[] | null): ColumnId | null {
  return getFirstCollision(collisions, 'id') as ColumnId | null
}
