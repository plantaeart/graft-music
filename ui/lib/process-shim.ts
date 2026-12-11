// Strudel's packages read `process.env.NODE_ENV` while loading; the browser has no `process`. Must be imported first.
(globalThis as { process?: unknown }).process ??= { env: { NODE_ENV: 'production' } };
