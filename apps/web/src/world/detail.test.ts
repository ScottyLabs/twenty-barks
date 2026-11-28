import assert from "node:assert/strict";
import { test } from "node:test";
import { boundsAround, gridFor, zoomFor } from "./detail.ts";

await test("closer views fetch sharper tiles", () => {
  assert.ok(zoomFor(0.35) > zoomFor(10));
  assert.ok(zoomFor(10) > zoomFor(40));
  assert.equal(zoomFor(0.001), 15);
});

await test("the grid covers the area asked for, snapped to whole tiles, and never too many", () => {
  const asked = boundsAround({ center: [-80, 40.44], span: 0.35 });
  const grid = gridFor(asked, zoomFor(0.35));
  assert.ok(grid.bounds.west <= asked.west && grid.bounds.east >= asked.east);
  assert.ok(grid.bounds.south <= asked.south && grid.bounds.north >= asked.north);
  const tiles = (grid.cols[1] - grid.cols[0] + 1) * (grid.rows[1] - grid.rows[0] + 1);
  assert.ok(tiles <= 120, `${tiles} tiles`);
  // A huge area steps down to a coarser zoom rather than fetching hundreds of tiles.
  const wide = gridFor(boundsAround({ center: [0, 0], span: 40 }), 12);
  assert.ok(wide.z < 12);
});
