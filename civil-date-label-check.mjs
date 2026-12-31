import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const allowed = new Set(['dateStyle','weekday','era','year','month','day','calendar','numberingSystem','localeMatcher','formatMatcher','timeZone']);

function civilDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new TypeError('expected YYYY-MM-DD date');
  const date = new Date(value + 'T00:00:00.000Z');
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0,10) !== value) throw new RangeError('invalid calendar date');
  return date;
}

export function check({ dates, zones, locale = 'en-US', options = {dateStyle:'full'} }) {
  if (!Array.isArray(dates) || !dates.length || !Array.isArray(zones) || !zones.length || zones.some(zone => typeof zone !== 'string' || !zone)) throw new TypeError('nonempty dates and zones arrays required');
  if (!options || typeof options !== 'object' || Array.isArray(options) || Object.keys(options).some(key => !allowed.has(key))) throw new TypeError('date-only Intl options required');
  if ('timeZone' in options && (typeof options.timeZone !== 'string' || !options.timeZone)) throw new TypeError('timeZone must be a nonempty string');
  const reference = new Intl.DateTimeFormat(locale, {...options,timeZone:'UTC'});
  const cases = zones.map(zone => {
    // Validate every requested IANA zone even when the formatter explicitly specifies one.
    new Intl.DateTimeFormat(locale,{timeZone:zone});
    return [zone,new Intl.DateTimeFormat(locale,{...options,timeZone:options.timeZone ?? zone})];
  });
  const mismatches=[];
  for (const value of dates) {
    const date=civilDate(value);
    const expected=reference.format(date);
    for (const [zone,formatter] of cases) {
      const actual=formatter.format(date);
      if (actual!==expected) mismatches.push({date:value,zone,expected,actual});
    }
  }
  return {checks:dates.length*cases.length,mismatches};
}

// Compare recorded output of an application-specific ISO date formatter.
// A missing or duplicate cell must not let an incomplete matrix pass.
export function checkObservedCivilDates({dates,zones,observed}) {
  if (!Array.isArray(dates) || !dates.length || new Set(dates).size!==dates.length ||
      !Array.isArray(zones) || !zones.length || new Set(zones).size!==zones.length ||
      !Array.isArray(observed)) throw new TypeError('unique dates/zones and observed array required');
  for (const date of dates) civilDate(date);
  for (const zone of zones) {
    if (typeof zone!=='string' || !zone) throw new TypeError('time zone required');
    new Intl.DateTimeFormat('en-US',{timeZone:zone});
  }
  const seen=new Map();
  for (const row of observed) {
    if (!row || !dates.includes(row.date) || !zones.includes(row.zone) || typeof row.label!=='string')
      throw new TypeError('unexpected observed cell');
    const key=JSON.stringify([row.date,row.zone]);
    if (seen.has(key)) throw new TypeError('duplicate observed cell');
    seen.set(key,row.label);
  }
  const mismatches=[];
  for (const date of dates) for (const zone of zones) {
    const label=seen.get(JSON.stringify([date,zone]));
    if (label!==date) mismatches.push({date,zone,expected:date,actual:label??null});
  }
  return {checks:dates.length*zones.length,mismatches};
}
if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  try {
    const input=JSON.parse(readFileSync(0,'utf8'));
    const report=Object.hasOwn(input,'observed')?checkObservedCivilDates(input):check(input);
    process.stdout.write(JSON.stringify(report,null,2)+'\n');
    process.exitCode=report.mismatches.length?1:0;
  } catch (error) {
    process.stderr.write(error.message+'\n');
    process.exitCode=2;
  }
}
