# Female regional mesh inspection · 18 December 2026

Sign in to the local app as **reviewer** and choose **Mesh inspection → Female · HRA (partial)**. This reference covers selected pelvic and urinary structures only. It has zero institutional approvals. The teaching atlas and clinical workflows have no access to these files.

Select a mesh directly or search for `UBERON:0002015` to inspect both kidney capsule entries. Use the source node ID to distinguish repeated labels. Switch individual groups, adjust opacity, isolate a selection or inspect a cutaway. Switching references clears the prior search, group selection, camera, cut, isolation and hidden items. BodyParts3D and HRA have different coordinate frames and no approved correspondence.

## Provenance

Kristen Browne and Heidi Schlehlein, HuBMAP Human Reference Atlas, 2024. The authors credit the National Library of Medicine Visible Human Dataset. See the [3D Reference Library](https://humanatlas.io/3d-reference-library), [HRA source and licensing statement](https://github.com/hubmapconsortium/hra-kg#readme) and [CC BY 4.0 terms](https://creativecommons.org/licenses/by/4.0/). Each package metadata file lists CC BY 4.0. The inspection screen links the original DOIs, credits and changes. The [source pins](../tools/hra-pins.json) record the repository revision, versions, DOIs, raw manifest hashes, individual file hashes and expected converted report digest. These checks establish reproducibility only.

| Source package and version | Selectable meshes | Triangles |
|---|---:|---:|
| Uterine tubes [left](https://doi.org/10.48539/HBM529.KBQT.896) and [right](https://doi.org/10.48539/HBM952.XJJV.857) v1.2 | 8 | 36,051 |
| Kidneys [left](https://doi.org/10.48539/HBM449.JPXL.964) and [right](https://doi.org/10.48539/HBM968.HSNL.854) v1.3 | 50 | 148,664 |
| Ovaries [left](https://doi.org/10.48539/HBM695.KCXS.294) and [right](https://doi.org/10.48539/HBM277.TVMB.676) v1.3 | 2 | 834 |
| [Pelvis](https://doi.org/10.48539/HBM853.VCFM.778) v1.3 | 14 | 87,448 |
| Ureters [left](https://doi.org/10.48539/HBM343.JGCD.345) and [right](https://doi.org/10.48539/HBM375.FNHZ.563) v1.2 | 31 | 68,542 |
| [Urinary bladder](https://doi.org/10.48539/HBM595.LMKX.573) v1.2 | 6 | 41,290 |
| [Uterus](https://doi.org/10.48539/HBM627.VTKD.892) v1.2 directory | 9 | 36,524 |
| **11 packages** | **120** | **419,353** |

The 120 selectable mesh nodes share 39 distinct crosswalk codes. Repeated codes occur across sides and tissue fragments. Neither count establishes medical coverage. No complete female body, external surface, complete system, reviewed translation or approved knowledge record is available here.

## Conversion and unresolved findings

- The importer checks all 44 pinned inputs and the publisher file sizes and hashes. Only explicit crosswalk entries with a matching mesh name and embedded label can enter the technical report. Each source mesh name is a selection ID. Non-mesh grouping nodes have no separate rendering. Side comes from the source node and is checked against sided packages. Unmarked sides remain unknown.
- The source coordinates in metres and triangle indices are retained. Hierarchies with no transforms are flattened and diagnostic colors replace source materials. Three near-zero vertex normals were repaired using the largest incident triangle by area. The affected zero-based vertices are 6893 on VH_F_outer_cortex_of_kidney_L and 4184 and 4185 on VH_F_anterior_wall_of_uterus. No vertex was repositioned. The converted GLBs total 7,749,428 bytes.
- Two of the 122 source meshes lack a crosswalk entry. VH_F_cervicovaginal_junction and VH_F_cornua are excluded. The left and right ovary labels match but the embedded IDs FMA:7214 and FMA:7213 differ from the corresponding crosswalk IDs UBERON:0002119 and UBERON:0002118. Both identifiers are visible and searchable. Equivalence is unverified.
- The source directory for uterus is v1.2 while its citation says v1.1. Resolve that discrepancy and check all mappings, orientation, laterality, geometry, rights and intended deployment independently before any [signed educational intake](assets.md). Local inspection does not confer publication rights or institutional approval.

## Reproduction

Run from the project root after installing the README prerequisites. Python 3.14 uses only standard library modules. The prepared workstation already has the pinned files. On a clean machine add `--fetch` to the first command to retrieve missing raw files from the HRA GitHub repository and the public HRA S3 bucket. A digest mismatch stops the process. Investigate any version change before updating pins.

```powershell
python -B tools/prepare-hra.py
npm.cmd run intake -- --hra
npm.cmd run build
npm.cmd run e2e -- tests/hra.spec.ts
```

Raw files stay under `.local/anatomy/hra`. The server checks the separate `.local/anatomy/quarantine/hra.json` report digest and validates each requested binary. Technical screenshots are available locally in `.local/anatomy/hra.png`, `hra-selected.png` and `hra-mobile.png`. The optional browser test skips when this local intake is absent. No raw files, converted meshes, technical screenshots or lab account data belong in the source archive.
