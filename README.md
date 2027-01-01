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

## Local drafts and gallery images

Wishora autosaves one versioned draft per browser origin in localStorage after
400 ms without changes. It also attempts to flush pending changes when the page
is hidden. The title, selected section, current configuration and other template
layouts are restored on reload. Undo history lasts for the current session.
If recovery fails, the stored draft is left alone until you confirm replacement.

In Studio, open Sections and add a Photo gallery. Choose JPEG, PNG or WebP
images up to 5 MiB each, with up to 24 images per gallery. IndexedDB stores
blobs under stable local IDs. Removing a photo from the gallery keeps the blob
available for undo and earlier JSON exports in the same browser.

Export JSON and Import JSON are under Sections. JSON contains the current
template configuration, including local IDs. It excludes image bytes, project
title, history and other layouts. Keep the original images to replace missing
files on a different device. Clearing site storage deletes both drafts and images.

The gallery uses MediaImage and the MediaResolver contract in
features/invitation/media. A future storage adapter can resolve an ID to a
remote URL or Blob without changing the section renderer.
