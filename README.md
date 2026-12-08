# Supervaize Documentation

This repository manages the content of the [Supervaize Documentation](https://doc.supervaize.com)

- Supervaizer Controller (Open Source)

- Supervaize Studio SaaS

- Integrations

## Local development

```bash
npm ci
npm run start   # fetches SDK docs, then Docusaurus dev server
npm run build   # fetches SDK docs, then production build (en + fr locales)
```

### Supervaizer SDK reference docs

English **SDK-generated** pages under `docs/supervaizer-controller/ref/` and `docs/supervaizer-controller/model_reference/` are **not** stored in git. They are copied from the public [supervaize/supervaizer](https://github.com/supervaize/supervaizer) repository at build time (`npm run fetch-sdk-docs`), which also runs automatically via `prebuild` and `prestart`.

Hand-written guides (`.mdx`), French translations (`i18n/fr/...`), and the short RFC stub at `docs/supervaizer-controller/rfc/` remain in this repo.

**Bump the pinned SDK version:** edit the single line in [`SUPERVAIZER_VERSION`](./SUPERVAIZER_VERSION) (for example `v2.0.1`), then run `npm run build` to verify. CI uses the same pin when deploying.
