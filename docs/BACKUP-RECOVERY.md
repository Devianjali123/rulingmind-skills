# Backup and recovery

## What to back up

| Item | Where | Notes |
|---|---|---|
| MySQL database | `DATABASE_NAME` | All content, enquiries, consent records, users and logs |
| Uploaded images | `UPLOAD_DIR` (default `storage/uploads`) | Not in Git. Must be on persistent storage |
| Secrets | Host secret store | `APP_ENCRYPTION_KEY` is needed to read MFA secrets. If it is lost, every admin must re-enrol MFA |
| Code | Git repository | `.env*` files are **not** in Git |

## Suggested schedule (confirm with the hosting provider)

- **Database**:
  - daily automated snapshots kept for 14–35 days;
  - point-in-time recovery (binary logs) if the provider offers it;
  - a weekly logical dump stored off-site, encrypted.
- **Uploads**: daily sync to object storage with versioning.
- **Monthly test**: restore into a staging environment and run the smoke test.

Backups contain personal data:

- encrypt them and restrict access;
- keep them no longer than the retention policy allows;
- remember that erased records remain in older backups until those backups expire. The privacy notice should say this.

## Manual logical backup

```bash
mysqldump --single-transaction --routines --triggers --set-gtid-purged=OFF \
  -h <host> -u <backup-user> -p rulingmind_skills | gzip > rulingmind_skills-$(date +%F).sql.gz
```

Use a dedicated read-only backup account (`SELECT, LOCK TABLES, SHOW VIEW, TRIGGER, EVENT`).

## Restore

1. Put the site into maintenance, or stop the app.
2. Create an empty database and restore it: `gunzip -c backup.sql.gz | mysql -u <admin> -p rulingmind_skills`
3. Restore the uploads folder from the same point in time.
4. Ensure the same `APP_ENCRYPTION_KEY` and `IP_HASH_SECRET` are configured.
5. Run `npm run db:status`, then `npm run db:migrate` if the code is newer than the backup.
6. Start the app, then:
   - check `/api/health`;
   - sign in to the admin;
   - run `npm run test:smoke` against staging.
7. Record the incident and recovery in the activity or incident log.

## Recovery objectives (to agree)

| Objective | Proposed |
|---|---|
| RPO (maximum data loss) | 24 h with daily snapshots; minutes with point-in-time recovery |
| RTO (time to restore) | 4 h |
