# SOL Vercel compatibility test

This directory is an isolated hosting experiment. It does not modify the live SOL application.

The Vercel project should use this directory as its Root Directory. Its `vercel.json` configures:

- `Cross-Origin-Opener-Policy: same-origin`
- `Cross-Origin-Embedder-Policy: require-corp`

The test page checks, in the deployed browser:

- Secure context
- `crossOriginIsolated`
- `SharedArrayBuffer`
- Shared WebAssembly memory
- WebAssembly availability

Passing these checks confirms the browser environment supports the relevant shared-memory primitives. It does **not** by itself prove that Moonshine's multithreaded build loads or runs correctly. That requires a separate test using the exact package build and model assets, followed by an iPhone test.

Deploy this directory as a separate Vercel project, not as the production Abyssal Bar project.
