# Claude Wrapped

A year-in-review recap of your own Claude Code usage, as an animated HTML slide deck: prompt counts, streaks, your daily rhythm, top skills and tools, signature phrases, superlatives and a persona card.

Everything is computed on your machine from your local Claude data folder. Nothing is uploaded.

## Install

In Claude Code:

```
/plugin marketplace add SimpatTech/claude-wrapped
/plugin install wrapped@claude-wrapped
```

## Use

```
/wrapped:wrapped
```

Add a year to recap a different one, for example `/wrapped:wrapped 2025`. The deck is saved to your Downloads folder as `claude-wrapped-<year>.html` and opened in your browser. Click or press the right arrow to advance.

## Requirements

Node.js 18 or later.

## What the data covers

- Prompt history covers the whole year: counts, clock, weekdays, months, streaks, slash commands and phrasing.
- Full transcripts are usually kept only for recent weeks, so tool, language, connector and session-length slides cover that window and are labelled with its start date.
- Slides with no data behind them are left out.

## Before you share your deck

The skill is told to keep project, client and people names out, and the raw prompt material is not embedded in the file. The deck does show the names of your own slash commands and may quote two of your prompts, so read it through once first.
