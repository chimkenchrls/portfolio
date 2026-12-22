# Certification assets

The user supplied the DataCamp logo, STI logo, AppBuildersPH logo, AppBuildersPH certificate, and original STI Codefest certificate photograph on 2026-10-11. Original files are copied without changing their pixels.

- `sti-logo.webp`: original user-supplied STI logo.
- `appbuildersph-logo-original.png`: original user-supplied AppBuildersPH logo; unused by the site, kept locally in `originals/assets/certifications/` (not in git).
- `appbuildersph-logo-black.webp`: black-background edit using the built-in image_gen tool; used by the card.
- `appbuildersph-certificate.webp`: original user-supplied certificate.
- `sti-codefest-original.webp` is the original photograph. The site uses the 768 × 745 crop in `assets/data.js` as the reference for a CSS outline around the paper and medal. CSS adjusts brightness and contrast and compensates for the angle in the viewer. If the photo or crop changes, check the outline in `style.css`.

Both attempts to clean up the STI photo with the built-in image tool redrew details, including signatures. The site uses only the original photo.

On 2026-12-04 the user supplied the ASEAN Foundation AI Career Readiness certificate, replacing the DataCamp entry.

- `asean-ai-career-readiness-certificate.webp`: the user-supplied certificate, converted to WebP without other changes.
- `asean-foundation-logo.webp`: the ASEAN Foundation emblem cropped from that certificate's header, with a 3px white border.

The user supplied Oracle Academy’s Java Fundamentals Award of Course Completion, dated June 19, 2024.

- `oracle-java-fundamentals.webp` is a full-page rendering of `javafundamentalscertificate.pdf` at 180 dpi, encoded as lossless WebP.

## Exact built-in image edit prompts

### STI document scan (rejected)

Use case: precise-object-edit. Input image 1 is the edit target, a real award photograph. Make a faithful document-scan cleanup of this photograph. Output a tight horizontal landscape image, about 1.33:1, cropped right at the visible paper edges, with its actual overlapping champion medal at upper left preserved. Straighten the curved paper, level the baselines and neutralize the blue shadow on the white center while preserving the blue, gold and black design. Remove only the outside background (hand, dark trousers and ground), leaving clean white where necessary outside the medal. Preserve all existing printed and handwritten pixels as faithfully as possible. Do not redesign the document, draw missing parts or invent material underneath the medal. Do not rewrite any text or add logos or borders. Exact photo content including every stroke of both signatures, both lines of titles underneath, the names, STI TAGISAN NG TALINO 2025-2026 logo, CODEFEST logo, name KENNETH CHARLES A. VALDEZ, date 11TH OF MARCH, 2026, and the overlapped and slightly blurred lettering on the medal must remain as photographed. Keep unreadable details unreadable. No added shadows or mockup.

### AppBuildersPH logo (accepted)

Use case: precise-object-edit. Edit target: the attached AppBuildersPH logo. Change ONLY the plain white background outside the logo silhouette to solid pure black (#000000), including the outer background around its existing soft shadow. Preserve the exact AppBuildersPH lettering, white letter fill, black interior, green borders and highlights, logo shape, proportions, placement, and all logo details. Preserve the square composition. Do not redesign, trace, restyle, add, or remove any part of the logo. Output one finished square logo image with a black background, no transparency.

### STI certificate (rejected)

Use case: precise-object-edit. Edit target: the attached real STI Codefest certificate photograph. Make a conservative photographic cleanup for display in its owner's portfolio: crop closely around the physical certificate sheet, straighten its perspective and rotation modestly, reduce the blue lighting cast slightly and improve contrast and readability gently. Remove the irrelevant ground, legs, and background through cropping only. Keep the circular Champion medal overlapping the top left if needed to retain the real photographed sheet. Keep the photograph looking like a real photographed document, with its actual paper and folds, rather than a newly typeset or recreated certificate. Absolutely preserve EVERY printed word, letter, name, number, date, issuer logo, graphical mark, signature and signature stroke exactly as photographed. In particular preserve KENNETH CHARLES A. VALDEZ and the date 11TH OF MARCH, 2026. Do not regenerate or 'correct' any text or signatures. Do not fill or invent missing or occluded sheet edges or obscured text; leave them as photographed. Only crop, geometric alignment, and gentle lighting adjustment; no replacement document design. Output a single conservatively cleaned and tightly framed photographic certificate, not a mockup.
