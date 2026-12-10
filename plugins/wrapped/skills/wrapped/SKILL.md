---
name: wrapped
description: Build a "Claude Wrapped" end-of-year recap of the user's own Claude Code usage, in the style of a music-streaming year in review — a self-contained animated HTML slide deck with their prompt counts, streaks, daily rhythm, top skills and tools, signature phrases, superlatives and a persona card. Reads only the local Claude data folder; nothing leaves the machine.
when_to_use: When the user invokes /wrapped, or asks for a wrapped, year in review, end-of-year recap or usage recap of how they used Claude or Claude Code this year.
argument-hint: "[year, default the current year]"
arguments: [year]
allowed-tools:
  - Bash(node *)
  - Read
  - Write
---

# Claude Wrapped

Produce one file: `claude-wrapped-<year>.html` in the user's Downloads folder, then open it.

The work is split so the numbers are never invented: a script counts, you write only the personal wording, a second script renders.

Requires Node.js 18 or later. If `node --version` fails, stop and tell the user to install Node.js; do not rewrite the scripts.

## Steps

1. **Pick a work folder.** Use the session scratchpad or the system temp folder. Never write inside `~/.claude`.

2. **Count.** Run the analyzer. The year defaults to the current one.

   ```
   node "<skill dir>/scripts/analyze.js" "<work>/wrapped-stats.json" [year]
   ```

   It can take a minute on a large history. If it reports 0 prompts, tell the user there is no usage recorded for that year and stop.

3. **Read `wrapped-stats.json`.** It is small. Note what is present: `transcripts` is `null` when no recent transcripts exist, and the deck then drops those slides by itself.

4. **Write `<work>/wrapped-copy.json`.** This is the only creative step. Every field is optional; a missing field drops its slide or falls back to a neutral default. Follow the privacy rules below.

   ```json
   {
     "introLine": "Eleven months, two laptops, and a lot of \"quick question\".",
     "clockLabel": "afternoon grinder",
     "weekdayHeadline": "Thursdays are when it all ships.",
     "seasonsHeadline": "Quiet spring, loud autumn.",
     "seasonsNote": "",
     "lengthHeadline": "You write the whole brief.",
     "politeLine": "Grateful more often than demanding.",
     "opener": { "text": "quick question", "count": 212, "line": "It was rarely quick." },
     "phrases": [["can you check", 140], ["one more thing", 88], ["ship it", 41]],
     "firstQuote": { "date": "2026-01-14", "text": "what does this error mean" },
     "latestQuote": { "date": "2026-12-08", "text": "run the full suite and open the pull request" },
     "persona": "The Detective",
     "personaBlurb": "Debugging led your genres, your longest session ran 300 turns, and you asked 900 questions along the way.",
     "sentence": "you started by asking what an error meant and ended by having the whole fix shipped for you."
   }
   ```

   How to choose each:

   - **opener**: from `history.openers`, the most frequent opening that sounds like a habit of speech. Skip bare function words ("i", "the", "we", "it", "can"). Copy its count exactly.
   - **phrases**: 6 to 9 entries from `history.phrases` that sound like this person talking. Copy counts exactly. Drop fragments that only make sense inside a longer phrase already chosen.
   - **firstQuote, latestQuote**: one each from `history.firstPrompts` and `history.latestPrompts`, quoted exactly (trim to one sentence if long). Pick a pair that shows a contrast. Use the prompt's own date.
   - **persona**: a two- or three-word archetype that the numbers support, such as The Systems Builder (many custom skills), The Detective (debug and research lead the genres), The Delegator (many subagent runs), The Night Shift (late peak hour), The Architect (plan and review lead), The Sprinter (short prompts, many approvals). Invent a better one when the data suggests it.
   - **personaBlurb**: two or three sentences built from at least three real numbers or facts in the stats.
   - **sentence**: completes "Your year in one sentence: ..."; starts lowercase, ends with a period.
   - **headlines**: only claim what the charts show. If unsure, leave the field out.

5. **Render.**

   ```
   node "<skill dir>/scripts/build.js" "<work>/wrapped-stats.json" "<work>/wrapped-copy.json" "<Downloads>/claude-wrapped-<year>.html"
   ```

6. **Open it** in the default browser (`start ""` on Windows, `open` on macOS, `xdg-open` on Linux) and tell the user where the file is.

7. **Report briefly**: the file path, three or four headline numbers, the date range the transcript-based slides cover, and anything in the deck that names the user's own skills or quotes their prompts, so they can decide before sharing it.

## Privacy rules

The deck is made to be shared, so it must not leak work details.

- Never put a project, client, repository, ticket, product or person's name in any copy field. `history.openers`, `history.phrases`, `firstPrompts` and `latestPrompts` are raw and will contain them: skip those entries.
- Quotes must be generic enough that a stranger learns nothing about the work. If no prompt qualifies, leave `firstQuote` and `latestQuote` out.
- Do not paste raw stats, prompts or phrases into the chat beyond what the report needs.
- The build script strips the raw prompt material from the file it writes. Do not add it back.
- The scripts only read `~/.claude`. Do not send any of it to an outside service.

## What the data covers

- **Prompt history** spans the whole year: counts, clock, weekdays, months, streaks, slash commands, phrasing.
- **Transcripts** are usually kept only for recent weeks: tool calls, languages, connectors, session lengths and subagents cover that window, and those slides are labelled with the start date.
- **Genres** are a keyword count over typed prompts, a rough guide only. Say so if asked.

Do not state a number that is not in the stats file, and do not extrapolate the recent window to the full year.
