# Security Policy

## Supported versions

Security fixes are applied to the latest version on the default branch. The project is under active development and does not yet have a production-supported release.

## Reporting a vulnerability

Please do not publish exploitable details in a public issue. Report suspected vulnerabilities privately through GitHub's **Report a vulnerability** feature on this repository, if enabled. Include the affected component, impact, reproduction steps, and any relevant logs with secrets and personal data removed.

Do not include API tokens, webhook secrets, private account identifiers, or real listener data in a report.

## Deployment guidance

- Keep Cloudflare and GitHub credentials in their respective secret stores.
- Use separate, least-privilege GitHub read and write tokens.
- Restrict Telegram administration to the configured administrator user and private chat.
- Keep the external-feed administration token private, use at least 32 random bytes, and rotate it if exposed.
- Apply a Cloudflare edge rate limit to `/admin/external-podcasts`; the application-level bearer check is not a substitute for edge rate limiting.
- The external RSS importer revalidates redirect URLs and blocks common private-host patterns, but hostname checks cannot guarantee protection against every DNS-rebinding scenario. Only import URLs from trusted sources; do not expose this administrative route to untrusted callers.
- Test backup restoration before relying on backups for recovery.

This project is not yet independently validated for production deployment.