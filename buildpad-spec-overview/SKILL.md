---
name: buildpad-spec-overview
description: Write or refresh .kiro/overview.md, one project overview aggregated from every spec in .kiro/specs/ (milestones in build order, one system architecture diagram, one merged data model, key decisions). Use after a design is approved, or when specs are added or removed.
allowed-tools: Read, Write, Edit, Glob, Grep
argument-hint: (none)
---

# buildpad-spec-overview Skill

## Core Mission
- **Success Criteria**:
  - `.kiro/overview.md` exists and follows the Output Contract below exactly (a platform page parses it)
  - Every spec folder in `.kiro/specs/` appears in exactly one milestone, in build order
  - The diagrams and decisions come only from what the specs say: nothing invented

## Output Contract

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

### Step 7: Write and Report
- Set `updated` to today's date (ISO-8601)
- Write `.kiro/overview.md`
- Report briefly: specs counted, milestones (name: count), what changed since the previous file

## Safety & Fallback

**No Specs**:
- **Message**: "No specs in `.kiro/specs/`. Start one with `/buildpad-spec-init <description>`."
- **Action**: Do not write the file

**Spec Without Design**:
- Place it in its milestone; take nothing from it for the diagrams; mention it in the report

**Conflicting Specs** (the same entity or component described differently):
- Use the most recent spec's shape (highest `sequence`) and mention the conflict in the report

**Never**:
- Invent entities, fields, relationships or components that no spec names
- Write anything other than `.kiro/overview.md`
