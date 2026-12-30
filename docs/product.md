# Canopy: product context

First draft, 2026-12-30, written by an agent from a conversation with the owner. The lines under "Decided" are the owner's. Everything marked **Proposed** is the agent's and stands until the owner corrects it. Agents read this and keep it current: when the owner decides something in a session, the agent writes it here in the same pull request as the work.

## Why it exists

Product teams talk to customers, then plan somewhere else. The interviews sit in one tool, the customer profiles in a slide, the journey on a whiteboard and the roadmap in a fourth place. When someone asks "why are we building this?", the answer is in one person's head.

Canopy ties them together. Open anything on the roadmap and see who it is for, where they get stuck, and what they said, in their own words.

The name is the picture: the roadmap is the canopy, and everything under it holds it up.

## Decided by the owner

- An opinionated tool for user discovery, shaped by how the owner does discovery and by using TheyDo, an enterprise journey-management product.
- TheyDo's model is the baseline. The owner then adds the problems they have seen with it and their own opinions (decided 2026-12-30).
- It ties customer profiles (ICPs) to user journeys, to interviews and feedback, to the roadmap and feature planning.
- Its first use is on a real B2B product. It has to make the chain obvious to a leader who has never worked this way.
- Its own product and repository, separate from Hone, run the same way in the cloud.
- Open source.

## Who it is for (Proposed)

1. **The person who does discovery** at a small B2B software company. They run the interviews and keep the tree honest. They work in Canopy daily.
2. **The leader who decides.** They open a link, read one roadmap item, and understand it in under a minute with nobody explaining. They never have to learn the tool.

When the two pull apart, the reading screens are designed for the leader and the working screens for the first person.

## The baseline: how TheyDo is put together

From its public pages, read 2026-12-30: [journey management](https://www.theydo.com/platform/journey-management), [journey framework](https://www.theydo.com/journey-framework), [context](https://www.theydo.com/platform/build-experience-context), [pricing](https://www.theydo.com/pricing). Its help articles were not read, so fields, scoring and how a quote is stored are not known. The owner has used it and is the better source.

| TheyDo has | What it does there | In Canopy (Proposed) |
|---|---|---|
| Framework | Nests every journey, large ones linking to smaller ones | Later. One level of journeys first |
| Journey, phase, step | The foundation everything attaches to | Journey and step. No phase until a journey is too long without one |
| Persona | Who the journey is for, reused across journeys | ICP: a kind of company to build for, not a portrait of a person |
| Insight | A pain, gain or need, attached to steps | Problem, always with its quotes |
| Evidence | Transcripts, surveys, tickets and notes that insights come from | Interview and quote |
| Opportunity | What could be improved, scored and placed on a matrix | Undecided: its own level, or the same thing as a problem |
| Solution | What will be done, on a roadmap | Roadmap item |
| Goals and metrics | Tracked against journeys | Not now |

Baseline means the ideas and how they connect. Canopy's screens, words and look are its own.

## The tree (Proposed)

The levels are not settled; the owner has said so. This is the starting point for the first session to argue with. One chain, always the same levels:

| Level | What it is | Example, from the made-up company |
|---|---|---|
| **ICP** | A kind of customer worth building for | Regional equipment rental firm |
| **Journey** | Something that customer is trying to get done, start to finish | Get a machine back and ready to rent again |
| **Step** | One stage of a journey | Check the machine in |
| **Problem** | What goes wrong at a step, in one sentence | Damage is found after the customer has left |
| **Quote** | A customer's exact words, from an interview or other feedback | "By the time we spot it, they're forty miles away." |
| **Roadmap item** | What the team will do about one or more problems | Photo check-in |

- A roadmap item points at problems, never straight at a quote or an ICP. That forces the question "what problem is this?"
- A quote can support more than one problem.
- A quote always knows its source: who said it, which account they belong to, when, and where in the transcript.
- Strength is counted in **accounts**, not quotes. One loud customer is one account.

## The rule: no claim without a quote

- A problem with no quotes and a roadmap item with no problems are allowed, because real roadmaps have them. They look plainly empty. They are never hidden and never dressed up.
- No score. Canopy shows how many accounts, which ICPs and how recently, and people judge.

## How the assistant behaves (Proposed)

- **It may find.** It reads a transcript and picks out quotes worth keeping.
- **It may suggest a place.** It offers the step and problem a quote might belong to, or says none fits.
- **It never alters a quote.** What it returns must be in the transcript character for character. Code checks this and drops anything that is not. A test proves it before the first assistant feature ships.
- **A person accepts.** Nothing joins the tree until someone says yes, and suggestions look different from what the team has accepted.
- **It never decides.** It does not rank the roadmap or say what to build.

## Customer data

Transcripts hold real people's words, so this shapes the product and not only the repository.

- Everything belongs to a workspace, and no one outside it can read it. A test proves that for every table.
- Deleting an interview deletes its transcript and its quotes.
- Sending a transcript to a model is something the user starts, never something that happens on upload.

## Build order (Proposed)

1. **Sign-in and a workspace**, inside the app's frame. Hone's sign-in, workspaces and security rules are the starting point (github.com/jljakin2/hone).
2. **The tree by hand.** Create an ICP, a journey with steps, problems and roadmap items, and link them.
3. **Interviews and quotes.** Paste a transcript, highlight a quote, attach it to a problem.
4. **The roadmap item page.** Open one item and see everything under it, down to the words. This is the screen the product exists for.
5. **A demo workspace** of the made-up company, for anyone to look around.
6. **The assistant** picks quotes from a transcript and suggests where they go.
7. **A read-only link** to one roadmap item, for the leader.

**The test before going past step 4:** one ICP, one journey, five real interviews and one roadmap decision people disagree on, shown to a leader. If it does not change or settle the conversation, fix that before building more.

## Not now (Proposed)

Integrations, prioritisation scores, a free-form journey canvas, a public feedback portal, surveys, single sign-on, analytics.

## Look and feel (Proposed)

- Crisp and quiet, with a lot of information behind a simple surface.
- Hierarchy is the design. At any moment it is clear which level you are on, what is above it and what is below it.
- Quotes are the most human thing on the screen and should read that way.
- It must not look like a vibe-coded app, and it must not look like Hone with the words changed.

## Open

1. **The levels.** Which ones, what they are called, and whether opportunity is separate from problem.
2. **What TheyDo gets wrong,** in the owner's experience.
3. **Where interviews come from.** Parked by the owner on 2026-12-30. Until it is settled, step 3 assumes a pasted transcript.
