# Patchter Cloud

Patchter Cloud is the web control plane for autonomous GitHub pull-request
reviews. It receives GitHub webhooks, stores review state in Postgres, dispatches
isolated jobs to `TDSxJONEY/patchter-runner`, and exposes results in a
tenant-scoped dashboard.

## Architecture

```text
GitHub App webhook -> Patchter Cloud -> workflow_dispatch -> patchter-runner
       ^                    ^                 |                  |
       |                    |                 |                  v
       +-- signed callback-+                 +------ Patchter engine
```

The Cloud app owns the GitHub App private key. Cloud sends a job ID and expiry
to the workflow. The runner signs its single-use manifest request locally
and receives a short-lived GitHub installation token from Cloud.
Dashboard reads and mutations are authorized through the signed-in user's
installation membership.

## Prerequisites

- Node.js 24.x and npm 11.x
- A Neon PostgreSQL database with pooled and direct connection URLs
- A GitHub App installed on the repositories to review
- The `TDSxJONEY/patchter-runner` repository configured with Actions secrets
- A Vercel project or another Next.js 16-compatible deployment target

## 1. Create the GitHub App

Create or use a GitHub App with repository permissions for read-only metadata and
contents, pull requests read/write, issues read/write for comment commands, and
Actions read/write for workflow dispatch. Subscribe it to `Installation`, `Pull
request`, and `Issue comment` events, enable user authorization during
installation, and configure:

- OAuth callback: `https://YOUR_DOMAIN/api/auth/callback/github`
- Webhook URL: `https://YOUR_DOMAIN/api/webhooks/github`

Generate an App private key and record the App ID, OAuth client ID/secret, and
webhook secret. Install the App on the account or repositories to review. Users
must sign in with the same GitHub App OAuth client so installation discovery is
scoped to their account.

## 2. Configure environment variables

Copy `.env.example` to `.env.local` for local development. Never commit the
resulting file or a private key.

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Neon pooled runtime connection |
| `DIRECT_URL` | Neon direct connection for migrations |
| `AUTH_SECRET` | Auth.js session signing secret |
| `AUTH_GITHUB_ID` / `AUTH_GITHUB_SECRET` | GitHub App OAuth credentials |
| `GITHUB_APP_ID` / `GITHUB_APP_PRIVATE_KEY` | Server-side App identity |
| `GITHUB_WEBHOOK_SECRET` | Webhook signature verification |
| `APP_RUNNER_SECRET` | Shared HMAC secret with the runner repository |
| `ENCRYPTION_KEY` | 32-byte hex key for BYOK encryption |
| `RUNNER_REPO` / `RUNNER_WORKFLOW` | Runner repository and workflow file |
| `APP_BASE_URL` | Public Cloud URL |

Generate secrets with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))" # AUTH_SECRET
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"    # ENCRYPTION_KEY / runner secret
```

`PATCHER_BETA_NVIDIA_API_KEY` and `PATCHER_BETA_OPENROUTER_API_KEY` are
optional fallback keys. Per-installation BYOK keys entered in Settings are
encrypted at rest and take precedence.

## 3. Install and migrate

```bash
npm ci
npx prisma generate
npx prisma migrate deploy
npm run build
```

For local development:

```bash
npm run dev
```

Open `http://localhost:3000`, install the GitHub App, return to onboarding, and
press **I've connected — sync now**. The dashboard should then show selected
repositories.

## 4. Configure the runner

Install the same GitHub App on the repository named by `RUNNER_REPO`
(`owner/repository`). Give that installation Actions write access. Cloud
uses the runner installation to start workflows, even when the pull request
belongs to another account. Set `RUNNER_WORKFLOW` to `review.yml` and ensure
the workflow is enabled on `main`.

Deploy the runner that signs manifest requests locally before deploying Cloud.
Configure these Actions secrets in the runner repository.

| Secret | Value |
| --- | --- |
| `APP_BASE_URL` | Cloud URL without a trailing slash |
| `APP_RUNNER_SECRET` | Exactly the same value as Cloud |

The workflow installs the Patchter engine and GitHub Actions from immutable
commits. Review the SHA when upgrading the engine or workflow actions.

## 5. Verify the deployment

Keep Vercel Functions close to the database. The included `vercel.json`
selects Singapore (`sin1`) for Neon in `ap-southeast-1`. For other database
regions, update `regions` before deploying. Check the webhook duration in
GitHub after opening a PR. GitHub expects a response within 10 seconds.

```bash
npm audit --omit=dev
npm run lint
npx tsc --noEmit
npm test
npm run build
```

Then open a test pull request in an installed repository. Confirm that the
webhook creates one review, the runner completes it, the callback updates the
dashboard, and a repeated delivery does not duplicate the job.

The Playwright smoke suite runs against a local dev server by default. To run
against a deployed environment, set `E2E_BASE_URL`. The tenant-boundary test
also needs a seeded second-user storage state and a review ID owned by the first
user:

```bash
E2E_BASE_URL="https://YOUR_DOMAIN" \
E2E_USER_B_STATE="e2e/.auth/user-b.json" \
E2E_USER_A_REVIEW_ID="review-id-owned-by-user-a" \
npm run test:e2e
```

The cross-user test must be required in CI after the fixture setup; it is
intentionally skipped when those secrets are absent so local smoke tests do not
depend on production accounts.

For a disposable E2E database, seed the tenant fixtures before creating the two
authenticated Playwright storage states:

```bash
E2E_DATABASE_URL="postgresql://..." npm run e2e:seed
AUTH_SECRET="the same test secret used by the app" npm run e2e:auth
E2E_USER_B_STATE="e2e/.auth/user-b.json" npm run test:e2e
```

The seed creates user A's installation, repository, pull request, and review,
plus a separate user B installation. Set `E2E_USER_B_STATE` to user B's storage
state and `E2E_USER_A_REVIEW_ID=e2e-review-user-a`; the test must render the
not-found state for user B. The generated cookie states are ignored and must
never be committed.

## Security and operational notes

Only verified public repositories are supported. Sync excludes private,
internal and unknown repositories. Webhooks reject them before storing PR or
comment content. Dispatch, retry, manifest and callback processing recheck
current GitHub metadata. Failed verification stops work without releasing
keys or accepting a review result. Enabling a repository also requires a
current public check. Previously blocked repositories need explicit re-enabling.

The runner additionally checks visibility during review processing. Repository
visibility changes cannot recall information already sent to a model or make
a GitHub metadata check atomic with a later operation. Do not grant private
repository access to this deployment.

- Keep the App private key and encryption key in Cloud. Store the shared
  runner secret in Cloud and Actions secrets. Never put credentials in
  workflow inputs, repository files or browser code.
- Use the public runner for public test repositories only. Public workflows
  skip report uploads. The signed-in dashboard provides the saved trace.
- Keep `DATABASE_URL` pooled and `DIRECT_URL` direct; migrations need the latter.
- The free hosted tier is capped per installation. BYOK raises the configured
  cap but remains subject to repository and installation policy.
- Suspended or removed installations are blocked and historical reviews remain
  available to authorized users.
- Rotate encryption keys through a planned re-encryption migration; changing
  `ENCRYPTION_KEY` alone makes existing BYOK entries unreadable.

## Troubleshooting

**The dashboard redirects to onboarding:** the signed-in GitHub user has no
synchronized installation membership. Install the App and press **I've connected
— sync now**.

**Webhooks return 401:** verify `GITHUB_WEBHOOK_SECRET` and that the deployment
receives the raw request body unchanged.

**Reviews remain queued:** verify `RUNNER_REPO`, `RUNNER_WORKFLOW`,
`APP_BASE_URL`, both runner secrets, and that Actions are enabled.

**Migrations fail:** use the direct Neon URL in `DIRECT_URL`; do not run DDL
through the pooled runtime URL.

## Development commands

```bash
npm run dev       # local Next.js server
npm test          # Vitest suite
npm run lint      # ESLint
npx tsc --noEmit  # TypeScript check
npm run build     # production build
```
