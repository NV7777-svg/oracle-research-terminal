# Design review

The v0.5 interface replaces the sidebar, workflow strip, per-cell citation chips, and per-finding source badges with a compact issuer row, one decision brief and an expandable Sources register. Sources remain grouped by original 10-K; the optional metric and finding reference list retains the exact evidence mapping. The source register opens automatically for text-only filing research. The public demo does not claim live model inference.

The financial matrix uses one animated relative bar per positive metric, white values, and original ticker identifiers. Motion is replayed for changed results only, and reduced motion is respected. The decision language names the actual leading issuers and actionable related metrics. The stylesheet is consolidated, not layered with repeated overrides.

## Branding

The independent project uses its own geometric ORACLE mark and Redwood-inspired red/charcoal palette. Company names and ticker identifiers are factual labels, not official logos or partner marks. Official mark usage is not claimed:
- [Oracle logo usage](https://www.oracle.com/legal/logos/)
- [Apple trademark guidelines](https://www.apple.com/legal/intellectual-property/guidelinesfor3rdparties.html)
- [Microsoft trademark guidelines](https://www.microsoft.com/en-us/legal/intellectualproperty/trademarks)
- [Alphabet investor FAQs](https://abc.xyz/investor/faqs-and-general-information/)

## Verification

All 41 public research paths passed a Node DOM-double behavior test for result rendering, one complete source register, citation mapping, source navigation, previous result, unsupported recovery, and removal of repeated chart and finding links. The private suite passed 63 tests; public passed 60, with three intentional filing-text skips. Static script and CSP integrity passed. Native mobile and full accessibility validation remain open; the portfolio cover is a data-derived illustration, not a live screen capture.

## v0.6 mobile peer comparison

The phone layout replaces three stacked issuer cards and twelve progress bars with one metric-first semantic comparison table. All four metrics appear together; a red underline identifies highest reported values without relying on color alone. Selecting a metric shows one animated three-issuer chart, and selecting a company shows precise values and FY end date. The prior metric comparison is restored on return. The same selection does not restart animation. The desktop matrix remains unchanged.

Actual Chrome browser validation at a 390 px iframe (375 px available content width): five table rows, 12 verified values, no cell or document horizontal overflow. Revenue and operating-margin selection, Microsoft exact-dollar detail, and return passed. Native iOS Safari remains untested. Node DOM-double regression tests additionally validate all 41 public replay paths and mobile control states. Python tests remain 63 private and 60 public passing, with three expected text-dependent public skips.
