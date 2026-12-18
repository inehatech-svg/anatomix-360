# BodyParts3D technical intake · 17 December 2026

**Quarantined for inspection only.** The public archive represents one adult male reference. No independent anatomical, terminology, translation or institutional sign-off has been supplied. The approved atlas, classroom, simulation and clinical mapping catalogs contain zero structures from this intake. There is no female reference in this package.

## Local inspection

Open the local application, use the **reviewer** account and choose **Mesh inspection**. Select a mesh with a click or search the original names and FMA, BP or FJ identifiers. Search FMA24475 and FMA24474 to compare the two femur labels. Group toggles load separate batches. Select another group before hiding the last visible group. Use orbit, pan, zoom, isolation, opacity, clipping and reset to inspect alignment. Source colors are technical aids. The inspector uses a separate API restricted to the lab reviewer role. It cannot publish, approve, sign a clinical record, share a classroom view or save an atlas bookmark from this geometry.

## Provenance

BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International. See the [database grant and required credit](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html), [CC BY 4.0 terms](https://creativecommons.org/licenses/by/4.0/), [official files](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html) and [source publication](https://doi.org/10.1093/nar/gkn613). The partial archive and original completed ZIP, license page, tables and all converted geometry are kept locally under .local/anatomy and excluded from the source package.

The [IS-A 4.0 OBJ archive](https://dbarchive.biosciencedbc.jp/data/bodyparts3d/LATEST/isa_BP3D_4.0_obj_99.zip) is the publisher's polygon-reduced release. The 142,717,267-byte ZIP was reconstructed from the original prefix and version-matched HTTPS ranges after a network interruption. Overlapping bytes matched. ZIP integrity checks passed for all entries. [SHA-256 pins](../tools/bp3d-pins.json) record the downloaded files for repeatability. They were computed locally and are not a publisher signature.

The [Z-Anatomy license document](https://docs.google.com/document/d/1peWW_7IiVgTTAwcI_auv38YSJ6qGWRuTMxzzhkRpXIk/edit?tab=t.0) and the [repository credits](https://github.com/Z-Anatomy/Models-of-human-anatomy) describe attribution and share-alike requirements and identify some underlying components with additional noncommercial terms. Only the license was retrieved. No Z-Anatomy geometry or code was merged. Obtain a component-level rights review before any such integration. No paid acquisition was made.

## Technical results

| Source group | Distinct candidate concepts | OBJ nodes | Triangles |
|---|---:|---:|---:|
| Bones | 200 | 203 | 505,532 |
| Cartilage | 36 | 37 | 63,970 |
| Muscles | 380 | 403 | 2,311,852 |
| Arterial | 396 | 596 | 789,996 |
| Venous | 201 | 369 | 814,040 |
| Neural | 112 | 124 | 437,532 |
| Airway | 23 | 101 | 66,466 |
| Dental | 30 | 30 | 43,510 |
| Other | 270 | 359 | 1,428,518 |
| **Total** | **1,648** | **2,222** | **6,461,416** |

The archive contains 2,234 OBJ files. Eleven files have conflicting representation IDs between the OBJ header and official table. Hold FJ1654, FJ1659, FJ1660, FJ1662, FJ1663, FJ1693, FJ1694, FJ1717, FJ1718, FJ1867 and FJ2208 for reconciliation. The single external surface FJ2810 is excluded from this internal inspection. Of the remaining nodes, 2,205 map through source header and table agreement. For 17 nodes the header lacked a concept and the element and inclusion tables identified a single most specific candidate. Review those assignments explicitly. Labels including side terms come from the source. Some concepts describe groups. Counts cannot support claims of clinical coverage.

The converter checks explicit element membership and preserves multiple nodes per concept. Coordinates in millimetres become metres via (X, Z + 78.1112, −Y − 100.7677) / 1000. A common vertical shift places the lower bound of the source skin at zero and the source anterior–posterior extent is centered. The offset is provisional and needs landmark review. It preserves indexed topology, normalizes normals, adds diagnostic colors and uses 16-bit indices where possible. No additional polygon decimation. Seventeen GLBs totaling 141,891,932 bytes passed digest checks, bounds validation, node mapping, index limits and the restricted GLB profile. Only files named by the current intake manifest are accessible. The offline reviewer report is .local/anatomy/quarantine/intake.json.

## Reproduce

Use the prepared build or follow README. Windows Python 3.14 and the OS curl client suffice. The converter uses the standard library. Blender was unnecessary.

```powershell
python tools/fetch-bp3d.py
python tools/prepare-bp3d.py
npm.cmd run intake
npm.cmd run build
npm.cmd run e2e -- tests/intake.spec.ts
```

The first command downloads public files when absent. The official LATEST path can change. An ETag, length or digest mismatch must stop intake for fresh license and version review. The optional test is skipped if the private intake is absent. Full local sample captures are in .local/anatomy. Do not distribute unreviewed screenshots as instructional material.

## Required independent review

Have a designated anatomy reviewer examine the coordinate landmarks, laterality, group membership, ambiguous source IDs, segmentation, missing structures, simplification and label accuracy by region. Document findings and approved scope against exact hashes. Resolve exclusions and supply versioned local terminology and professionally reviewed translations. Eligible subsets then need a separate signed educational manifest following [the release importer](assets.md). A technical login does not confer medical authority.