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
- Keep the external-feed administration token private and rotate it if exposed.
- Test backup restoration before relying on backups for recovery.

This project is not yet independently validated for production deployment.