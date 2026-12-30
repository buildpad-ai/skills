---
name: buildpad-spec-overview
description: Write or refresh the project documents aggregated from every spec in .kiro/specs/. These are .kiro/overview.md (milestones in build order, architecture and data-model diagrams, key decisions), .kiro/data-model.md (every table and column explained, with made-up sample rows) and .kiro/architecture.md (every part and the main flows explained). Use after a design is approved, when specs are added or removed, or when someone asks what a table, a column or a part of the system is for.
allowed-tools: Read, Write, Edit, Glob, Grep
argument-hint: (none)
---

# buildpad-spec-overview Skill

## Core Mission
- **Success Criteria**:
  - `.kiro/overview.md`, `.kiro/data-model.md` and `.kiro/architecture.md` exist and follow the Output Contracts below exactly (a platform page parses them)
  - Every spec folder in `.kiro/specs/` appears in exactly one milestone, in build order
  - The diagrams, explanations and decisions come only from what the specs say: nothing invented, except the sample rows, which are always made up
  - A reader who has never seen the project understands what each table, column and part is for

## Output Contracts

### `.kiro/overview.md`

Write exactly this shape, nothing more (no product summary, no PRD section, no extra headings):

````markdown
---
generated_by: buildpad-spec-overview
updated: <ISO-8601 date, e.g. 2026-12-10>
---
# Overview

## Milestones
### <Milestone name>
- <spec-folder-slug>
- <spec-folder-slug>
### <Next milestone name>
- <spec-folder-slug>

## Architecture
```mermaid
flowchart TD
  ...
```

## Data model
```mermaid
erDiagram
  ...
```

## Key decisions
- **<Short title>**: <one sentence>. (spec: <spec-folder-slug>)
````

- The four `##` sections appear once each, in this order, with these exact titles
- A milestone item is a bare spec folder name: no link, no description, no status
- `## Architecture` and `## Data model` each hold exactly one mermaid block

### `.kiro/data-model.md`

````markdown
---
generated_by: buildpad-spec-overview
updated: <ISO-8601 date>
---
# Data model

<One or two sentences: what the project stores.>

## <Area name>
<One to three sentences: what people do here, and how its tables work together.>

### <table_name>
<What one row is, in one or two sentences.> (spec: <spec-folder-slug>)

> <Only when something needs attention, e.g. two specs disagree on a column's name.>

| Column | Type | What it holds | Why it is there |
|---|---|---|---|
| id | uuid PK | Unique ID of the share. | Other tables use it to point here. |
| folder_id | uuid FK folders | The shared folder. | Says what is being shared. |
| role | string | view or edit. | Decides if the person can change things. |

Sample rows (made up):

| id | folder_id | role |
|---|---|---|
| d101… | f1a2… | edit |
| d102… | f1a2… | view |
````

- `##` is an area, `###` is a table. Every table appears once, in one area
- The column table has exactly these four headings. **Type** is one word, then `PK` for the primary key or `FK <table>` for a column that points to another table; `<table>` is spelled as its own `###` heading
- The sample table comes after the column table, with the same column names in the same order
- Write `\|` for a `|` inside a cell. No diagrams and no code fences in this file: the diagram is in `overview.md`

### `.kiro/architecture.md`

````markdown
---
generated_by: buildpad-spec-overview
updated: <ISO-8601 date>
---
# Architecture

<One or two sentences: how the system works as a whole.>

## Parts
### <Group name, e.g. the app>
#### <Part name>
<What it does and why it exists, in one to three sentences.> (spec: <spec-folder-slug>)

- Uses: <Part name>, <Part name>

## Flows
### <What someone does, e.g. Someone shares a folder>
1. <First step.>
2. <Next step.>
````

- `## Parts` and `## Flows` appear once each, in this order, with these exact titles
- **Uses** names other `####` parts exactly as they are titled; leave the line out for a part that uses none. Never write "used by": the platform page works it out

## Execution Steps

### Step 1: Load Specs
- List the folders in `.kiro/specs/` (each folder is one spec; its name is its slug)
- For each spec read `spec.json` (for `sequence`, `phase`, `created_at`), `design.md` (Overview, Architecture, Data Models, Key Flows, Accepted Limitations / Decisions) and, if no design exists yet, `requirements.md` or `brief.md`
- Read `.kiro/steering/roadmap.md` if it exists: its order and grouping win over everything else
- Read `.kiro/overview.md` if it exists (see Step 2)

### Step 2: Existing File Guard
If `.kiro/overview.md` exists, update it in place:
- Compare its milestone slugs with the spec folders
- **Same set of specs**: keep every milestone name and each spec's milestone as they are (a human may have edited them); refresh only `updated`, `## Architecture`, `## Data model` and `## Key decisions`
- **Specs added or removed**: drop the removed slugs, place the new ones (Step 3), and keep the names of milestones whose content did not change
- If the file does not follow the contract (missing `generated_by: buildpad-spec-overview` or a section), say so and rewrite it whole

If `.kiro/data-model.md` or `.kiro/architecture.md` exists, read it and update it in place too:
- Keep area, group and flow names, and every explanation and sample row that is still true: people may have improved them
- Change, add or remove only what the specs changed. An unchanged table keeps its text, so that a diff shows what really moved

### Step 3: Milestones
- **Build order**: `roadmap.md` order if present, else `spec.json` `sequence`, else `created_at`, else folder name
- Group consecutive specs into milestones of 4–8 specs (fewer only when there are fewer specs in all, or for the last milestone)
- Name each milestone with a short human name (2–4 words) for what that group delivers, e.g. `Foundations`, `Collaboration`, `Sharing and access`
- Every slug equals its folder name exactly, and appears in exactly one milestone

### Step 4: Architecture Diagram
- Merge the specs' `## Architecture` sections into one condensed system-level `flowchart TD`: clients, the app, backend/API, workers, storage and external services
- Use only components named in the specs; merge duplicates (the same app or table store named in many specs is one node)
- Keep it readable: roughly 8–20 nodes; group with `subgraph` when it helps
- **Mermaid validity**: node ids without spaces (`web_app`); quote any label with spaces or punctuation (`web_app["Next.js app"]`); quote edge labels with spaces (`-->|"reads"|`)

### Step 5: Data Model Diagram
- Merge every spec's `## Data Models` into one `erDiagram`
- One entity per name across all specs (dedupe; union the key fields); keep key fields only: ids, foreign keys and the fields the specs call out
- Relationships only as the specs state them
- **Mermaid validity**: attribute lines are `type name` with optional `PK`/`FK`; no parentheses, spaces or dots in types or names (`varchar title`, not `varchar(255) title`); entity names in `UPPER_SNAKE` or `snake_case`, no spaces
- If no spec has a data model, keep the block with a single entity-free comment line: `%% no data models in the specs yet`

### Step 6: Key Decisions
- Pick 3–8 decisions from the specs' `Accepted Limitations / Decisions` (or equivalent decisions) sections, preferring those that shape the whole system
- One line each: `- **<Short title>**: <one sentence>. (spec: <slug>)`

### Step 7: Data Model Document
- Describe every table of the Step 5 diagram, with every column the specs name for it (the diagram keeps key fields only; this document does not)
- Group the tables into 3–8 areas by what people do in the product (`Sharing and access`), not by technical kind (`Join tables`). Put the area a newcomer needs first at the top, and in each area the main table first
- **What it holds** says what the value is, with the allowed values when there are few. **Why it is there** says what would be lost without the column. Never repeat the column's name as its explanation: not "`owner_id`: the owner ID", but "The person who owns the group."
- If no spec says why a column exists and its use is not plain from the design, write `Not stated in the specs.` Do not guess
- **Sample rows**: two to four for each table, always made up. Never copy a row, name, email address, token or ID from a database, a log, a test fixture or a spec. Use first names only, `example.com` addresses and shortened IDs (`d101…`). Leave an empty value empty. Make the rows of different tables fit together: an ID in one table is a row in the other
- For a column that holds a secret (a password, a token, a key, a hash), write `(hidden)` as its sample value

### Step 8: Architecture Document
- Describe every node of the Step 4 diagram once, in 2–4 groups that follow its subgraphs
- Write 2–5 flows for what people do most, each in 2–6 steps, naming parts as they are titled

### Step 9: Plain Words
Both documents are read by people who did not build the project. Use short sentences and everyday words, and explain a technical term the first time it is needed. Say "The page is saved", not "The entity is persisted".

### Step 10: Write and Report
- Set `updated` to today's date (ISO-8601) in each file whose content changed
- Write the three files
- Check before you finish: every table of the diagram is described once; every `FK` and **Uses** name matches a heading; each sample table has the same columns as its column table
- Report briefly: specs counted, milestones (name: count), tables and parts described, columns marked `Not stated in the specs.`, what changed since the previous files

## Safety & Fallback

**No Specs**:
- **Message**: "No specs in `.kiro/specs/`. Start one with `/buildpad-spec-init <description>`."
- **Action**: Write no file

**Spec Without Design**:
- Place it in its milestone; take nothing from it for the diagrams; mention it in the report

**Conflicting Specs** (the same entity or component described differently):
- Use the most recent spec's shape (highest `sequence`), add a `>` note to the table in `data-model.md`, and mention the conflict in the report

**No Data Model or No Architecture in Any Spec**:
- Do not write that document; say so in the report

**Never**:
- Invent entities, fields, relationships or components that no spec names
- Put real data in the sample rows
- Write anything other than `.kiro/overview.md`, `.kiro/data-model.md` and `.kiro/architecture.md`
