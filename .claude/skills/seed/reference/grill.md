# Grill

Interview me relentlessly about every aspect of this plan until we reach a shared understanding. Walk down each branch of the design tree, resolving dependencies between decisions one-by-one. For each question, provide your recommended answer. Ask the questions one at a time, waiting for feedback on each before continuing. If the codebase can answer a question, explore the codebase instead.

Run the [grilling](grilling.md) and [domain-modeling](domain-modeling.md) methods together: grilling sets the interview's shape, and domain-modeling challenges terms against `CONTEXT.md` and the ADRs and writes them down as they resolve. Read the domain docs first, as [domain](../docs/domain.md) describes.

When every question is resolved, go to "Ending the phase". Don't start implementing unless the next phase there says the work is small enough.

## Ending the phase

This phase's terminal state is committed domain-model changes: any `CONTEXT.md`/ADR updates made during the session, landed on the default branch — planning artifacts land on the default branch before implementation starts, so the next phase reads the same canonical set regardless of where this session ran. Commit them there before moving on.

Next phase: `/seed spec` for a multi-session build, then `/seed tickets`; or straight into `/seed implement` if this turned out small enough for one session. See `/seed help`'s main flow for the branch.
