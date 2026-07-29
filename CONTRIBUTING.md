# Contributing to SlashText

Thanks for your interest! SlashText is open source and welcomes issues and pull
requests.

## Non-negotiable principles

SlashText is **local-only and private by architecture**. Contributions must not
introduce:

- a backend server, user accounts, or cloud sync of snippet content;
- telemetry, analytics, pixels, crash uploads, or remote logging;
- remote code, CDN assets, `eval`/`new Function`, or dynamic URL imports;
- new permissions beyond what a feature strictly needs;
- anything that weakens sensitive-field blocking.

If a feature can't be done locally, it's out of scope.

## Getting started

```bash
pnpm install
pnpm dev            # develop with HMR
```

## Before you open a PR

Please make sure the following all pass:

```bash
pnpm lint
pnpm compile
pnpm test
pnpm build
```

For changes that touch insertion or the launcher, also run the end-to-end tests:

```bash
pnpm build && pnpm test:e2e
```

## Guidelines

- Keep domain logic (`src/domain`) framework-independent and unit-tested.
- Keep insertion adapters (`src/insertion`) separate from UI code.
- Prefer explicit repository methods and immutable updates; never mutate stored
  objects in place.
- Validate all persisted data and messages with Zod.
- Add or update tests for any behaviour you change.
- Use clear, semantic commit messages.
- Update `CHANGELOG.md` and, if relevant, `docs/COMPATIBILITY.md`.

## Reporting security issues

See [SECURITY.md](./SECURITY.md). Please do not file public issues for
vulnerabilities.
