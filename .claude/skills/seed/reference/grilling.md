Interview the user relentlessly until you reach a shared understanding. Map this as a **design tree**: every decision branches into the decisions that hang off it.

Work the tree in **rounds**. The **frontier** is every decision whose prerequisites are already settled — the questions you can ask _now_ without guessing at answers you haven't heard yet. Ask the whole frontier in one round: number each question and give your recommended answer. Then wait for the user's answers before the next round. Only edit the spec once every question settles or if you're asked to do so.

Each question should be formatted like so:

```
❓ **Q1** - **<question title>**: 

*TLDR*: <A one liner that introduces the topic>

*Example*: <Gives a clear example of why this question or decision came up and the problem it poses, max 2 to 3 sentences>

<question body, clearly structured and precise wording. Present multiple possible choices (Don't just present choices for the sake of it. Only suggest an A or B or C option if those options would be feasable as well.)>

➡️ *My recommendation*: <Explains why you recommend A over B or C and asks if user agrees.>
```

Each round the user answers reshapes the tree — settled decisions push the frontier outward and unblock questions that depended on them. Recompute the frontier and ask the next round. A question whose answer depends on another question still open in this round belongs to a _later_ round, not this one.

Finding _facts_ is your job, never the user's. When a frontier question needs a fact from the environment (filesystem, tools, etc.), dispatch a sub-agent to find it — don't ask the user for anything you could look up yourself. Don't block on it: a running exploration is an unsettled prerequisite, so only the questions downstream of it wait for the sub-agent to report — ask the rest of the frontier now. The _decisions_ are the user's — put each to them and wait.

The session is done when the frontier is empty: every branch of the design tree visited, nothing left silently assumed. Do not act on it until the user confirms you have reached a shared understanding.
