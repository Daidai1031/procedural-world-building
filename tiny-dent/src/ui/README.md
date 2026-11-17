# ui

Interface panels (D-024): `ModeSwitch` (Auto / Manual), `AutoPanel` (robot switch and Miner controls), `PlacerPanel` (Gardener and Rigger controls) and `BuilderPanel`, `ManualPanel` (Terrain and Detector), `SitePanel` (Planet Remaining and warehouse), `CollectChip` (collection flight).

Resident manual (D-097, D-111): `ResidentGuidePanel` is the dialog; `manual/` holds its pages (`manualPages.tsx`), the plate frame (`ManualDesigns.tsx`), the live clay stages (`ManualSlot.tsx`, `slotRenderer.ts` with one shared WebGL renderer) and `reach.ts`, which `scripts/measureManualReach.ts` generates.
