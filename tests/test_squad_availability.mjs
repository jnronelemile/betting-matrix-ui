import assert from 'node:assert/strict';
import fs from 'node:fs';
import { availabilityKind } from '../src/utils/squadAvailability.js';
// Synthetic suspensions: no disciplinary reason is inferred without official evidence.
const suspension={availability:'suspended',reason:'red card',confirmation:'provider_reported',suspension_applicability:'unverified',evidence:[]};
assert.equal(availabilityKind(suspension),'suspended');
const official={...suspension,confirmation:'official_confirmed',suspension_applicability:'confirmed',evidence:[{source:'official'}]};
assert.equal(availabilityKind(official),'red_card');
assert.equal(availabilityKind({...official,reason:'yellow card accumulation'}),'yellow_card');
assert.equal(availabilityKind({...official,reason:'unknown'}),'suspended');
assert.equal(availabilityKind({availability:'injured'}),'injured');
assert.equal(availabilityKind({availability:'doubtful'}),'doubtful');
for (const path of ['src/App.jsx','src/components/MatchList.jsx','src/components/MatchDashboard.jsx']) {
 const source=fs.readFileSync(path,'utf8');
 assert.ok(!/useSquadAvailability|<SquadAvailability|loadSquadAvailability|squadResult|teamsRequest/.test(source),path);
}
const component=fs.readFileSync('src/components/dashboard/TeamPlayerIntelligence.jsx','utf8');
assert.ok(component.includes('PlayerAvailabilityIcon'));
assert.ok(component.includes('coverageLabels'));
console.log('Availability icons remain in Teams; no global loading or external indicators; synthetic suspension checks PASS');
