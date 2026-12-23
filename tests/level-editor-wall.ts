import assert from 'node:assert/strict'
import type { LevelObject } from '../src/engine/level-editor/document'
import { isLevelDocument } from '../src/engine/level-editor/document'
import { createWallOpening, isValidWallOpenings, snapPointToWallNetwork, wallColliderSections, wallEndpointExtensions, wallEndpointMiterProfiles, wallEndpointTeeProfiles, wallEndpointProfiles, wallOpeningDoorPlacement } from '../src/engine/level-editor/wall'

const scale: [number, number, number] = [4, 3, 0.2]
const door = createWallOpening(scale, [], 'door')!
assert.equal(door.kind, 'door')
assert.ok(Math.abs(door.width * scale[0] - 0.9) < 1e-12)
assert.ok(Math.abs(door.height * scale[1] - 2.1) < 1e-12)
assert.ok(isValidWallOpenings(scale, [door]))
assert.equal(createWallOpening([0.3, 3, 0.2], [], 'door'), null, 'wall too short to fit minimum opening width is rejected')
const network = [{ id: 'wall-segment', name: 'Wall', model: 'box' as const, position: [0, 1.5, 0] as [number, number, number], rotation: [0, 0, 0] as [number, number, number], scale: [4, 3, 0.2] as [number, number, number], wall: { version: 1 as const, openings: [] } }]
assert.deepEqual(snapPointToWallNetwork([2.12, 0, 0.1], network, 0.2), [2, 0, 0], 'nearby points snap to an existing wall endpoint')
const teePoint = snapPointToWallNetwork([0.1, 0, 0.12], network, 0.2)
assert.ok(Math.abs(teePoint[0] - 0.1) < 1e-12 && teePoint[2] === 0, 'new segments snap to an existing wall centerline for T joints')
assert.deepEqual(snapPointToWallNetwork([3, 0, 1], network, 0.2), [3, 0, 1], 'points beyond the snap radius remain unchanged')
const perpendicular = { ...network[0], id: 'wall-perpendicular', position: [2, 1.5, 1] as [number, number, number], rotation: [0, -Math.PI / 2, 0] as [number, number, number], scale: [2, 3, 0.2] as [number, number, number] }
const cornerExtensions = wallEndpointExtensions(network[0], [...network, perpendicular])
assert.ok(Math.abs(cornerExtensions.end - 0.1) < 1e-12, 'right-angle corner extends the wall into the joint by half its thickness')
const perpendicularExtensions = wallEndpointExtensions(perpendicular, [...network, perpendicular])
assert.ok(Math.abs(perpendicularExtensions.start - 0.1) < 1e-12, 'both walls receive a matching overlap at a corner')
const horizontalMiter = wallEndpointMiterProfiles(network[0], [...network, perpendicular])
const perpendicularMiter = wallEndpointMiterProfiles(perpendicular, [...network, perpendicular])
assert.ok(horizontalMiter.end && Math.abs(horizontalMiter.end[0] - 0.1) < 1e-12 && Math.abs(horizontalMiter.end[1] + 0.1) < 1e-12, 'corner endpoint receives a complementary sloped end profile')
assert.ok(perpendicularMiter.start && Math.abs(perpendicularMiter.start[0] + 0.1) < 1e-12 && Math.abs(perpendicularMiter.start[1] - 0.1) < 1e-12, 'opposing wall computes the matching miter profile')
const nearCorner = { ...perpendicular, position: [2.001, 1.5, 1] as [number, number, number] }
assert.deepEqual(wallEndpointMiterProfiles(network[0], [network[0], nearCorner]), {}, 'miter cuts require a truly coincident endpoint; nearby joints keep the overlap fallback')
const thirdLeg = { ...perpendicular, id: 'wall-third-leg', position: [2, 1.5, -1] as [number, number, number] }
assert.deepEqual(wallEndpointMiterProfiles(network[0], [...network, perpendicular, thirdLeg]), {}, 'ambiguous multi-wall joints keep conservative overlap geometry')
const teeSegment = { ...perpendicular, id: 'wall-tee', position: [0, 1.5, 1] as [number, number, number] }
assert.deepEqual(wallEndpointMiterProfiles(teeSegment, [network[0], teeSegment]), {}, 'T-joints do not use corner miters')
const teeProfile = wallEndpointTeeProfiles(teeSegment, [network[0], teeSegment]).start
assert.ok(teeProfile && Math.abs(teeProfile[0] - 0.1) < 1e-12 && Math.abs(teeProfile[1] - 0.1) < 1e-12, 'T-branch end is cut flush at the near face of the continuous wall')
assert.deepEqual(wallEndpointProfiles(teeSegment, [network[0], teeSegment]).start, teeProfile, 'the shared join-profile resolver selects the T-butt profile')
const nearTee = { ...teeSegment, position: [0, 1.5, 1.001] as [number, number, number] }
assert.deepEqual(wallEndpointTeeProfiles(nearTee, [network[0], nearTee]), {}, 'T-butt cuts require a coincident centerline endpoint')
const wallWithCenterDoor = { ...network[0], wall: { version: 1 as const, openings: [door] } }
assert.ok(wallEndpointMiterProfiles(wallWithCenterDoor, [wallWithCenterDoor, perpendicular]).end, 'a distant door opening can coexist with an endpoint miter')
assert.deepEqual(wallEndpointTeeProfiles(teeSegment, [wallWithCenterDoor, teeSegment]), {}, 'T-butt fallback avoids cutting into an opening in its continuous base wall')
const wallWithSideDoor = { ...network[0], wall: { version: 1 as const, openings: [{ ...door, offset: 0.1 }] } }
assert.ok(wallEndpointTeeProfiles(teeSegment, [wallWithSideDoor, teeSegment]).start, 'a T-branch can join a solid pier away from the base wall opening')
const nearEndDoor = { ...door, offset: 1 - door.width - 0.0125 }
const wallWithNearEndDoor = { ...network[0], wall: { version: 1 as const, openings: [nearEndDoor] } }
assert.equal(wallEndpointMiterProfiles(wallWithNearEndDoor, [wallWithNearEndDoor, perpendicular]).end, undefined, 'miter is disabled when an opening is too close to the angled cut')
assert.equal(wallEndpointMiterProfiles(perpendicular, [wallWithNearEndDoor, perpendicular]).start, undefined, 'the opposing endpoint also falls back when its mate cannot safely miter')
const upperFloorWall = { ...perpendicular, id: 'wall-upper-floor', position: [2, 5, 1] as [number, number, number] }
assert.deepEqual(wallEndpointExtensions(network[0], [...network, upperFloorWall]), { start: 0, end: 0 }, 'walls on vertically separate floors do not extend into each other')
assert.deepEqual(wallEndpointExtensions(network[0], [...network, perpendicular], 0), { start: 0, end: 0 }, 'invalid join tolerance disables endpoint extensions')
const extendedCollider = wallColliderSections(scale, [], 0.1, 0.2)[0]
assert.ok(Math.abs(extendedCollider.centerX - 0.05) < 1e-12)
assert.ok(Math.abs(extendedCollider.halfX - 2.15) < 1e-12)
const window = createWallOpening(scale, [door], 'window')!
assert.ok(window.offset + window.width <= door.offset + 1e-9 || window.offset >= door.offset + door.width - 1e-9, 'additional openings use a free horizontal interval')
assert.ok(window.sill > 0, 'window openings default to an above-ground sill')
assert.equal(isValidWallOpenings(scale, [door, { ...window, offset: door.offset + door.width / 2 }]), false, 'horizontally overlapping openings are rejected')
assert.equal(isValidWallOpenings(scale, [{ ...door, width: 0.01 }]), false, 'openings below practical minimum width are rejected')
assert.equal(isValidWallOpenings(scale, [{ ...door, sill: 0.1 }]), false, 'door openings start at the floor')
const sections = wallColliderSections(scale, [door])
assert.equal(sections.length, 3, 'a floor-level doorway leaves two side panels and a lintel')
assert.ok(sections.every((section) => section.halfX > 0 && section.halfY > 0 && section.halfZ === scale[2] / 2))
const windowSections = wallColliderSections(scale, [window])
assert.ok(windowSections.some((section) => section.centerY < 0), 'window keeps a solid wall below its sill')
assert.ok(windowSections.some((section) => section.centerY > 0.5), 'window keeps a solid lintel above the opening')
const glazedSections = wallColliderSections(scale, [{ ...window, window: true }])
assert.equal(glazedSections.length, 5, 'a glazed window adds a separate thin pane collider to the solid sill/lintel/panels')
assert.ok(glazedSections.some((section) => section.halfZ < scale[2] / 2), 'glass collision is thin and centered within the wall thickness')
const doorPlacement = wallOpeningDoorPlacement([10, 1.5, -4], [0, Math.PI / 2, 0], scale, { ...door, offset: 0.5, width: 0.2, height: 0.7, door: true })
assert.ok(Math.abs(doorPlacement.position[0] - 10) < 1e-12)
assert.ok(Math.abs(doorPlacement.position[1]) < 1e-12, 'native door origin aligns to the wall floor')
assert.ok(Math.abs(doorPlacement.position[2] + 4.4) < 1e-12, 'door follows wall yaw and local opening offset')
assert.equal(doorPlacement.width, 0.8)
assert.ok(Math.abs(doorPlacement.height - 2.1) < 1e-12)

const wallObject: LevelObject = {
  id: 'wall-a', name: 'Wall', model: 'box', position: [0, 1.5, 0], rotation: [0, 0, 0], scale,
  wall: { version: 1, openings: [door] },
}
const validDoc = { version: 1, name: 'wall-test', spawn: [0, 0, 0], objects: [wallObject] }
assert.equal(isLevelDocument(validDoc), true, 'parametric wall openings serialize in the regular level document')
assert.equal(isLevelDocument({ ...validDoc, objects: [{ ...wallObject, wall: { version: 1, openings: [{ ...door, door: true }] } }] }), true, 'native interactive doors serialize on door openings')
assert.equal(isLevelDocument({ ...validDoc, objects: [{ ...wallObject, wall: { version: 1, openings: [{ ...window, door: true }] } }] }), false, 'interactive doors cannot be installed in window openings')
assert.equal(isLevelDocument({ ...validDoc, objects: [{ ...wallObject, wall: { version: 1, openings: [{ ...window, window: true }] } }] }), true, 'window frames and glazing persist as a wall opening option')
assert.equal(isLevelDocument({ ...validDoc, objects: [{ ...wallObject, wall: { version: 1, openings: [{ ...door, window: true }] } }] }), false, 'glazing can only be installed in a window opening')
assert.equal(isLevelDocument({ ...validDoc, objects: [{ ...wallObject, wall: { version: 2, openings: [] } }] }), false, 'unknown wall format is rejected')
assert.equal(isLevelDocument({ ...validDoc, objects: [{ ...wallObject, wall: { version: 1, openings: [{ ...door, width: 2 }] } }] }), false, 'opening extending outside wall bounds is rejected')
assert.equal(isLevelDocument({ ...validDoc, objects: [{ ...wallObject, behavior: { kind: 'prop', id: 'barrel' } }] }), false, 'wall cutouts cannot be combined with gameplay behavior objects')
console.log('level editor parametric wall openings, validation and collider decomposition passed')
