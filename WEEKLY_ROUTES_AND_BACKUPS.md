# Weekly outlet routes and daily backups

## Routes

Run migration 017_weekly_outlet_routes.sql once on the Eedgewforce PostgreSQL database (or run the complete regenerated installer). Rebuild and restart the Node application. No customer rows are copied or deleted.

Open **Weekly outlet routes** in the sidebar. Sales agents see only their assigned active customers. Admin, Super Admin, IT Admin, CEO and CTO can select an agent, choose a week, add/remove stops and move them up/down, then publish. Publishing is revision-checked so two administrators cannot silently overwrite each other.

Automatic routes use valid customer latitude/longitude. Each Monday–Saturday has at most 25 unique outlets, with a 5 km maximum straight-line gap for automatic ordering. Fewer eligible nearby outlets produce shorter days; excess and invalid-GPS outlets are listed for attention. This is a proximity heuristic, not road routing or a guarantee of the shortest journey. Published plans retain their order; newly registered outlets enter the unplanned list for admin placement. Unpublished automatic plans include new assigned customers on reload. Reassigned/inactive customers disappear from an agent's plan.

The weekly screen is additive; existing visit check-in, attendance, geofences and historical route manifests continue to use their existing records. Register a customer with actual GPS using Customer Directory or sales customer registration; store requests still require supervisor review.

## Separate encrypted daily archive to Hostinger

### Verified WhoGoHost deployment — 3 December 2026

Weekly outlet routes are deployed at https://eedgewforce.com.ng/weekly-outlet-routes/ using the existing internal MySQL database. The existing app retains its assets and now has a link to the new page. Production health and authenticated admin route reads passed; a staff edit attempt was rejected. Staff and customer record counts were unchanged.

A private database dump and runtime rollback copy were created outside the public website directory. This is a one-time deployment backup, not evidence of daily transfers.

The live primary activity service was upgraded to 3,600 seconds, including its elapsed-time comparison and policy responses, with a private rollback copy. The route portal keeps activity heartbeats running and requires an explanation in its activity dialog. This deployment preserves the original compiled main interface; it does not assert that every legacy screen's wording or dismissal controls changed.

The optional addon uses client/route-portal (build with npm run build:route-portal), deploy/mysql-outlet-routes.sql and deploy/install-route-portal.mjs. The reviewed source hashes in the deployment artifact protect against overwriting live code that changed after inspection. A production installer must always be prepared against that site's current source. The generic repository installer does not include a site-specific hash manifest.

Hostinger's edgewforce.com.ng remains on Supabase project kfvtgqigidgazmbfsfuc. Installing the additive PostgreSQL migration requires an owner account with project access. Daily remote backup transfers remain pending Hostinger SSH/key configuration and a verified transfer/restore test.

The script deploy/daily-hostinger-backup.mjs creates a database dump plus optional upload files, encrypts the archive, hashes it, and uploads it over SFTP with host-key verification. It does not change Hostinger's application database. It refuses overlapping runs and leaves no public HTTP backup endpoint.

Configure private environment variables on WhoGoHost:

- BACKUP_ENGINE: postgres or mysql, matching the actual database.
- PostgreSQL: PGSERVICE, PGSERVICEFILE and PGPASSFILE (private connection files; never commit credentials).
- MySQL: BACKUP_MYSQL_DEFAULTS (mode 600 credentials file), MYSQL_DATABASE.
- BACKUP_TARGET_HOST, BACKUP_TARGET_USER, BACKUP_SSH_PORT.
- BACKUP_TARGET_DIR: a private Hostinger directory outside public_html, created in advance.
- BACKUP_SSH_KEY: dedicated existing private key path (mode 600).
- BACKUP_KNOWN_HOSTS: server fingerprint verified against Hostinger's own panel.
- BACKUP_ENCRYPTION_KEY: unique secret of at least 32 characters, stored separately for recovery.
- BACKUP_LOCK_FILE: absolute path in a private writable directory.
- BACKUP_UPLOADS_DIR: optional full path of the existing uploads directory.
- BACKUP_SOURCE_NAME: optional descriptive name.

Before enabling cron: run node deploy/daily-hostinger-backup.mjs --check, run one actual transfer, verify its checksum on Hostinger, and restore it into a separate temporary database. PostgreSQL service must point to a direct database connection supporting pg_dump. The source host must have pg_dump/mysqldump, tar, openssl and sftp installed. Backups are not configured or proven until that transfer and restore succeed.

Schedule daily at 02:00 Africa/Lagos after confirming cron's timezone. On a UTC server this is 01:00 UTC. Load the private environment file in the cron command and append output to a private log. Monitor the log and alert on nonzero exit or a missing daily archive. Choose retention with the owner; this script never deletes remote backups.

Recovery: verify sha256sum first; decrypt with openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 and the separately stored key; extract into a private directory; inspect manifest.json; restore into a NEW database with pg_restore or mysql. Validate staff/outlet/visit counts and sample records before any production recovery.
