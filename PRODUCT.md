# Product

<!-- impeccable:product-schema 1 -->

> Lasse asked Claude to answer the setup questions. Lines marked *(assumed)* are Claude's answers and
> can be changed. The rest comes from Lasse's request, the code, or `.github/copilot-instructions.md`.

## Platform

web

## Users

Lasse, who logs their own sleep and waking hours on a phone. A computer is used now and
then, mostly to look back. *(assumed)* Others can use it too, each with a log of their own (Lasse, 2027-01-01).

The two hardest moments shape the product *(assumed)*:

- **In bed, lights off.** One hand, dark room, about to sleep. Must not need reading or typing.
- **Just awake.** Groggy, possibly without glasses. Must work before thinking does.

Between those, the phone is picked up for a few seconds between two other things.

## Product Purpose

Record sleep and waking hours, then use the record to tune both, so that the waking hours are as alert
as possible. The log is the means. Success means that:

- marking sleep, waking or alertness takes one or two taps, and a whole day stays under 60 seconds
- after about two weeks the app can say when the alert hours are, and which nights come before them
- Lasse changes something, such as bedtime, and can see whether it helped

## Positioning

Sleep trackers score the night. Wake Well scores the day after, and reads the night only as a cause.

## Operating Context

- Used many times a day for seconds at a time, and now and then for a few minutes of looking back.
- Runs in a home lab and is reached only over Tailscale, so the phone can be offline from it.
- Times follow the 24-hour clock. The week starts on Monday.

## Capabilities and Constraints

- Logs night sleep, naps, wake blocks with activity, alertness and clarity (1–10), and a day summary.
- The log is saved on the home lab's server, one per person, with a copy in each browser (`localStorage`,
  key `sleep-logger-data`) that works offline. Existing logs and version 1.0 exports must keep working.
- People are told apart by their Tailscale login. Nobody can see someone else's log in the app.
- Exports JSON, Markdown and CSV. Imports JSON.
- A web page cannot remind anyone at a set time without a push server. Reminders are out of scope.
- No sleep detection, no wearables, no medical claims.

## Brand Commitments

The name is Wake Well. The interface is in English. Nothing visual is fixed: the current look came from
a Lovable proof of concept.

## Evidence on Hand

No real log entries are in the repository. All numbers in sketches and demos are made up and must be
labelled as examples.

## Product Principles

1. **Record now, correct later.** Every mark is saved at once with the current time and can be changed.
2. **Ask for less.** One question at a time. Anything the app can work out, it never asks for.
3. **The day is the result.** Alert hours lead; sleep explains them.
4. **Say how sure it is.** Show how many days a finding rests on, and say nothing when there are too few.
5. **The log belongs to the one who wrote it.** Never lose, move or silently change an entry.

## Accessibility & Inclusion

WCAG 2.2 AA *(assumed)*. Targets of at least 44 px, no meaning by colour alone, reduced motion
respected, and usable in a dark room without glare.
