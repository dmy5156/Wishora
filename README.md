# Wishora
Wishora

## Invitation countdowns

A date-only configuration such as `{"date":"2027-06-12"}` targets
**00:00 UTC** on that date for every guest. The invitation still displays
only the calendar date.

For a timed event, include both `time` (24-hour HH:mm) and `timeZone`
(an IANA zone name) alongside `date` in the template's `content` object.

```json
{
  "date": "2027-06-12",
  "time": "18:30",
  "timeZone": "Europe/Rome"
}
```

This example targets 16:30 UTC. The displayed time stays in the event's
timezone. Validation rejects numeric offsets, incomplete schedules and local
times skipped or repeated during daylight-saving transitions. Choose a unique
local time in the event zone.
