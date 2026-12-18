# ANATOMIX 360

**A bilingual lab for 3D anatomy inspection, classroom exercises and fictional charting.**

[Quick start](#quick-start) · [View the 3D models](#view-the-3d-models) · [Screenshots](#screenshots) · [Lab accounts](#lab-accounts) · [Private LAN](#private-lan) · [Image credits](#image-credits-and-references)

ANATOMIX 360 runs on a local computer and supports English and right-to-left Urdu. Reviewers can inspect individual meshes, instructors can run a shared lesson, and learners can practice documenting a fictional encounter. The app stores lab data on the host.

> [!IMPORTANT]
> Use fictional information only. This engineering build has no approved teaching atlas or clinical content. Live care, triage rules, external AI, hospital integrations and medical devices are disabled.

[![Reviewer workspace showing a 3D skeleton, nine source groups, and a searchable list of BodyParts3D identifiers](docs/mesh-inspection.png)](docs/mesh-inspection.png)

*Mesh inspection with the optional BodyParts3D bones group loaded. This preview shows the software controls for unreviewed geometry. [Image credit and conversion details](#image-credits-and-references).*

## Quick start

Install **Git** and **Node.js 24** with npm. The tested versions are Node.js 24.19 and npm 11.17. Use a WebGL 2 browser for 3D inspection.

```sh
git clone https://github.com/inehatech-svg/anatomix-360.git
cd anatomix-360
npm ci
npm run build
npm start
```

In Windows PowerShell, use `npm.cmd` in place of `npm` if script execution is restricted.

1. Open [the local app](http://127.0.0.1:4173). The first start creates an embedded PostgreSQL database and unique passwords.
2. On the host, open `.local/lab/accounts.json`. For the entry `lab/reviewer`, enter **reviewer** as the username and use its value as the initial password. Leave **Default role** selected.
3. To see the skeleton above, follow [View the 3D models](#view-the-3d-models). For a lesson, sign in as `instructor` and open **Classroom**.

Keep `.local/` private. The accounts file holds initial passwords only. After a password change, use the new password. See [account administration and recovery](docs/accounts.md).

## View the 3D models

**Why is Anatomy atlas empty?** The atlas and Library require institutionally approved material. A fresh clone includes the import tools and source checksums. The raw models download separately and appear only in the reviewer's **Mesh inspection** workspace.

To reproduce the preview on Windows, use Python 3.14 and `curl.exe`. Run these commands from the project folder in a second PowerShell window.

```powershell
python tools/fetch-bp3d.py
python tools/prepare-bp3d.py
npm.cmd run intake
```

Refresh the app and open **Mesh inspection → Male · BodyParts3D 4.0**. Enable **Bones**, search for `FMA24475`, then select the result. Drag to rotate, right-drag to pan and scroll to zoom. Try isolating the selection or changing a group's opacity.

<details>
<summary><strong>Optional female regional reference from the Human Reference Atlas</strong></summary>

```powershell
python -B tools/prepare-hra.py --fetch
npm.cmd run intake -- --hra
```

Choose **Mesh inspection → Female · HRA (partial)**. Search for `UBERON:0002015` to compare two source entries for the kidney capsule. The import covers selected pelvic and urinary structures only.

</details>

| Reference | Local inspection coverage | Source and limitations |
| --- | --- | --- |
| BodyParts3D IS-A 4.0 | 2,222 mesh nodes across 9 groups, representing 1,648 candidate concepts | [Import report and exclusions](docs/bodyparts3d.md) |
| HuBMAP Human Reference Atlas | 120 selectable meshes across 7 regional groups | [Package versions and DOIs](docs/hra.md) |

If a download fails its version or checksum check, review the source report before changing any pins. Neither import adds material to the teaching atlas.

## Screenshots

Select any preview to open it at full size. The screenshots use local test accounts and fictional records.

| Student workspace | Classroom |
| :---: | :---: |
| [![Student workspace with four activity cards](docs/workspace.png)](docs/workspace.png) | [![Lesson with a submitted answer and a simulated case](docs/lesson.png)](docs/lesson.png) |
| Choose an activity from the student dashboard. | Follow a lesson, submit an answer and start a simulation. |

| Urdu interface | Charting sandbox |
| :---: | :---: |
| [![Right-to-left Urdu workspace on a tablet](docs/urdu.png)](docs/urdu.png) | [![Fictional visit showing manual observation entry and the event timeline](docs/chart.png)](docs/chart.png) |
| Switch languages from the header. | Record a fictional observation and check its history. |

Additional screenshots include [Sign-in](docs/login.png) · [Super Admin directory](docs/accounts.png) · [Atlas before approval](docs/atlas.png)

## Lab accounts

Use separate browser profiles to try two roles at once. The names below identify the default accounts on a new installation.

| Username | Exercise |
| --- | --- |
| `reviewer` | Inspect imported 3D models and independently review draft content. |
| `instructor` | Schedule a lesson, assign learners, publish updates and grade answers. |
| `student`, `student2` | Join an assigned lesson using its code and submit an answer. |
| `reception` | Register a fictional visit and assign it without access to chart details. |
| `doctor`, `doctor2` | Assess and sign a fictional encounter or check assignment restrictions. |
| `nurse` | Record observations and request a doctor's review. |
| `admin` | Open **Super Admin** to manage users, departments, roles and sessions. |
| `platform` | Inspect the asset inventory and diagnostics. |
| `auditor` | Review the audit events available to the account. |

For a first charting exercise, assign `doctor` as attending. If a new observation arrives while the visit awaits review, request review again before signing. Sandbox signatures have no clinical or legal authority.

## Private LAN

On a trusted Windows private network, complete the local build on the host. Double-click **Start ANATOMIX LAN.cmd** or run `npm.cmd run lan`. Open the printed HTTPS address on the second computer, including port `8443`. Compare the full SHA-256 certificate fingerprint with the host before signing in. Stop if it differs.

Keep the host awake. Double-click **Stop ANATOMIX LAN.cmd** or run `npm.cmd run lan:stop` to end sharing. See [network setup and troubleshooting](docs/deployment.md#private-lan).

## Development

The React 19 interface uses TypeScript, Vite and Three.js. Fastify serves the built client and API. PGlite runs PostgreSQL on the host. Run one API process per data directory. Stop it with Ctrl+C before backing up. Rebuild and restart after UI changes.

| Command | Purpose |
| --- | --- |
| `npm run track` | Rebuild the requirements tracker from the specification. |
| `npm run assets` | Check asset manifests and refresh the inventory. |
| `npm run schema` | Regenerate the API schema and TypeScript declarations. |
| `npm run verify` | Run lint, strict type checks, Node tests, a production build and browser tests. |
| `node tools/release-check.mjs` | Check for known lab passwords, private key markers and missing requirement IDs. |

Browser tests use local Chrome and a separate `.local/test` database. The [GitHub Actions workflow](.github/workflows/verify.yml) uses Playwright Chromium. Model-specific browser tests skip when their local files are absent. The app reads configuration from the shell environment. See [the example settings](.env.example).

### Engineering guides

- [Architecture](docs/architecture.md) · [Data model](docs/data-model.md) · [API guide](docs/api.md) · [OpenAPI](docs/openapi.json)
- [Specification](ANATOMIX_360_MASTER_BUILD_SPEC.md) · [Requirements](docs/requirement-tracker.md) · [Test evidence](docs/test-evidence.md) · [Release status](docs/release-status.md)
- [Asset inventory](docs/asset-inventory.md) · [Content review](docs/assets.md) · [Integration status](docs/integrations.md)
- [Privacy and security](docs/privacy-and-security.md) · [Clinical hazards](docs/clinical-hazard-log.md) · [Validation plan](docs/clinical-validation-plan.md) · [Operations](docs/deployment.md)

## Image credits and references

The [3D inspection screenshot](docs/mesh-inspection.png) renders geometry from the [BodyParts3D archive](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html). The converter indexes the meshes as GLB, converts millimetres to metres, reorients coordinates, normalizes surface normals and applies diagnostic colors.

> BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International

[Database license](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) · [Original publication](https://doi.org/10.1093/nar/gkn613)

The optional female reference comes from Kristen Browne and Heidi Schlehlein, HuBMAP Human Reference Atlas (2024), with credit to the National Library of Medicine Visible Human Dataset. See the [3D Reference Library](https://humanatlas.io/3d-reference-library), [source terms](https://github.com/hubmapconsortium/hra-kg#readme) and [individual citations](docs/hra.md).

The remaining images are captures of ANATOMIX 360. The dataset licenses apply to their respective source materials. This repository does not specify a software license.
