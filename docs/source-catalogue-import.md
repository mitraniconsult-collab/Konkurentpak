# Source catalogue import — 3 December 2026

The owner approved https://konkurentpack.com/ as the catalogue source.

Imported four made-to-order product ranges, not 59 separately specified SKUs:
slotted (17 photos), die-cut (24), laminated (11), custom (7).
`data/source-catalogue.json` records each original page and full-size photo URL.
All 59 photos are stored locally as optimised WebP assets. Bulgarian summaries
are paraphrased from the source; English descriptions are translations.
No prices, stock quantities, dimensions or original product codes were supplied.
KP-* identifiers are internal catalogue references assigned during this import.
Zero price and stock on these four ranges mean made to order; storefront logic
checks the imported slug and internal reference. Staff can later set a real price
or stock, which overrides this source classification. Uploaded covers override
source gallery covers. Galleries remain examples of completed work.

Initial database insertion uses DRAFT and ON CONFLICT (sku) DO NOTHING, preserving
existing staff edits and unrelated products. Activate the four imported IDs only
after the preview deployment contains all assets. QA products remain archived.
The existing private ProductCover upload flow is preserved. No schema or access
policy changes are required. The original source website is not modified.

Validation: full build, navigation/search tests updated for actual content,
source image integrity and removal of sample online purchase buttons.
