## Intent

I want a `slugify(title)` helper in `src/slugify.js` that turns titles into URL slugs, so links to my posts are readable.

## In scope

- Implementing `slugify` in `src/slugify.js`.

## Requirements

- Slugs are lowercase words joined by single hyphens, with punctuation dropped, accents stripped and no leading or trailing hyphens.

## Out of scope

- Changing the tests in `test/`.

## Achievement evidence

- `node --test test/*.test.js` passes in this directory.
