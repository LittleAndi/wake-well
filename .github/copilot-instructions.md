# Sleep & Alertness Logger — Product Specification (v1)

## 1) Goal

Enable users to **log sleep, wake blocks, and subjective alertness**, then **analyze patterns** to optimize waking performance (energy, mental clarity, stability).

Success criteria:

- Logging a day takes **≤ 60 seconds**
- Users can view a **timeline** of sleep + wake blocks and see **energy peaks/dips**
- Data can be **exported** (Markdown/CSV/JSON)

Non-goals (v1):

- Automatic sleep detection
- Wearable integrations
- Medical-grade insights

---

## 2) Core Concepts & Definitions

- **Day**: A date in the user’s timezone (default local). A “day entry” aggregates all logs.
- **Sleep Episode**: A continuous sleep period (night sleep or nap).
- **Wake Block**: A time block during waking hours with activity + ratings.
- **Ratings**:
  - `alertness` (1–10)
  - `mental_clarity` (1–10)
  - Optional: `physical_energy` (1–10), `mood` (1–10)

- **Summary**: user-reported top peak, worst dip, day quality, “spiky vs even”.

---

## 3) MVP User Flows

### 3.1 Daily logging

1. Create/Select date (default today)
2. Enter Sleep (night):
   - bedtime (approx)
   - wake time
   - time in bed (auto-calc)
   - estimated sleep duration (optional)
   - awakenings count + notes (optional)

3. Add 3–5 Wake Blocks:
   - start/end time
   - activity category + free text
   - alertness & mental clarity
   - optional short comment

4. Nap (optional)
5. Evening/bedtime details (optional)
6. Daily summary fields

### 3.2 Review & analysis

- Day view: timeline + blocks + ratings
- Week view: averages + peak/dip timing + sleep consistency
- Trend view: correlations (sleep duration vs next-day alertness)

### 3.3 Export/Import

- Export range to:
  - Markdown (one file per day OR concatenated)
  - CSV (blocks + episodes)
  - JSON (full fidelity)

- Import JSON (to restore)

---

## 4) Data Model (Canonical)

### 4.1 Entities

**UserProfile**

- `id` (uuid)
- `timezone` (IANA string, e.g. `Europe/Stockholm`)
- `created_at`
- `preferences` (json)

**DayEntry**

- `id` (uuid)
- `user_id`
- `date` (YYYY-MM-DD in user timezone)
- `overall_day_quality` (1–10, optional)
- `energy_profile` (`even|spiky`, optional)
- `peak` (optional object)
- `dip` (optional object)
- `free_comment` (string, optional)
- `created_at`, `updated_at`

**SleepEpisode**

- `id` (uuid)
- `day_entry_id`
- `type` (`night|nap`)
- `start_at` (datetime with offset)
- `end_at` (datetime with offset)
- `time_in_bed_minutes` (int, optional)
- `estimated_sleep_minutes` (int, optional)
- `awakenings_count` (int, optional)
- `notes` (string, optional)

**WakeBlock**

- `id` (uuid)
- `day_entry_id`
- `start_at` (datetime with offset)
- `end_at` (datetime with offset)
- `activity_category` (enum)
- `activity_label` (string, optional)
- `alertness` (1–10)
- `mental_clarity` (1–10)
- `physical_energy` (1–10, optional)
- `mood` (1–10, optional)
- `notes` (string, optional)

**EventTag** (optional v1.1)

- `id`
- `day_entry_id`
- `type` (`caffeine|exercise|meal|stress|alcohol|screen`)
- `at` (datetime with offset)
- `amount` (string/number)
- `notes`

### 4.2 Activity Category Enum (suggested)

- `deep_work`
- `admin`
- `meetings`
- `creative`
- `learning`
- `exercise`
- `social`
- `chores`
- `rest`
- `gaming`
- `other`

---

## 5) JSON Schemas (for API + export)

### 5.1 DayEntry export format

```json
{
  "version": "1.0",
  "timezone": "Europe/Stockholm",
  "day": {
    "date": "2026-01-20",
    "overall_day_quality": 7,
    "energy_profile": "spiky",
    "peak": {
      "start_at": "2026-01-20T09:45:00+01:00",
      "end_at": "2026-01-20T11:30:00+01:00",
      "note": "Flow state"
    },
    "dip": {
      "start_at": "2026-01-20T13:00:00+01:00",
      "end_at": "2026-01-20T14:30:00+01:00",
      "note": "Post-lunch dip"
    },
    "free_comment": "Forenoon is my strongest zone.",
    "sleep_episodes": [
      {
        "type": "night",
        "start_at": "2026-01-19T23:45:00+01:00",
        "end_at": "2026-01-20T06:45:00+01:00",
        "time_in_bed_minutes": 420,
        "estimated_sleep_minutes": 390,
        "awakenings_count": 2,
        "notes": "One longer awakening around 04:50."
      }
    ],
    "wake_blocks": [
      {
        "start_at": "2026-01-20T06:45:00+01:00",
        "end_at": "2026-01-20T09:30:00+01:00",
        "activity_category": "admin",
        "activity_label": "Morning routine + light admin",
        "alertness": 6,
        "mental_clarity": 5,
        "notes": "Slow first hour."
      }
    ]
  }
}
```

---

## 6) Rules & Validation

### 6.1 Time rules

- `end_at` must be after `start_at`
- Episodes/blocks **may cross midnight**
- Overlaps:
  - Sleep episodes should not overlap with wake blocks
  - Wake blocks can overlap only if you explicitly support it (recommend: **disallow** overlaps in v1)

### 6.2 Rating rules

- ratings are integers 1–10
- optional ratings can be null

### 6.3 Derived fields (computed)

- `duration_minutes` for sleep episode and wake block
- day totals:
  - total sleep minutes (night + naps)
  - total wake minutes (sum of wake blocks if fully covered; otherwise “logged wake minutes”)

---

## 7) Screens (UI Requirements)

### 7.1 Today (Quick Log)

- Add Night Sleep (single card)
- Add Wake Block (start/end + sliders)
- Add Nap (optional)
- Daily Summary (peak/dip + quality)
- Save

UX requirements:

- Time pickers default sensibly (e.g., start = last end)
- Sliders for 1–10 ratings
- One-tap “copy yesterday structure” (creates blocks with same times/categories, blank ratings)

### 7.2 Day Timeline

- Visual timeline (sleep shaded, wake blocks segmented)
- Tap a block to edit
- Show peak/dip markers

### 7.3 Week Overview

- Sleep duration per day
- Average alertness + clarity per day
- Consistency metrics:
  - bedtime variance
  - wake time variance

### 7.4 Export

- Pick date range
- Choose format (Markdown/CSV/JSON)
- Download/share

---

## 8) Analytics (v1 + v1.1)

### v1 Insights (safe + simple)

- **Peak time window** frequency (e.g. most peaks occur 09:00–12:00)
- **Dip time window** frequency
- Day “spiky” vs “even” distribution
- Sleep consistency (std dev bedtime/wake time)
- Correlation (simple Pearson) examples:
  - estimated sleep minutes vs next-day average alertness
  - bedtime vs peak time

### v1.1 Insights (if you add EventTag)

- caffeine timing vs dip severity
- exercise presence vs evening sleep onset ease
- late screen time vs “time to fall asleep” (if tracked)

---

## 9) API Specification (REST, minimal)

Base: `/api/v1`

### Day entries

- `GET /days?from=YYYY-MM-DD&to=YYYY-MM-DD`
- `GET /days/{date}` (date-based lookup)
- `PUT /days/{date}` upsert full DayEntry payload
- `PATCH /days/{date}` partial update

### Sleep episodes

- `POST /days/{date}/sleep-episodes`
- `PUT /sleep-episodes/{id}`
- `DELETE /sleep-episodes/{id}`

### Wake blocks

- `POST /days/{date}/wake-blocks`
- `PUT /wake-blocks/{id}`
- `DELETE /wake-blocks/{id}`

### Export

- `GET /export?from=...&to=...&format=markdown|csv|json`

Auth (pick one):

- Local-only (no auth) if single-device
- Token/JWT if multi-device
- If you already use Azure: Entra ID auth for your own account

---

## 10) Storage & Sync Options

### Option A: Local-first (recommended MVP)

- SQLite on device (mobile/desktop)
- Export/import JSON for backup
- Later add sync

### Option B: Client + API

- Postgres (or MSSQL if you prefer)
- C# API
- Quasar frontend
- Optional offline cache

---

## 11) Privacy & Security Requirements

- Treat logs as sensitive personal data
- Support:
  - local encryption at rest (if mobile)
  - “Delete all data” action
  - export without server if possible

- No third-party analytics by default (or make it opt-in)

---

## 12) Acceptance Criteria (MVP)

- User can log:
  - 1 night sleep episode
  - 0–2 naps
  - 1–10 wake blocks/day
  - daily summary

- User can view:
  - timeline day view
  - week summary view

- User can export a date range to Markdown + JSON
- Validation prevents overlapping sleep vs wake
- Logging a day is doable in ≤ 60 seconds (with defaults)

---

## 13) Nice-to-have (Backlog)

- “Templates” for typical days (workday/weekend)
- Reminders to log blocks (time-based)
- Autofill peak/dip based on min/max alertness blocks
- Charts (sleep vs alertness)
- Multi-user support (probably unnecessary)
