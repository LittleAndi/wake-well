# UX rework: review, direction and plan

Made on 2027-01-01 with [Impeccable](https://impeccable.style) 4.13.22 (`init`, `critique`, `shape`).
Lasse asked Claude to answer Impeccable's questions, so the choices below are Claude's and can be
changed. The product facts are in [PRODUCT.md](../PRODUCT.md).

Prototype, private to Lasse: https://claude.ai/artifact/44v7UN1bnRmERQTRRiTELr

## Review of the current app

*Reviewed in one pass instead of two independent reviews, to keep the cost down.*

The app stores the right things, but it asks for them as paperwork. Every sleep or wake block is a form
filled in afterwards, although the easiest moment to record something is when it happens. The week view
shows averages and never answers the question the app exists for: when am I alert, and what helps?

**Score: 16 of 40.** In Nielsen's order: 2, 3, 2, 2, 1, 2, 1, 2, 0, 1.

### Fix first

These three change or misplace saved entries. All were reproduced in a browser set to Europe/Stockholm.

1. **Editing moves the times.** Entries are saved in UTC and the edit form reads the UTC clock time as
   local. Night sleep 23:00–06:45 opens as 22:00–05:45, and Save without changes stores that. It is two
   hours in summer. Peak and dip in the day summary read times the same way.
   `SleepForm.tsx`, `WakeBlockForm.tsx`, `DaySummary.tsx`.
2. **The day summary follows you to another day.** Step back a day and the form still shows the first
   day's rating and notes. Save Summary then writes them over the other day. `DaySummary.tsx`, used
   without a key in `Today.tsx`.
3. **After midnight, "today" is yesterday.** `getToday()` uses the UTC date, so 00:30 on Tuesday opens
   Monday: one hour a day in winter, two in summer. `storage.ts`.
4. **No way to record now.** Sleep starts as "six hours ago until now", and a wake block as three hours
   that may not have happened yet. A wake block shows eleven activities, two sliders, two times and two
   text fields before Save.
5. **Nothing answers "when am I alert?"** The week view has averages per day, no hours and no link
   between a night and the day after it.

### Worth fixing

- Delete is one tap on a small icon next to Edit (28 px), with no undo.
- Sliders start at 5, so an unanswered rating is saved as a real one.
- Overlapping or backwards times are saved without a word.
- Estimated sleep offers half hours, but 7.5 is saved as 7.
- Today and Timeline show nearly the same list, and only one can edit.
- The day summary asks for peak, dip and profile, which the ratings already show.
- The amber buttons and white text are bright in a dark bedroom.
- Previous, next, edit and delete have no names for a screen reader.

### Polish

- Emoji, glow and gradients do no work. Dark navy with an amber moon could be any sleep app.
- Impeccable's scan of `src` flagged two things, both font choices (Inter and Space Grotesk).

### Keep

Local storage without an account, full export and import, 24-hour times, and the 1–10 scale.

## Direction

**Idea.** The app knows if you are asleep or awake, and shows the one thing worth doing now. The day is
a strip of colour that gets brighter as you get more alert.

**Three places instead of three lists**

| | For | Main action |
|---|---|---|
| **Now** | Recording this moment | Tap 1–10, or "Going to sleep" / "I'm awake" |
| **Days** | Looking back and correcting | Tap a day, change or add an entry |
| **Patterns** | Tuning | Read the finding, try one change for 7 nights |

![Six phone screens: record alertness, go to sleep, wake up, days, patterns and a trial. All entries are made-up examples.](ux-rework.png)

**How recording works**

- *Alertness:* one tap on a number saves it with the current time. An activity can be added after, and
  never has to be. A check-in is a moment, so there is no start or end time.
- *Sleep:* one tap when going to bed, one on waking. The start is saved, so the phone can be closed.
- *Morning:* the app shows the night it recorded, and two buttons adjust it in steps of 15 minutes.
- *Undo* follows every save and delete. Nothing needs confirming first.
- *Forgotten something:* add or change it in Days.
- *Mental clarity* becomes optional. One number is what makes one tap possible.

**Look.** A paint maker's colour card of the sky getting light: ten flat swatches from dark petrol (1)
to yellow (10), on white. That scale is the signature and is used only for alertness, always with the
number. The top of Now takes the colour of the latest check-in. Sleep is striped, so it is never mixed
up with a rating. One typeface, Schibsted Grotesk. No emoji, glow or gradients.

**Night.** While asleep, and from 21:00 to 05:00, the screen is near black with dim warm text. "I'm
awake" fills the lower part of the screen, so it can be hit without looking.

**Patterns, said carefully**

- Alertness by hours since waking, because that still works when the wake time changes.
- Nights compared with the day after, with the number of days shown.
- No finding until there are 3 check-ins in an interval, and 5 days on each side of a comparison.
- Ratings from the first hour are marked. Grogginess after waking is strongest in the first 30 minutes
  and can take an hour or more to pass
  ([Hilditch and McHill, 2019](https://pmc.ncbi.nlm.nih.gov/articles/PMC6710480)).
- A trial is one change for 7 nights, compared with the days before. It says that two things happened
  together, never that one caused the other.

**Not in this rework:** reminders (a web page needs a push server for them), syncing between devices,
wearables, accounts.

### How the look was chosen

Impeccable draws one of the designer's own ideas at random, to avoid the obvious one, and deals six
outside ideas to test it against (`seed:b30f259fdad6f0b7`). The draw gave the colour card. Normally the
user picks on a local page. Here Claude picked, as asked. The outside ideas were turned down, but two
habits were kept: one decision at a time (airport signs) and a single scale of tones (darkroom).

## Data

- A day gets a list of check-ins: time, alertness, and optional clarity, activity and note.
- An ongoing sleep is saved beside the days, until waking turns it into a normal sleep entry.
- Old wake blocks stay as they are. They show in Days as spans, can be edited, and count in Patterns.
- Exports become version 1.1. Import keeps accepting 1.0.

## Plan

Each milestone can be used on its own. The work is in the repository's issues, under the milestones
"UX 1" to "UX 4".

1. **Entries you can trust.** The three faults above, before more is logged.
2. **Record in a tap.** Now, the sleep switch, the new look and night screen, and opening without a
   connection.
3. **Look back and correct.** Days replaces Timeline and the day list.
4. **Tune.** Patterns, then trials. Useful after about two weeks of check-ins.
