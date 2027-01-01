# Branble React administration

Laravel in `apps/backend-php` owns authentication, named routes, Inertia responses and the database. React resolves administration pages by Inertia name, including content, media, identity, settings, themes, extensions, marketplace, AI and both builders. See the [feature inventory](../../docs/REACT-FEATURE-PARITY.md) for test coverage and open checks.

Run `npm ci`, `npm run typecheck`, `npm test` and `npm run build` in this directory. The master build writes to the Laravel public build-react directory.

Screen state in `resources/js/model.tsx` uses MobX observables scoped to React mounts. Use React components and Radix controls for view code. Keep transport, document serialization and domain types in admin-core. Changes to shared contracts require tests in both applications.

See the [integration guide](../../docs/ADMIN-FRONTENDS.md) for the shared Laravel environment, tested commands, HTTPS development servers and production manifests. The React entry uses its own notification components and the framework-independent code in `packages/admin-core`.

The user menu stores developer mode per account. Laravel permissions still control access. The Dashboard's `homepage_builder_id` currently identifies the latest updated builder page. The edit link uses that description to avoid implying a configured homepage.

## Browser verification

Use the [functional checks](../../docs/ADMIN-FRONTENDS.md#repeatable-functional-checks) for public SEO, permissions, uploads and cross-adapter document tests. The builder warns when a document references a widget outside the loaded catalogue. Keep extension data intact and restore the required package before saving if validation blocks the operation.
