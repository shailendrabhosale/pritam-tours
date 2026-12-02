# Phase 0 — what's left to do by hand

Most of Phase 0 was read through the Hostinger API on 2026-12-02 (see [ENVIRONMENT.md](ENVIRONMENT.md)). The API has no FTP, SSH or plan-limit endpoints for this plan, can't delete files, and database creation needs passwords, which Claude never types (DECISIONS P5). These steps stay with you in hPanel. Menu names can move between hPanel versions; use hPanel's search box if one isn't where this says.

**Never paste** passwords (DB, FTP, email, hPanel) or full IP addresses into the chat. Everything here happens **on the Hostinger server, in hPanel**, never in the local project folder.

## 1 · Remove the files the GitHub import published — ✅ done 2026-12-02 (verified: `public_html` empty, URLs 404)

## 2 · Databases (E13–E18)

hPanel → **Databases → Management** (Hostinger adds the `u606956177_` prefix):
1. Create the **prod** DB and its own user, for example `pt_prod` / `pt_prod`. Use a generated password and keep it only in your password manager.
2. Create the **staging** DB and its own user, for example `pt_staging` / `pt_staging`, with a different password.
3. Note the **DB host** shown (observed: `srv1117.hstgr.io`, not `localhost`), and whether hPanel shows a limit on the number of databases.
4. Open **phpMyAdmin** for the **staging** DB → **SQL** tab → run `SELECT VERSION();`.
5. Staging only: **Import** → `db/migrations/001_init.sql` from this repo (`D:\SHAILU\Projects\pritam-tours\.claude\worktrees\pritam-tours-analysis-b6a81b\db\migrations\001_init.sql`) → **Go**. Then run `SHOW TABLES;` and `SELECT version FROM schema_migrations;`. Expected: `enquiries`, `rate_limits`, `schema_migrations`, and version `001`.
6. Don't import into prod yet (Phase 6).

Once the DBs exist, Claude confirms the names, users and assignment through the API. The passwords stay with you.

## 3 · FTP (E19–E21)

hPanel → **Files → FTP Accounts**: number of accounts allowed, FTP host, port, username format (**no password**), whether FTPS / FTP over TLS is mentioned, and the folder the FTP root maps to.

## 4 · Plan limits and features (E1, E3, E11–E14, E25, E26)

From the plan's overview or resource-usage page, and the Advanced section:
- Plan expiry date
- SSH access: available or not
- PHP workers, storage, inodes, number of databases, max DB user connections, number of subdomains
- **Password Protect Directories**: available or not

(The cron PHP path, E24, is measured by Claude with a temporary cron job instead.)

## 5 · Email (E28, optional)

The mailbox is a **free trial that ends 2027-01-01** (E27). Only if you plan to keep it: hPanel → **Emails** → the SMTP host, port and encryption. Don't create the mailbox yet. Whether to pay for it is OPEN_QUESTIONS Q2.

## 6 · Diag file (optional)

Only needed for E4, E7 and E31 (web-server facts that the API and the cron probe can't see). Skip it unless you want those now; otherwise Phase 3 checks them on staging with `health.php`. If you do it: upload `.local/diag-ae4d87a7c5ac4099.php` (gitignored) to `public_html`, open `https://pritamtours.in/diag-ae4d87a7c5ac4099.php`, copy the output, **delete the file at once**, and tell Claude so it can check the URL no longer shows it.

---

## Paste-back template

```
2    prod DB/user: …   staging DB/user: …   DB host: …   DB limit shown: …
     SELECT VERSION(): …
     SHOW TABLES: …   schema_migrations: …
3    FTP accounts allowed: … · host: … · port: … · FTPS mentioned: … · root maps to: …
4    plan expiry: … · SSH: … · PHP workers: … · storage/inodes: … · max DB connections: … · subdomains: … · password-protect directories: …
5    (optional) SMTP host/port/encryption: …
6    (optional) diag output + deleted at (IST): …
```
