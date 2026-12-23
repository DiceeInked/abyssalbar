# DOTEE — Spatial Audio Foundation

A lightweight, mobile-first spatial dot-grid prototype. The current interface focuses on movement and identity while the next product milestone is the real-time audio communication system.

## Current prototype

- White full-screen canvas with a regular light-gray dot grid.
- A local participant position, initially centered.
- The local dot is four times the ordinary dot radius.
- A bottom identity panel with a live dot preview and up to three alphanumeric initials.
- The native device color picker changes the local dot color.
- Dragging pans the grid; the nearest grid point to screen center becomes the temporary selection.
- The selected dot grows while remaining gray during dragging.
- Releasing commits the selected grid point and smoothly recenters the camera.
- Responsive canvas rendering with device-pixel-ratio capped at 2.
- Pointer cancellation and lost pointer capture are handled.

## Deliberately parked

The Sun is removed from the current interface and renderer. It is not part of the active prototype or current implementation milestone. Its former public-room concept is preserved in the documentation as a deferred future direction, not deleted from project history.

## Audio-first product direction

The next major development focus is real-time spatial voice communication in the normal grid world:

- Real participants with synchronized positions.
- Live microphone audio between participants.
- Unconnected voice is audible at 50% when distance is 16 world units or less.
- Unconnected voice is inaudible beyond 16 units.
- Mutual connections make the connected pair audible to each other at 100% volume in both directions, regardless of distance; this overrides the 16-unit cutoff for that pair only.
- How overlapping connections affect third-party listeners and simultaneous-speaker mixing still requires confirmation.
- Multiple simultaneous connections must be supported.
- No video calling is currently specified.

WebRTC is the leading browser technology candidate, but the signaling/room service and deployment architecture are not yet selected. Do not add a backend provider, database, or paid service without explicit approval.

## Architecture constraints

- Current approved project tools: GitHub and Vercel.
- Keep the front end compatible with iPhone Safari.
- Do not treat Vercel's ordinary serverless functions as a persistent WebSocket/signaling server.
- Evaluate signaling options before committing to an architecture.
- Keep microphone permission, mute state, connection state, and network failure handling explicit and testable.
- Do not request microphone permission on page load; permission should follow a clear user action.

## Development

See the repository-root `AGENTS.md` for the required development workflow, testing gates, and completion criteria.

## Verification status

The source has previously passed a JavaScript syntax compilation check. That does not prove browser behavior, WebRTC connectivity, audio quality, or iPhone Safari compatibility. Those must be tested in a real browser/device before being described as working.
