# DOTEE — Agent Development Instructions

These instructions apply to the DOTEE project in this repository. Follow them before editing any project file.

## 1. Product goal and current scope

DOTEE is a spatial voice-chat experience represented by participants as colored dots on a navigable two-dimensional grid.

**Current priority: real-time spatial audio communication.** The existing movement/identity prototype is the visual foundation. Preserve its working behavior while preparing and implementing audio in deliberate, verifiable stages.

The Sun/public-room concept is parked. It has been removed from the active prototype and must not be reintroduced unless the user explicitly brings it back into scope. Preserve its history in documentation; do not build it as part of the current audio milestone.

Current normal-world audio rules already specified:
- World positions are grid-based.
- An unconnected participant is audible at 50% volume when their world-space distance is 16 units or less.
- At distances greater than 16 units, an unconnected participant is inaudible.
- The threshold is inclusive at exactly 16 units.
- A mutual connection makes the connected pair audible to each other at 100% volume in both directions, regardless of world-space distance.
- This is a pair-specific override: unconnected participants still follow the 50%-within-16-units rule.
- Multiple simultaneous connections must be supported.

Do not silently decide unresolved behavior such as how overlapping connection pairs affect third-party listeners, how a connection is cancelled/disconnected, or whether connection state persists across sessions.

No video calling is specified.

## 2. Source of truth and precedence

Before work:
1. Read this file.
2. Read `dotee/README.md`.
3. Read the relevant DOTEE specification files in the `ideal-goggles` repository when available.
4. Inspect the current branch, working tree, and relevant source files.
5. Review recent project changes before modifying code.

Precedence:
1. The user's latest explicit instruction in the current task.
2. Current decision register and newest dated project decisions.
3. Current feature specifications.
4. Older discussion history.
5. Agent inference.

If two current sources conflict, stop and report the conflict rather than choosing silently. Treat older contradictory statements as historical only when the documentation explicitly marks them superseded.

Never invent product requirements. Record assumptions and open questions separately from confirmed decisions.

## 3. Required work cycle

Do not show a partially implemented feature as finished. Work through these stages internally and report the completed result only after the applicable gates pass.

### A. Understand
- Restate the requested outcome in a concise implementation brief.
- Identify user-visible behavior, edge cases, constraints, and acceptance criteria.
- Inspect existing implementation and dependencies.
- Trace the relevant code paths before editing.
- Identify risks to existing functionality.
- Identify missing decisions that materially affect architecture or user experience.

If a missing decision could cause substantial rework, ask one focused clarification before implementation. Do not ask about details that can safely be resolved through established project conventions.

### B. Plan
- Choose the smallest maintainable change that satisfies the full requirement.
- Define affected files and components.
- Define tests before implementation.
- Separate independent work into milestones only when doing so reduces risk; do not expose unfinished milestones as completed deliverables.
- For architecture decisions, compare viable options against mobile support, latency, reliability, operational complexity, cost, privacy, and future scaling.
- Do not add a service, dependency, framework, database, analytics package, or paid provider without user approval.

### C. Implement
- Preserve all unrelated behavior.
- Prefer focused, coherent changes over broad rewrites.
- Keep modules and responsibilities clear as complexity grows.
- Avoid duplicate state, competing sources of truth, unnecessary abstractions, and speculative extensibility.
- Handle loading, permission denial, offline state, reconnection, device changes, and failure states where relevant.
- Keep secrets out of source code, logs, client bundles, and commits.
- Never request microphone permission on initial page load. Ask only after a clear user-initiated action and show the current microphone state.
- Do not claim that a browser API, device behavior, or remote service is supported without verifying it.

### D. Test
Run the strongest practical checks available. At minimum:
- Syntax and static checks for changed source.
- Build checks where a build system exists.
- Automated unit/integration tests for changed logic.
- Browser-level tests for interactive behavior where tooling is available.
- Responsive layout checks at mobile and desktop sizes.
- iPhone Safari testing for touch, audio, permissions, page lifecycle, and playback behavior when the feature affects them.
- Regression checks for existing movement, selection, color, initials, and camera behavior.
- Error/console inspection and network-failure checks for networked features.

For real-time audio, test:
- Permission granted, denied, and unavailable.
- User gesture requirements and audio-context resume behavior.
- Microphone mute/unmute and track shutdown.
- Two peers joining, speaking, leaving, and reconnecting.
- Position updates and the 16-unit inclusive threshold.
- Correct per-listener gain and filtering.
- Multiple simultaneous connections.
- Background/foreground and screen-lock behavior on iPhone Safari.
- Network interruption, delayed signaling, stale participants, and cleanup.
- No audio loops, duplicate tracks, leaked peer connections, or continued microphone capture after leaving.

Do not simulate a successful test by merely checking that code contains the expected API names. Distinguish static checks, mocked tests, local browser tests, deployed tests, and real-device tests.

### E. Audit and clean
Before presenting:
- Re-read the original request and acceptance criteria.
- Compare the implementation against every requested behavior.
- Review the diff for accidental or unrelated changes.
- Remove unused code, dead styles, obsolete comments, temporary files, and debugging output introduced by this task.
- Check accessibility, mobile layout, performance, and failure handling.
- Confirm docs describe the actual implementation and clearly label future/deferred work.
- Re-run relevant tests after fixes and cleanup.
- Do not hide unresolved bugs. Fix them or clearly report why they remain.

### F. Deliver
Provide a concise report:
- What changed.
- Files affected.
- Tests run and exact outcomes.
- Devices/browsers actually tested.
- Known limitations and unverified behavior.
- Commit/branch/PR links when applicable.

Never say "fully tested", "bug-free", or "works on iPhone" unless the corresponding tests were actually performed. A successful build or deployment is not proof of correct runtime behavior.

## 4. Audio and real-time architecture rules

WebRTC is the leading browser media candidate, not a complete architecture by itself. Before implementation, explicitly design:
- Media capture and permission lifecycle.
- Peer connection topology and expected participant count.
- Signaling transport and room/participant coordination.
- ICE/STUN/TURN strategy, including relay fallback and its cost implications.
- Position and connection-state synchronization.
- Per-listener audio routing and gain/filter graph.
- Cleanup, reconnect, timeout, and stale-session behavior.
- Authentication/authorization and room abuse controls appropriate to the product.
- Privacy, data retention, and service costs.

Vercel remains the approved front-end hosting platform. Do not assume a normal Vercel serverless function provides a persistent signaling connection. Evaluate a suitable signaling provider/service or a separately hosted persistent service before choosing.

Prefer a topology that is appropriate for the expected room size. Do not assume a full mesh will scale indefinitely. Do not add an SFU or other media infrastructure until participant-capacity needs and tradeoffs are understood.

Audio mixing must be calculated per listener and per remote participant. Keep the policy deterministic and testable. Do not approximate 50% volume with an arbitrary decibel change without documenting the chosen gain model. Do not apply one listener's connection state globally to all listeners.

## 5. Performance and mobile requirements

- Target iPhone Safari as a first-class browser.
- Avoid unnecessary animation loops and repeated full-canvas work.
- Keep rendering resolution capped sensibly for high-DPI devices.
- Clean up event listeners, animation frames, media tracks, audio nodes, timers, and peer connections.
- Handle viewport resize and orientation changes.
- Do not assume desktop autoplay, microphone, or audio lifecycle behavior matches iOS.
- Avoid adding heavy dependencies without measurable benefit.

## 6. Git and release safety

- Inspect the current branch and diff before editing.
- Work on a dedicated feature branch.
- Never force-push or overwrite user work.
- Keep commits focused and descriptive.
- Do not deploy to production or change Vercel project settings unless explicitly requested.
- Prefer a preview deployment and verify it before proposing production release.
- Do not commit secrets, local environment files, tokens, or private test recordings.

## 7. Definition of ready

Do not begin substantial implementation until:
- The intended behavior is understood.
- Requirements and acceptance tests are written.
- Material architecture choices are made or explicitly deferred.
- Required services and costs are identified.
- Risks and dependencies are understood.

## 8. Definition of done

A task is done only when:
- Every agreed acceptance criterion is implemented.
- All available relevant tests pass.
- Regressions have been checked.
- The final diff is reviewed and cleaned.
- Documentation is updated.
- Remaining limitations are explicitly listed.
- The final report distinguishes verified facts from assumptions.

**Efficiency rule:** Optimize for the fewest total correction cycles, not the fewest lines of code or the fastest first draft. Spend effort on understanding and test design before implementation; avoid speculative work that would need to be replaced.
