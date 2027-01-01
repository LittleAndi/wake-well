---
name: Wake Well
description: A day as a band of colour that gets brighter as you get more alert
colors:
  ground: "#ffffff"
  ink: "#10262b"
  soft: "#52676b"
  line: "#d5dfdf"
  fill: "#edf3f2"
  action: "#0f4a50"
  on-action: "#ffffff"
  danger: "#a3262a"
  focus: "#1f6fe0"
  night-ground: "#0b1113"
  night-ink: "#d9c7ae"
  night-soft: "#a08f79"
  night-fill: "#171f21"
  night-action: "#3a2d21"
  alert-1: "#12343b"
  alert-2: "#14494f"
  alert-3: "#165e63"
  alert-4: "#24746d"
  alert-5: "#2f806b"
  alert-6: "#57a06e"
  alert-7: "#86b55f"
  alert-8: "#b3c855"
  alert-9: "#d9d658"
  alert-10: "#ffe45c"
typography:
  title:
    fontFamily: "Schibsted Grotesk Variable, system-ui, sans-serif"
    fontSize: "2.125rem"
    fontWeight: 700
    lineHeight: 1.08
    letterSpacing: "-0.02em"
  heading:
    fontFamily: "Schibsted Grotesk Variable, system-ui, sans-serif"
    fontSize: "1.1875rem"
    fontWeight: 700
    lineHeight: 1.25
  body:
    fontFamily: "Schibsted Grotesk Variable, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.45
  small:
    fontFamily: "Schibsted Grotesk Variable, system-ui, sans-serif"
    fontSize: "0.875rem"
rounded:
  bar: "4px"
  swatch: "6px"
  button: "10px"
  panel: "12px"
spacing:
  gutter: "20px"
  section: "28px"
  gap: "12px"
components:
  button:
    backgroundColor: "{colors.fill}"
    textColor: "{colors.ink}"
    rounded: "{rounded.button}"
    padding: "8px 14px"
  button-primary:
    backgroundColor: "{colors.action}"
    textColor: "{colors.on-action}"
    rounded: "{rounded.button}"
---

## Overview

A paint maker's colour card of the sky getting light. Ten flat swatches go from dark petrol to yellow, and
a day is drawn with them. Everything else is quiet: white ground, dark ink, one typeface. Used on a phone,
with one hand, for seconds at a time.

## Colors

- The ten `alert` colours mean alertness or mental clarity, and nothing else. They are always shown with
  the number. The code is in `src/lib/scale.ts`, with a darker set for the night.
- The top of Now takes the colour of the latest check-in. That is the signature.
- Sleep is striped, never a colour, so it can't be read as a rating.
- From 21:00 to 05:00, and while asleep, the screen is near black with dim warm text. It follows the clock
  and the sleep switch, not the phone's theme.
- Every text and background pair passes WCAG AA. A test checks the scale.

## Typography

Schibsted Grotesk for everything, served by the app. Sentence case. Nothing below 13 px.

## Layout

One column of at most 480 px, 20 px from the edges. The main action sits above the tabs, in reach of a
thumb. Days are drawn on one shared time axis, 20:00 to 02:00, so that shifts show from day to day.

## Elevation & Depth

Flat. Fills and hairlines separate things. No shadows, blur or gradients, apart from the sleep stripes.

## Components

- **Scale:** ten buttons of at least 60 px in two rows. Nothing is chosen until someone chooses.
- **Strip:** a day. Check-ins colour the time until the next one, for at most 2.5 hours.
- **Columns and bars:** ratings on a fixed 0 to 10 axis, never stretched to fit text. Hours without enough ratings stay as gaps, and every average says how many days it rests on.
- **Chips:** optional answers and small actions, at least 44 px high.
- **Editor:** opens in place, in the list. No dialogs.
- **Message:** says what was saved, with Undo. Errors say what to change, and stay longer.

## Do's and Don'ts

- Do save at once and offer Undo. Don't ask for confirmation.
- Do ask one question at a time, and mark what is optional.
- Don't use an alertness colour for buttons, links or decoration.
- Don't use emoji, glow, or moons and stars.
