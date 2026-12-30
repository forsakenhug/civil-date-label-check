# Civil Date Label Check

A small CI fixture for date-only content such as publication dates. Parsing a date-only string at UTC midnight and formatting it in the build machine's default time zone may shift the displayed calendar day. This checker compares the same `Intl.DateTimeFormat` options across selected simulated build zones to a UTC civil-date reference, including explicit time-zone configurations.

Example `fixture.json`:

```json
{
  "dates": ["2026-12-28", "2024-02-29", "2027-01-01"],
  "zones": ["UTC", "America/Chicago", "America/Fortaleza", "Asia/Tokyo"],
  "locale": "en-US",
  "options": {"dateStyle": "full"}
}
```

`node civil-date-label-check.mjs < fixture.json`

PowerShell: `Get-Content fixture.json -Raw | node civil-date-label-check.mjs`. Output is a JSON report of check count and mismatched labels, exit 1 if any differ. Use `"timeZone":"UTC"` in the options if your date-only values represent UTC calendar dates. Invalid input exits 2. Dates must be real `YYYY-MM-DD` dates; time-of-day formatting is outside scope.

Use this only where the semantic value is a UTC calendar date rather than a moment in time or a date belonging to a different domain time zone. It tests formatting options, not application HTML, date parsing elsewhere, or a site build. It uses the runtime's ICU implementation, not external dependencies.

`node --test` tests actual Intl formatting, child Node processes with distinct `TZ` values, leap/year boundaries, invalid options and CLI behavior. Node 20+ with ICU timezone support.
