# Can Codex run Claude, Gemini and GPT critics on existing plans?

Research snapshot · 30 December 2026 · [Decision memo](README.md) · [Reliability research](field-guide.md)

**Yes, conditionally, for a personal local workflow with bounded runs.** The three vendors document ways to invoke their official clients without an extra per-token API bill. An unattended system can spend existing balances, exhaust quotas, lose access to a model or fail to read the actual media. It needs a way to stop in each case. No account settings, usage, logins or media paths were tested here. This is a proposed design.

## The cheapest route depends on what is already included

| Existing access | Candidate panel | Main constraint |
|---|---|---|
| Codex with ChatGPT, Claude Code subscription and eligible Google account | GPT through Codex, Claude through Claude Code, Gemini through Antigravity | Best separation of vendor runtimes. Free personal Antigravity has a limited Gemini selection and weekly quota. |
| Codex with ChatGPT plus existing paid personal Google AI Pro or Ultra | GPT through Codex, separate Claude and Gemini assignments through Antigravity | Potentially all three model families with two subscriptions. Verify both exact models are available on baseline quota. Shared harness, permissions and evidence handling can correlate errors. |
| Codex with ChatGPT plus free personal Antigravity | GPT and Gemini. Add a blind GPT repeat as a control if useful. | Two families. A repeat estimates stability and supplies no new external evidence. |
| Codex with ChatGPT alone | Start with one strong GPT critic plus local checks. Compare repeated reviews and different GPT models available in the account. | Useful baseline. Model names and personalities cannot establish independence. |

The [Antigravity model table](https://antigravity.google/docs/models/) lists Claude Opus and Sonnet 5.5 for paid, non-trial personal Pro and Ultra, alongside Gemini models. [Personal plans and quotas](https://antigravity.google/docs/plans/) differ from [business entitlements](https://antigravity.google/docs/business/gemini-admin-console/). A company Workspace login can have different costs. Treat the actual account's model picker, plan, permissions and remaining quotas as prerequisites. Keep routing fixed during a comparison. Google's automatic planner/executor mode can mix models within a single seat.

## What pays for each call

| Seat | Supported client | What the documentation establishes | How to preserve the budget |
|---|---|---|---|
| GPT | [Codex CLI](https://learn.chatgpt.com/docs/codex/cli) via `codex exec` | [Non-interactive mode](https://learn.chatgpt.com/docs/non-interactive-mode) reuses saved CLI authentication, defaults to read-only, and supports an output schema and JSONL event stream. [ChatGPT sign-in and API billing](https://learn.chatgpt.com/docs/auth) are distinct routes. | Verify ChatGPT login, plan and usage. Keep API billing and automatic reload disabled. Plus and Pro can [consume existing credits automatically](https://help.openai.com/en/articles/12642688-chatgpt-rate-card-for-plus-pro-and-business). If preserving those credits matters and available headroom is uncertain, pause. |
| Claude | [Anthropic's Claude Code](https://code.claude.com/docs/en/headless) via `claude -p` | [Anthropic's dated plan clarification](https://support.claude.com/en/articles/15036540-use-the-claude-agent-sdk-with-your-claude-plan) says plan-authenticated print mode draws on subscription limits. [CLI reference](https://code.claude.com/docs/en/cli-reference) documents structured responses. | Use the official client with the user's own eligible login. Watch for [API key precedence](https://support.claude.com/en/articles/12304248-manage-api-key-environment-variables-in-claude-code). Avoid bare mode for this path. Turn off [usage credits](https://support.claude.com/en/articles/12429409-manage-usage-credits-for-paid-claude-plans). Included Console API credits are a separate billing route. |
| Gemini | [Google Antigravity CLI](https://antigravity.google/docs/cli/headless/) via `agy -p` | Headless mode supports JSON output and explicit model selection. [Google's FAQ](https://antigravity.google/docs/faq/) expressly allows invoking the official unmodified CLI as a subagent of another harness. | Use personal plan authentication. Confirm the right model and [remaining quota](https://antigravity.google/docs/cli/commands/usage/). Keep [AI credit fallback](https://antigravity.google/docs/cli/credits/) and external billing routes off. Headless permissions can allow edits by default. Isolate every reviewer. |

**Two easy mistakes.** Google [ended consumer Gemini CLI access](https://developers.google.com/gemini-code-assist/docs/deprecations/code-assist-individuals) on June 18, 2026. Old Gemini CLI tutorials have stale quota assumptions. The [Antigravity SDK](https://antigravity.google/docs/sdk/authentication/) documents developer, cloud and local authentication paths. Its media examples alone establish no personal subscription coverage.

**Personal workflow only.** Keep credentials inside each official client. Give the client a complete critique assignment. [Anthropic's usage rules](https://code.claude.com/docs/en/legal-and-compliance) distinguish personal use from intermediating other users' access. [Google's FAQ](https://antigravity.google/docs/faq/) distinguishes a supported agent assignment from using its runtime as a raw model proxy. If this becomes a service for customers, reassess commercial terms, data handling and API economics.

**$0 has two meanings.** Disabling purchases protects against a new charge. Protecting balances already bought requires tighter controls. Check the plan before a run and leave enough headroom for other sessions. I found no common atomic reservation mechanism for the three allowances. A locally estimated budget alone cannot guarantee zero credit consumption. Fail closed when billing mode is unknown.

## CLI first. MCP later, if multiple clients need the same tools.

**Codex is the operator.** A future local TypeScript + Bun coordinator would own versions, the decision log, quotas and retries. It would give each official runtime one bounded review job. Keep the writing agent separate from the reviewing processes. The coordinator can compare structured answers without asking a fourth model to decide who won.

| Approach | Best use | Limitation | Rank |
|---|---|---|---|
| Official command-line clients, one process per review | Personal reviewer runs, timeouts, fresh context and saved results | Each has its own permissions, rate limits and response format | 1 |
| A local MCP server with narrow review or evidence tools | Multiple editors need the same read-only frame extractor, test results or approved review requests | Adds a service and permission boundary. Authentication and inference costs stay with each vendor. | 2 |
| Provider APIs or hosted SDKs | A future multi-user product requiring central usage accounting | Separate entitlements and costs. Outside this experiment. | 3 |

[Codex consumes external MCP servers](https://learn.chatgpt.com/docs/extend/mcp) over local standard I/O or HTTP. OpenAI's [MCP server removal notice](https://learn.chatgpt.com/docs/mcp-server) retires examples that use Codex itself as an MCP server. Local CLI subprocesses cover the proposed design. No MCP bridge is needed to unlock subscription inference.

### Proposed review cycle

1. **Freeze a candidate.** Give the stage, version and each supplied artifact a stable identifier. Record the brief, pass criteria, product facts and available modalities. Keep the author's explanation, other votes and known defect labels out of the packet.
2. **Check access and budget.** Confirm the authenticated account, exact model, remaining plan allowance, permitted tools and environment. A missing entitlement or changed model pauses that seat. Send only approved, minimal material to hosted vendors. Local orchestration still involves cloud inference.
3. **Collect independent judgments.** Use a clean workspace per seat. Restrict writes and shell/network tools in the review environment. Never expose unrelated project files, personal history or credentials. A fresh process can still inherit project instructions and stored memories. Record which sources were actually read.
4. **Validate each reply.** Require a candidate ID, criterion, verdict, evidence location, predicted harm, smallest fix and one thing worth preserving. Separate observed defects from taste. Require a specific location for every blocking claim. Missing evidence, invalid output, timeout or unavailable input produces **UNVERIFIED**.
5. **Check the same revision.** Three explicit approvals on the identical version satisfy the proposed unanimous gate. Any supported blocker returns the relevant decision to production. Missing evidence keeps the stage open. Preserve objections, including the least popular one. Do not use a majority fallback.
6. **Make one scoped revision.** Only the production worker may edit the candidate. Re-run factual checks and compare against the last accepted version. If the evidence changed, collect fresh approvals. A prior approval applies only to the version reviewed.
7. **Stop predictably.** Suggested pilot limit is the initial pass plus two revisions. Stop sooner for missing media, billing uncertainty, exhausted quota, repeated objections without improvement or contradictory fixes. Keep the last accepted version. An unresolved item stays open until the evidence or decision changes.

The limit is a recommendation. Three reviewers × three rounds means **up to nine review runs per stage**, plus up to two revision runs and any rendering. One CLI run can issue many underlying model calls. Record allowance consumed, wall time and human minutes per successful revision. A silent retry or automatic model substitution spoils the comparison.

### The cinema case exposes an evidence problem

| Assignment to audition | Evidence each reviewer should get | Caution |
|---|---|---|
| Claude for story and direction | Screenplay, contact sheets, timed beat list. Ask what Frank believed and what reversed it. | A good written explanation can hide a visual storytelling failure. Start with a blind read. |
| GPT for cinematography and continuity | Paired previous/current frames, approved turnaround, actual-size title crops, contact markers and measured geometry. [Codex image input](https://learn.chatgpt.com/docs/image-inputs) supports stills. | A contact sheet can miss a one-frame reversal or motion defect. Inspect the relevant range. |
| Gemini for pacing, editing and sound | Complete cut plus isolated audio and contact references where supported. [Antigravity CLI prompting](https://antigravity.google/docs/cli/prompting/) covers interactive video attachments. The [changelog](https://antigravity.google/docs/changelog/) describes model-dependent audio and video reading. | A CLI accepting a path does not establish soundtrack access or frame precision. Verify the selected headless path independently. |

Before giving the sound reviewer veto power, use two clips with identical images and transcripts and different nonverbal events. Give no descriptive filenames. Ask it to locate the change. Repeat with identical audio and a visual-only change. For a three-frame offset at 24 fps, the ground truth is **125 ms**. Check the actual signal onset against the contact marker, then ask whether the result feels credible. [Omni-Judge](https://arxiv.org/abs/2602.01623) reports weaker performance on detailed synchronization than on semantic alignment. A reviewer that cannot perceive the necessary channel must abstain on that criterion.

**Automation boundary.** Collecting critiques, verifying objective tests and trying bounded edits are credible automation targets. Audience recall, permission to publish, actual quality improvement and unresolved creative choices require separate evidence. A complete loop can finish with a documented hold. It must never promote a version simply because it has run out of review rounds.
