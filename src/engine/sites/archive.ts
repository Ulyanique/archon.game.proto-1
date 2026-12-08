import { buildArchiveAntenna } from './archive-parts/antenna'
import { buildArchiveCultures } from './archive-parts/cultures'
import { buildArchiveEntrance } from './archive-parts/entrance'
import { buildArchiveExterior } from './archive-parts/exterior'
import { populateArchive } from './archive-parts/guards'
import { buildArchiveLighting } from './archive-parts/lighting'
import { buildArchiveShell } from './archive-parts/shell'
import { buildArchiveStaffRoom } from './archive-parts/staff-room'
import { buildArchiveStorage } from './archive-parts/storage'
import type { B } from './builder'

// Один B на весь сайт: общие IDs и последовательность спецификаций.
export function buildArchive(b: B) {
  buildArchiveShell(b)
  buildArchiveEntrance(b)
  buildArchiveCultures(b)
  buildArchiveStorage(b)
  buildArchiveStaffRoom(b)
  buildArchiveLighting(b)
  buildArchiveExterior(b)
  populateArchive(b)
  buildArchiveAntenna(b)
}
