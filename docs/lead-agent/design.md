# Lead agent: design

When a demo request comes in, a rep checks whether they may contact the person, looks the company up, reads old notes and works out what to say. This agent does that prep and drafts a note. A person approves it. Nothing is sent. All leads are made up.

## Shape

A workflow with one agent inside it:

1. `canContact` stops leads we may not contact.
2. `qualify` says where the lead goes.
3. The agent picks what to look up and writes a note (`loop.ts`).
4. `draftProblems` checks the note. A refused note goes back to the agent to fix.
5. A person approves, edits or rejects it in Notion.
6. The outcome log records what they did.

Only step 3 uses a model, because it is the only step where the next move depends on what was just found.

## Choices

| Choice | Instead of | Why | What it costs |
|---|---|---|---|
| A person approves every note | Sending automatically | A bad email cannot be taken back | Speed |
| Rules in code | Rules in the prompt | A prompt can be talked around | A rule change needs a code change |
| Facts in the prompt | A search system | They fit on one page, so nothing is missed | Does not work with hundreds of pages |
| Own loop | An agent framework or a hosted agent | Eight lines, easy to read and test | Restarting after a crash is on us |
| `save_draft` input is the structured output | A second call that returns JSON | One schema, and the check runs where the draft is saved | None found yet |
| Tools take no lead id | Passing an id | A form cannot make it open another lead | One run per lead |
| Pinned to Claude Opus 5.5 | The newest model | A strict tool call always fits its schema. On 5.6 it can fail and need a resend | Moving later means rerunning the test leads |

The choices that are easy to change are in `site/lib/lead-agent/choices.ts`.

## Limits

- No rep was watched before building it, and no rep has used it. There is no claim of time saved.
- It trusts the record. If the record is wrong, the note is wrong and sounds sure.
- `qualify` repeats a rule Salesforce already applies. When connected, `check_fit` should read the stage Salesforce set.
- `canContact` reads fields, not sentences. "Please stop contacting me" written only in an old note does not block the agent.
- It does not know which leads are existing customers.

## Run it

Needs Node 22.18 or later. From the `site` folder:

| Command | What it does |
|---|---|
| `npm run lead-agent -- P1` | One practice lead, draft saved to a local file |
| `npm run lead-agent -- P1 --notion` | Same, draft goes to Notion |
| `npm run lead-agent:score` | All 20 test leads against `evals/lead-agent/expected.md` |
| `npm run lead-agent:notion-setup` | Makes the approval table, once |
| `npm run lead-agent:outcomes` | Logs what the person decided |

Keys go in `site/.env.local`: `ANTHROPIC_API_KEY`, and for Notion `NOTION_TOKEN` and `NOTION_PAGE_ID`.
