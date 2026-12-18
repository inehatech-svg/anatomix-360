# Operating guide

## Local operation

Start from the project root as described in README. The default server binds only to loopback. LAN sharing is a separate opt-in step. The lab and test databases must have different directories. The server will refuse production mode and an explicit clinical activation request. Disabling a flag is never sufficient for release.

Keep the machine account private. The lab account file contains generated development passwords. Do not share the workspace wholesale, archive .local with the source, or use these passwords elsewhere. Restrict the folder to the authorized operator. Expiry is two hours. Sign out before changing accounts. API logging is minimal. The auditor can inspect the latest events without reading the clinical chart.

## Private LAN

1. Use a trusted network classified as Private by Windows. Install the README prerequisites and OpenSSL 3, supplied by Git for Windows on the prepared host. Keep the host awake. Use only synthetic data and separate accounts for each user.
2. Double-click **Start ANATOMIX LAN.cmd** once or run `npm.cmd run lan` from the project root. For multiple interfaces use `npm.cmd run lan -- <host-IPv4>`. The launcher uses the running loopback app on port 4173 or starts it if absent. Start only one copy per data directory.
3. Open the printed HTTPS URL including port 8443 on another computer connected to the same subnet. On this workstation the initial background launch wrote the URL and SHA-256 certificate fingerprint to `.local/lan-server.log`. If the browser shows a self-signed certificate warning, compare the full SHA-256 certificate fingerprint with the host before accepting a site exception. Stop if the fingerprints differ. Managed browsers may require a trusted server certificate from the local administrator. Never share the server.key file.
4. Sign in with an existing lab account. The reviewer workspace includes Mesh inspection. The app, login limits, accounts, audit, data and assets are shared with the local host. The client only needs a browser with WebGL2 for 3D.
5. Double-click **Stop ANATOMIX LAN.cmd** or run `npm.cmd run lan:stop`. An independently started loopback server stays running. If the LAN launcher started the lab itself it closes that lab too. Restart manually after a reboot or address change and use the address printed on the new launch.

The LAN listener binds one private IPv4 address, limits peers to that subnet, validates Host and Origin, and adds Secure to session cookies. The launcher checks for interface changes every second and rechecks the Windows Private profile every minute. It keeps the certificate and private key under `.local/lan/<IP>`. To renew after one year stop sharing and move the certificate and key together to protected storage, then start the launcher and recheck the new fingerprint. No cloud relay, router port forwarding or public deployment is required. For timeouts check the host address, Wi-Fi client isolation and any firewall policy for inbound TCP 8443 from the local subnet. Keep port 4173 on loopback.

## Encrypted local backup drill

1. Stop every process using .local/lab/pg. Keep the backup key separate from the host data and source. Have an authorized operator provision LAB_BACKUP_KEY_HEX as 64 random hexadecimal characters through a protected environment.
2. Run `node tools/backup.ts backup`. The offline utility creates a new .local/lab-TIMESTAMP.enc using authenticated encryption. Protect the account file independently. The database backup excludes external assets, key material and this password file.
3. Run `node tools/backup.ts verify .local/lab-TIMESTAMP.enc` with the actual filename. It authenticates and restores to memory, clears restored sessions and checks the migration version. No existing database is overwritten. The test suite also checks tamper rejection. No live restoration tool is authorized by this drill.
4. Before any institutional release approve key recovery, retention, off-site isolation, restore roles, RPO/RTO and a staging disaster-recovery exercise. For rollback preserve logs and the affected database, restore into a fresh isolated cluster, verify schema and records, invalidate sessions, reconcile queued writes, then authorize traffic cutover. Never perform destructive downgrade against the active store.

## Future deployment proposal

Use separate development, synthetic staging and controlled production environments. Host only an approved web bundle on Firebase Hosting or an approved equivalent, with a same-origin API gateway. Replace the single-process lab store with a managed PostgreSQL service, least-privilege roles, private networking, TLS and protected keys before any multi-instance backend. Replace synthetic identity with verified institutional identity, MFA, authoritative membership and clinical credentials. Add independent append-only audit storage, redacted monitoring, consent workflows and data lifecycle enforcement. Protect private asset delivery with entitlement checks. Keep the development lab off public networks.

Pin releases by code digest, package lock, migrations, sources, protocol, prompts and asset signatures. Before each release run CI and clinical validation, record exceptions and obtain all sign-offs. On an incident stop affected capabilities, notify designated institutional leads via approved channels, revoke keys and affected grants, preserve audit evidence, follow established continuity procedures and restore the last authorized version in staging first. Revalidate with the relevant owners before resuming.

## Cost and performance

No cloud resources or model calls were provisioned. The learner atlas has no approved models. Loading all private review batches transfers about 142 MB locally. Switching source groups reloads the active batches. The configured default file cap is 40 MiB. No pricing is available for a selected commercial supplier, managed hosting, reviewer effort, backup storage, egress or AI inference. Obtain separate quotes and set budgets before commissioning. Benchmark orbit, p95 latency, layer reaction, room convergence, cold start, memory and load on representative hardware and networks with the approved packages. Local synthetic test timings cannot establish these targets.
