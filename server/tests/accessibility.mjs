import { conflictsFor, parseTypes, parseDemands, DISABILITY_VALUES, DEMAND_VALUES, CONFLICTS } from '../src/shared/accessibility.js'
import * as web from '../../web/src/shared/accessibility.js'
let pass = 0, fail = 0
const check = (n, ok) => { ok ? pass++ : fail++; console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${n}`) }
check('visual impairment rules out clear-vision and driving jobs', conflictsFor(['VISUAL'], ['CLEAR_VISION', 'DRIVING', 'SPEAKING']).join() === 'CLEAR_VISION,DRIVING')
check('hearing rules out only phone-hearing work', conflictsFor(['HEARING'], ['HEARING_CALLS', 'SPEAKING']).join() === 'HEARING_CALLS')
check('speech rules out speaking', conflictsFor(['SPEECH'], ['SPEAKING']).length === 1)
check('lower-body mobility rules out walking, lifting, travel and driving', conflictsFor(['PHYSICAL_LOWER'], ['WALKING_STANDING', 'LIFTING', 'FIELD_TRAVEL', 'DRIVING', 'HAND_DEXTERITY']).length === 4)
check('several types combine', conflictsFor(['VISUAL', 'HEARING'], ['CLEAR_VISION', 'HEARING_CALLS']).length === 2)
for (const t of ['INTELLECTUAL', 'PSYCHOSOCIAL', 'LEARNING', 'CHRONIC_ILLNESS', 'OTHER']) check(`${t} never hides a job`, conflictsFor([t], DEMAND_VALUES).length === 0)
check('no types and no demands give no conflicts', conflictsFor([], DEMAND_VALUES).length === 0 && conflictsFor(['VISUAL'], []).length === 0 && conflictsFor(['VISUAL'], undefined).length === 0)
check('parseTypes drops unknown values and duplicates', parseTypes('visual, bogus,VISUAL,hearing').join() === 'VISUAL,HEARING')
check('parseDemands drops unknown values', parseDemands(['driving', 'x']).join() === 'DRIVING')
check('every conflict names a real type and demand', Object.entries(CONFLICTS).every(([t, ds]) => DISABILITY_VALUES.includes(t) && ds.every((d) => DEMAND_VALUES.includes(d))))
check('web copy matches the server', JSON.stringify(web.CONFLICTS) === JSON.stringify(CONFLICTS) && web.DISABILITY_TYPES.length === DISABILITY_VALUES.length && web.WORK_DEMANDS.length === DEMAND_VALUES.length)
console.log(`\n=== Accessibility: ${pass} passed, ${fail} failed ===`); process.exit(fail ? 1 : 0)
