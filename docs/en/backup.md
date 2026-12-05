# Database backup and recovery

Code and podcast metadata are stored in GitHub. Operational data lives in Cloudflare D1. The backup workflow encrypts each SQL export with age before uploading it as a GitHub Actions artifact.

## Initial setup

1. Install age on a secure computer.
2. Generate an age key pair and obtain its public recipient.
3. Save the public recipient as the GitHub repository variable `BACKUP_AGE_RECIPIENT`.
4. Save `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` as GitHub Actions secrets, and set the database name in the `D1_DATABASE_NAME` repository variable.
5. Run the Backup D1 workflow manually or wait for its weekly schedule.

Only the encrypted `.sql.age` file is uploaded; the artifact expires after 7 days. Never put the age private identity in the repository or GitHub Actions. Keep it offline in a secure location. If the recipient variable is missing, the workflow deliberately fails rather than uploading a plaintext backup.

## Recovery

1. Download the encrypted artifact from a successful workflow run and extract its ZIP archive.
2. Decrypt `podcast-d1.sql.age` using your private age identity:

   ```bash
   age --decrypt --identity /path/to/your-age-identity.txt --output podcast-d1.sql podcast-d1.sql.age
   ```

3. Prefer creating a new, empty D1 database so existing destination data is not overwritten unexpectedly.
4. Update the database name and ID in `worker/wrangler.toml` to match the destination.
5. From the repository root, run:

   ```bash
   npx wrangler d1 execute podcast-platform-db --remote --config worker/wrangler.toml --file podcast-d1.sql --yes
   ```

6. Verify the tables, indexes, and essential data.
7. Test service health, the RSS feed, and an audio HEAD request.

A restore against an independent Cloudflare account and test database has not yet been operationally verified. Perform a restore drill before relying on backups.