# Canopy: product context

Drafted 2026-12-30, then settled with the owner in a long questioning session that ended 2026-12-31. Everything here is the owner's decision except what is marked **Proposed**, which is the agent's and stands until the owner corrects it. Agents read this and keep it current: when the owner decides something in a session, the agent writes it here in the same pull request as the work.

## Why it exists

Teams check a design against good product principles, learned over years. They have nothing like that for the customer's working life: who these people are, where they work, what tools they use, what slows them down and what delights them. So people go on instinct, and when something misses they say "oh well" and move on.

The details decide it. Sharing is an obvious feature. Making it fit the worker in gloves, on a shared tablet, with a customer about to drive off, is what makes people stay. Good general principles stop well short of that, and so do competitors.

**What Canopy is for, in order:**

1. **A clearer human mind.** The point is the change in how a person understands the problem.
2. **The artifacts:** customer profiles, journeys, principles. They matter because they hold still, so new information has something to hit. AI can make them instantly, and one it made has taught nobody anything.
3. **The raw input:** conversations, usage, what the team notices.

**The test for every feature: does it make someone think, or let them skip thinking?** If it lets them skip, it does not belong here.

## Foundations

- An opinionated tool for user discovery, shaped by how the owner does discovery and by using TheyDo, an enterprise journey-management product.
- It organises all customer feedback and usage, and its opinionated filters turn that raw input into understanding.
- **The customer owns the problem. The product team owns the solution.** From *The Mom Test*. Trouble starts when that line blurs.
- An ICP and a journey describe the customer's own life and work, never their path to buying. Marketing and sales work draws on them, so they come first.
- The artifacts do not have to be right. They have to exist, as bets, so that being wrong changes something.
- Understanding must not live in one person's head.
- Its first use is on a real B2B product.
- Its own product and repository, separate from Hone, run the same way in the cloud.
- Open source.

## Who it is for (Proposed)

1. **The person who does discovery** at a small B2B software company. They bring in the feedback and work in Canopy most days.
2. **The rest of the team, leaders included.** They put their own beliefs down, see them tested, and check product and marketing decisions against what the team now understands.

## The baseline: how TheyDo is put together

From its public pages, read 2026-12-30: [journey management](https://www.theydo.com/platform/journey-management), [journey framework](https://www.theydo.com/journey-framework), [context](https://www.theydo.com/platform/build-experience-context), [pricing](https://www.theydo.com/pricing). Its help articles were not read, so fields, scoring and how a quote is stored are not known. The owner has used it and is the better source.

| TheyDo has | What it does there | In Canopy (Proposed) |
|---|---|---|
| Framework | Nests every journey, large ones linking to smaller ones | Later. One level of journeys first |
| Journey, phase, step | The foundation everything attaches to | Journey and step. No phase until a journey is too long without one |
| Persona | Who the journey is for, reused across journeys | ICP, and the people inside it |
| Insight | A pain, gain or need, attached to steps | Principle, always showing what it rests on |
| Evidence | Transcripts, surveys, tickets and notes that insights come from | Raw input, passed through the filters |
| Opportunity | What could be improved, scored and placed on a matrix | None. It blurs the customer's problem with the team's solution |
| Solution | What will be done, on a roadmap | Decision, checked against principles |
| Goals and metrics | Tracked against journeys | Not now |

Baseline means the ideas and how they connect. Canopy's screens, words and look are its own.

## How it fits together

Underneath it is a knowledge graph. On screen it has a fixed shape, so that feedback cannot settle into any pattern that happens to look neat.

**The spine is ICP, journey, step.** Everything else attaches to it.

| Part | What it is | Example, from the made-up company |
|---|---|---|
| **ICP** | A kind of customer worth building for | Regional equipment rental firm |
| **Person** | Someone inside that customer, with their own day | The yard worker; the counter clerk |
| **Journey** | A job in their life, start to finish | Get a machine back and ready to rent again |
| **Step** | One stage of a journey | Check the machine in |
| **Piece** | One thing kept from raw input: a quote, a usage fact or an observation | "We found the flat when the next customer was loading it." |
| **Principle** | One sentence about the customer's life. A pain, a delight, a habit, a tool, a setting | The person who checks a machine in never hears about what they missed |
| **Decision** | A product or marketing choice, with the principles it relied on | Show the yard worker what was found after their last check-in |

- "Principle" is a working name.
- **A principle must still be true if our product did not exist.** "They want more notification settings" is a request. "They go from awareness to demo" is a sales funnel. Neither is a principle.
- A principle can sit on an ICP, a person or a step. Some facts are true all day, or of the whole company.
- A problem can start at one step, with one person, and hurt at another, with someone else, weeks later. Canopy can show both ends.
- A decision points at principles, never straight at a piece. When it misses, the team opens it, finds the principle that was wrong or missing, and changes that.

## The filters

This is the heart of the product. Each piece of raw input goes through three questions.

1. **What is this?** Something that happened, or a request, an opinion or a compliment? A request is kept word for word but is never a problem and cannot hold up a principle. It stays open until someone writes what was really going on and what showed them.
2. **Whose life, and where in it?** Which ICP, which person, which step. If nobody can say, it becomes a question for the next conversation.
3. **What did you believe before this, and what do you believe now?** It may support a principle, contradict one, or show something there was no principle for.

- The first half of question 3 is answered **before** Canopy shows any related evidence. Hindsight erases it otherwise.
- The history of a principle matters more than its current wording. It shows how the thinking moved and what moved it.
- The first two questions are quick, so that effort goes to the third.
- **Next, after the first version:** teammates answer question 3 separately before they see each other's answers. The disagreement does the teaching.

## The rule: every principle shows what it rests on

- What it rests on is labelled: **customer words, usage, our observation, or a bet**. A bet is welcome and is always plainly a bet.
- Only a customer's exact words ever appear as a quote. A quote knows who said it, which account they belong to, when, and where in the transcript.
- Usage shows what people did, not why. It can challenge a principle and never speaks for a customer.
- Strength is counted in **accounts**, not quotes. One loud customer is one account. (Proposed)
- No score. Canopy shows how many accounts, which ICPs and how recently, and people judge.
- Gaps are worth showing: a step being built for with only bets under it, or a principle that usage contradicts.

## How the assistant behaves

- **It may sort.** It can pick out pieces and suggest answers to the first two questions. A person accepts or rejects each one, and suggestions look different from what the team has accepted.
- **It may push.** It can point out contradictions and ask harder questions.
- **It never answers the third question.** It does not write a belief, a principle, an ICP or a journey. There is no "generate my ICP" button.
- **It never alters a quote.** What it returns must be in the transcript character for character. Code checks this and drops anything that is not. A test proves it before the first assistant feature ships.
- **It never decides.** It does not rank the roadmap or say what to build.

## Customer data

Transcripts hold real people's words, so this shapes the product and not only the repository.

- Everything belongs to a workspace, and no one outside it can read it. A test proves that for every table.
- Deleting an interview deletes its transcript and its quotes.
- Sending a transcript to a model is something the user starts, never something that happens on upload.

## Build order (Proposed)

1. **Sign-in and a workspace**, inside the app's frame. Hone's sign-in, workspaces and security rules are the starting point (github.com/jljakin2/hone).
2. **The bets.** Write down an ICP, its people, a journey with steps, and principles, each marked as a bet.
3. **Raw input.** Paste a transcript or write an observation, and keep the pieces that matter.
4. **The filters.** Take a piece through the three questions, and see how a principle has changed and why. This is the screen the product exists for.
5. **Decisions** checked against principles, and what a miss changes.
6. **Teammates answer separately,** then compare.
7. **A demo workspace** of the made-up company, for anyone to look around.
8. **The assistant** sorts, and pushes back.
9. **Usage data** brought in from an analytics tool. Until then a usage fact is typed in by hand.

**The test before going past step 4:** five real interviews. It works if someone can name a thing they now see differently, and it changes a decision. The number of principles, or a full map, means nothing. If it fails, fix that before building more.

## Not now (Proposed)

Prioritisation scores, a free-form journey canvas, a public feedback portal, surveys, single sign-on, and integrations other than the usage data in step 9.

## Look and feel (Proposed)

- Crisp and quiet, with a lot of information behind a simple surface.
- Hierarchy is the design. At any moment it is clear where you are on the spine, what is above it and what is below it.
- Quotes are the most human thing on the screen and should read that way.
- It must not look like a vibe-coded app, and it must not look like Hone with the words changed.

## Open

1. **The word "principle",** and the names of the other parts.
2. **Where interviews come from.** Parked by the owner on 2026-12-30. Until it is settled, step 3 assumes a pasted transcript.
