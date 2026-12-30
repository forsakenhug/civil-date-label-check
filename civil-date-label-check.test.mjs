import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {check} from './civil-date-label-check.mjs';
const dates=['2026-12-28','2024-02-29','2027-01-01'];
const zones=['UTC','America/Chicago','America/Fortaleza','Pacific/Kiritimati','Asia/Tokyo'];
const matrix={dates,zones,options:{weekday:'long',month:'long',day:'numeric',year:'numeric'}};

test('detects drift in western zones',()=> {
  const r=check(matrix); assert.equal(r.checks,15); assert.equal(r.mismatches.length,6);
  assert.deepEqual(new Set(r.mismatches.map(x=>x.zone)),new Set(['America/Chicago','America/Fortaleza']));
  assert.equal(r.mismatches[0].expected,'Monday, December 28, 2026');
  assert.equal(r.mismatches[0].actual,'Sunday, December 27, 2026');
});
test('explicit UTC stabilizes all 15 labels',()=>assert.deepEqual(check({...matrix,options:{...matrix.options,timeZone:'UTC'}}),{checks:15,mismatches:[]}));
test('explicit west zone still violates UTC civil date',()=>assert.equal(check({...matrix,options:{...matrix.options,timeZone:'America/Chicago'}}).mismatches.length,15));
test('year boundary slips to prior year',()=>assert.match(check({dates:['2027-01-01'],zones:['America/Chicago']}).mismatches[0].actual,/December 31, 2026/));
test('leap date is accepted',()=>assert.equal(check({dates:['2024-02-29'],zones:['UTC']}).mismatches.length,0));
test('non-leap invalid date rejected',()=>assert.throws(()=>check({dates:['2027-02-29'],zones:['UTC']}),RangeError));
test('rejects full timestamp',()=>assert.throws(()=>check({dates:['2026-12-28T00:00:00Z'],zones:['UTC']}),TypeError));
test('rejects time formatting options',()=>assert.throws(()=>check({...matrix,options:{hour:'numeric'}}),TypeError));
test('unknown zone rejected even when override set',()=>assert.throws(()=>check({...matrix,zones:['Mars/Olympus'],options:{timeZone:'UTC'}}),RangeError));
test('actual process TZ agrees with emulated formatter',()=> {
  for(const zone of zones) {
    const inline='console.log(new Date("2026-12-28T00:00:00Z").toLocaleDateString("en-US",{dateStyle:"full"}))';
    const proc=spawnSync(process.execPath,['-e',inline],{env:{...process.env,TZ:zone},encoding:'utf8'});
    assert.equal(proc.status,0);
    const report=check({dates:[dates[0]],zones:[zone]});
    const expected=report.mismatches[0]?.actual||'Monday, December 28, 2026';
    assert.equal(proc.stdout.trim(),expected);
  }
});
test('invalid explicit timezone rejected',()=>assert.throws(()=>check({...matrix,options:{timeZone:null}}),TypeError));
test('CLI mismatch reports exit 1',()=> {
  const r=spawnSync(process.execPath,[fileURLToPath(new URL('./civil-date-label-check.mjs',import.meta.url))],{input:JSON.stringify(matrix),encoding:'utf8'});
  assert.equal(r.status,1); assert.equal(JSON.parse(r.stdout).mismatches.length,6);
});
