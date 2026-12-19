# Gridglyph/1 and the outline pipeline

A project is UTF-8 JSON. Version identifier: `Gridglyph/1`. See [the editable project](../examples/orchard.gridglyph.json).

| Field | Meaning |
| --- | --- |
| `family` | 1–48 UTF-16 units. Letters and numbers, with internal spaces, dots, underscores or hyphens. |
| `baseline` | Integer 4–16. Boundary counted from the top. |
| `gap` | Integer 0–8. Added after cropping blank columns, or after the full cell if monospaced. |
| `space` | Width 1–24 of a blank glyph or space in proportional mode. |
| `mono` | Boolean. When true, all advances are 16 + gap. |
| `glyphs` | 1–512 unique `{cp,bits}` entries. `cp` is an integer Unicode scalar; `bits` is 64 hex digits. |

Each group of four digits represents a row. Rows go top to bottom. The least significant bit is on the **left**: `0001` lights x=0 and `8000` lights x=15. The editor uses arrays of 16 unsigned row masks and writes entries in ascending code-point order. Preview text, color, current selection, history and clipboard are transient. No existing font files are parsed.

## Outlines and metrics

For each painted pixel emit only the unit edges that face an empty neighbor. In screen space we traverse the top edge from left to right and the right edge down. At a corner where two pixels touch diagonally, prefer turning right to continuing straight or turning left. Remove collinear vertices after closing the walk. Outer paths and holes therefore have opposite winding. All points are on-curve. A solid 16 × 16 mask requires four points instead of 1,024.

Before encoding, flip the y axis around the baseline. Use 64 font units per pixel (1,024 per em). With proportional metrics, subtract the first ink column and add floor(gap / 2) on the left. The remainder of the gap goes on the right. The origin is preserved for monospace. This produces integer-pixel advances at 16 ppem. Excluding the line gap, the ascent and descent together span one em.

## Files

- **TTF:** a single, unhinted outline face. Glyph 0 is the generated missing glyph, glyph 1 the empty space. Character mappings use compact format 4 segments for the BMP and format 12 groups for all supported code points. Glyph offsets use the long form. Coordinates are signed deltas. The build uses a fixed timestamp and a project-dependent PostScript name suffix to make output reproducible. Summed 32-bit words in the final file equal `0xB1B0AFBA`. OS/2 range flags describe selected common blocks, not an exhaustive language claim. Actual coverage is specified by the character map.
- **SVG:** each path has an ID like `u41` (A). Twelve 16 × 16 cells per row, sorted by code point, with no synthetic space or missing-character cell. This is a path atlas, not an SVG font.
- **PNG:** a 1280 × 720 proof using the live bitmap layout, fitted to the chosen text. Long text shrinks to fit. Missing glyphs appear as boxes. The export dialog separately loads the actual TTF with FontFace using supported text.

## Verification strategy

Boundary tests reconstruct unit edges from the simplified paths and compare them with all exposed edges independently. They include every 3 × 3 mask and seeded 16 × 16 cases. File tests inspect both character maps, the table directory, metrics, names and a BigInt checksum implementation. The optional Python test then renders every character using a different font implementation. No part of the reference rasterizer or fontTools is shipped with the app.

The source and Orchard Pixel are distributed under the accompanying MIT license. The builder does not inject a license or author name into your new typeface. Include the appropriate rights notice with files that you distribute.
