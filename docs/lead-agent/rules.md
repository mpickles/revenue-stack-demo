# Lead agent: what it may do

A prompt asks. Code enforces. Every "never" below is enforced in code, and each has a test.

| Tool | Alone? | Limit in code |
|---|---|---|
| lookup_lead, read_history, read_site | Yes | Reads the one lead it was given. It cannot name another |
| check_fit | Yes | The rule in `qualify.ts` decides, not the model. The fleet size must match the record, or be written down somewhere |
| save_draft | Saves only | A person approves every draft |
| Send anything | Never | There is no such tool |

| The agent never | Where it is stopped |
|---|---|
| Drafts for a lead who opted out, has a rep working on it, or was contacted in the last 7 days | `canContact.ts`, before the agent starts and again before saving |
| States a price that is not ours | `checkDraft.ts`: $19, $29, or one of them times the fleet size |
| Offers a discount | `checkDraft.ts`: no percentages, and no sentence that offers a discount |
| Keeps going forever | `loop.ts`: after 5 rounds the lead goes to a person |
| Saves two drafts for one lead | `tools.ts` within a run, `notion.ts` across runs |

What code does not catch: a discount offered in unusual words, a wrong claim that is not a price or fleet size, and a CRM record that is itself wrong. The person who approves is the check for those.
