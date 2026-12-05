# Database backup and recovery

Code and podcast metadata are stored in GitHub; operational data lives in Cloudflare D1. The backup workflow encrypts each SQL export with **age** before uploading it.

## Initial setup

1. Install age on a secure computer.
2. Generate an age key pair and obtain its public recipient.
3. Save the public recipient as the GitHub repository variable `BACKUP_AGE_RECIPIENT`.
4. Set the database name in the `D1_DATABASE_NAME` repository variable.
5. Save `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` as GitHub Actions secrets.
6. Run **Backup D1 database** manually or wait for its weekly schedule.

Only the encrypted `.sql.age` file is uploaded, and the artifact expires after 7 days. If the recipient variable is missing, the workflow stops rather than uploading a plaintext backup. Never put the age private identity in the repository or GitHub; keep it offline in a secure location.

## Recovery

1. Download the artifact from a successful workflow run and extract its ZIP archive.
2. Decrypt the file using your private age identity:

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

**Important:** A restore against an independent Cloudflare account and test database has not yet been operationally verified. Perform a restore drill before relying on backups.
