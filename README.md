# Your Project's Title...
Your project's description...

## Environments
- Preview: https://michener-demo--aem-boilerplate--andrewmkhoury.aem.page/
- Live: https://michener-demo--aem-boilerplate--andrewmkhoury.aem.live/

## Search

`/search` uses Dan-style in-browser search for `/query-index.json`, with Pagefind as a non-blocking whole-page add-on. The Pagefind bundle is generated during publishing, not at query time:

```sh
npm run build:pagefind -- --source query-index.json --site dist --output dist/pagefind
```

Search startup is lazy: a blank page loads neither the Dan Worker index nor Pagefind runtime. Pagefind fetches at most 20 result records, in batches of four, and authoring is configured at ten records for Michener. Keep the static Pagefind directory on the same origin so CDN compression/caching apply; do not proxy or decompress WASM/chunks in JavaScript.

Production checks for search should verify: no provider/index request on an empty page; no request or render cancellation after query changes; <=20 result fragments with batches of four; fixed image dimensions; H2-or-lower result headings; zero horizontal overflow at 390, 560, 700, 960, and 1440px; and successful URL navigation. A secured `.aem.page` Lighthouse run may legitimately fail crawlability because of preview access, while Sidekick/footer console errors are outside the search block.

The `.github/workflows/pagefind-publish.yaml` workflow can build from a published HTTPS site. For a protected `.aem.page`/`.aem.live` origin, set the `PAGEFIND_SITE_TOKEN` repository secret. The workflow currently uploads `pagefind-dist` as an artifact; the site's EDS publishing pipeline must deploy that directory to `/pagefind/`.

## Documentation

Before using the aem-boilerplate, we recommend you to go through the documentation on https://www.aem.live/docs/ and more specifically:
1. [Developer Tutorial](https://www.aem.live/developer/tutorial)
2. [The Anatomy of a Project](https://www.aem.live/developer/anatomy-of-a-project)
3. [Web Performance](https://www.aem.live/developer/keeping-it-100)
4. [Markup, Sections, Blocks, and Auto Blocking](https://www.aem.live/developer/markup-sections-blocks)

## Installation

```sh
npm i
```

## Linting

```sh
npm run lint
```

## Local development

1. Create a new repository based on the `aem-boilerplate` template
1. Add the [AEM Code Sync GitHub App](https://github.com/apps/aem-code-sync) to the repository
1. Install the [AEM CLI](https://github.com/adobe/helix-cli): `npm install -g @adobe/aem-cli`
1. Start AEM Proxy: `aem up` (opens your browser at `http://localhost:3000`)
1. Open the `{repo}` directory in your favorite IDE and start coding :)
