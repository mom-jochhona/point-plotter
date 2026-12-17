# Point Plotter

A lightweight, offline-first progressive web app (PWA) for collecting GPS points during field surveys and exporting them for later plotting over aerial imagery.

## MVP-0 scope

- Start a point-collection session.
- Capture one GPS location only when the user explicitly selects **Add Point**.
- Review, rename, and delete individual points.
- Keep collected data locally on the device.
- Export point names and coordinates as CSV and JSON.
- Export an SVG showing the points in their relative positions and displaying their names, without connecting lines.

Point names default to `P1`, `P2`, and so on. Renaming the latest point changes the name sequence for the next point; renaming an older point does not. If the latest point is deleted, the previous remaining point becomes the latest point and determines the naming sequence for the next point.

## Out of scope

MVP-0 does not include continuous or background GPS tracking, distance-based automatic capture, paths or polygons, aerial imagery integration, plant metadata, accounts, cloud sync, or collaboration.

## Technology

- Vanilla JavaScript with ES modules
- Vite for local development and production builds
- HTML and CSS
- IndexedDB for local persistence
- Browser Geolocation API for explicit point capture
- Vitest for unit and integration tests
- Playwright for end-to-end tests (to be introduced later)

## Requirements

- Node.js `^20.19.0 || >=22.12.0`
- npm

## Development

Install dependencies:

```sh
npm install
```

Start the development server:

```sh
npm run dev
```

Create a production build:

```sh
npm run build
```

Preview the production build:

```sh
npm run preview
```

Run tests:

```sh
npm test
```

Run tests in watch mode:

```sh
npm run test:watch
```

## Project structure

```text
point-plotter/
├── lib/
│   └── main.js
├── index.html
├── manifest.json
├── package.json
├── README.md
└── styles.css
```

Feature modules and their co-located `*.test.js` files will be introduced incrementally.

## Development workflow

Work is organized into focused branches:

1. `setup/init` — project structure and tooling.
2. `test/specs` — MVP-0 test specifications only; no feature implementation.
3. `feature/<name>` — implement each feature using test-driven development.

For each feature: write or update the tests, implement the minimum required code, run the tests, and refactor. Production feature work begins only after the MVP-0 test specifications have been reviewed and approved.
