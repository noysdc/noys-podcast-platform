# Install on your own hosting

This is an initial guide. A clean installation must be tested on GitHub and Cloudflare accounts unrelated to the original development environment before public release.

## Prerequisites

- A GitHub account and repository for code and podcast content
- A Cloudflare account with Workers and D1 access
- A Node.js version supported by Wrangler
- A Telegram bot, only if you enable Telegram administration

## High-level setup

1. Fork the repository or create an independent copy in your GitHub account.
2. Copy `podcasts/sample` for your show and complete its `show.json`.
3. Create a D1 database and put its ID in `worker/wrangler.toml`.
4. Replace sample owner, repository, podcast slug, and public Worker origin values.
5. Apply SQL migrations to D1 in numerical order.
6. Configure required tokens as Worker secrets. Never commit credentials.
7. Run the tests, then deploy the Worker.

## Warning

This guide has not yet been validated through a clean independent installation. Do not use the project for a production podcast until installation, recovery, security, and audio delivery tests are complete.