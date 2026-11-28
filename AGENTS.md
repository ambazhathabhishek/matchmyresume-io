<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Analysis validation
- AI analysis rows (requirements, context, matches, bullets, letter) are validated one by one; invalid rows are dropped and earn no credit instead of failing the whole response. Why: one minor model mismatch was discarding otherwise valid live analyses.
- Fabrication safeguards stay strict per row: a requirement keyword absent from its job unit, or a citation to an unknown resume unit, is never scored.
