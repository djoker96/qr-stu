# QR art gallery

The 14 original square artworks in `apps/web/public/marketing/home/qr-art/` were generated individually with the built-in image generator and encoded as WebP. The encoder adds the QR data at render time. The gallery files contain no fixed links.

## Generation prompt

```text
Use case: stylized-concept
Asset type: Single square artwork for a professional illustration gallery.
Subject: {subject}
Style: Original premium 3D digital illustration with bold color blocks, luminous depth, cinematic lighting and rich tactile detail. Elegant, striking and legible at small thumbnail size.
Composition: Full bleed edge to edge, square 1:1. Large subject centered with the key focal point in the middle of the image. Keep corners atmospheric and simple.
Constraints: No text, symbols, lettering, watermarks, QR codes, frames, white borders, mockups or panels.
```

## Subjects

- `monkey.webp` — A mischievous golden-eyed little monkey with black and white silky fur and a chunky violet hoodie, teal lining, tilting its head slightly at the viewer. Amber backlight and turquoise tropical foliage, mauve rim light.
- `trex.webp` — A roaring sapphire-blue T-Rex with a wide open mouth in dynamic three-quarter view, luminous amber eyes, ivory teeth and textured cyan scales, against a saturated coral, gold and vermilion prehistoric sunset.
- `tiger.webp` — A proud orange and black Bengal tiger face in a perfectly centered symmetrical frontal gaze, sharp eyes, broad vivid stripes, pale chin, soft emerald rainforest atmosphere.
- `dragon.webp` — A majestic serpentine East Asian dragon, curled in a single S, vermilion scales, golden antlers and flowing white mane, close-up three quarter portrait in round teal clouds.
- `panda.webp` — A charming round black and white giant panda smiling among fresh bamboo leaves, centered face, golden morning glow on fur, light mint green background.
- `eagle.webp` — A soaring bald eagle with bold white head, piercing eyes and a hooked golden beak, powerful wings spreading into a saturated deep blue and turquoise sky, close portrait.
- `wolf.webp` — A snowy white arctic wolf with bright ice-blue eyes facing straight forward, silver shadowed fur, soft deep indigo northern sky and mint aurora, cinematic moonlight.
- `sakura.webp` — A single spectacular Japanese cherry blossom tree in bloom with a curved dark trunk reflected in a tranquil lake, large pink clouds of flowers and drifting petals, sunrise behind pale lavender mountains.
- `koi.webp` — Two graceful koi fish with striking red, orange and white markings, swimming head to tail in a circle, top-down view in a rich turquoise pond with ripples and lotus leaves.
- `volcano.webp` — A dramatic, centrally placed conical volcano erupting bright gold and scarlet lava, branching rivers glowing down its deep violet rocks, billowing peach smoke and dark blue dusk sky.
- `temple.webp` — A graceful vermilion Japanese five-storey pagoda with curved dark tiled roofs surrounded by golden autumn maples, pale Mount Fuji behind, soft blue sky in the background.
- `galaxy.webp` — A magnificent Milky Way star field with a great diagonal arc of violet, electric blue, pink and gold stardust through the center, silhouetted mountain peaks reflected in a midnight lake.
- `wave.webp` — A huge curling ocean wave viewed from the side, dynamic aqua and cobalt water with bright detailed white sea foam in a spiral, luminous coral sun and tangerine sky visible inside the curl.
- `robot.webp` — A friendly futuristic round robot portrait, ivory ceramic and orange armor, glossy dark visor with two glowing turquoise eyes, concentric shoulder joints and soft deep blue science fiction background.

## Encoder

`apps/web/lib/qr-art/` turns a square picture and a link into a 1200 × 1200 PNG. Local artwork runs in a web worker; AI results run on the server with the same code.

1. **Steered padding (`matrix.ts`).** Readers stop at the end-of-message marker, so the padding bytes after it are free. Reed-Solomon parity is linear, so elimination over GF(2) finds the padding that makes the most important modules follow the picture. The symbol stays a clean codeword: it encodes the exact link and keeps its whole error-correction budget for real damage. The controlled modules go to the subject (centre) first.
2. **Contrast loop (`render.ts`).** The picture is pulled towards black or white only as far as a reader needs. After each frame the renderer reproduces the 8 × 8 block threshold of jsQR and ZXing at 1200, 512, 256 and 160 px and strengthens only the modules that would be misread, up to four times.
3. **Check (`verify.ts`).** jsQR must read the exact link at 1200, 512 and 256 px, sharp and blurred. If it does not, the renderer tries the next grid size, then plainer modules, then both. The download button stays disabled until a frame passes.

The blend slider changes how far the soft contrast reaches: 0% is close to a plain code, 100% shows the picture in the whole symbol.

### Error-correction level

The level is **Q up to version 6 and M beyond it**, not a fixed H. More error correction needs more and therefore smaller modules, and phones lose small modules first at a distance. An earlier renderer with fixed level H, measured on the same simulated captures (ZXing):

| Link length | Small, blurred or dim | 12% of the symbol covered |
| ---: | --- | --- |
| 19 | H 86%, now (4-Q) 84% | H 92%, now 99% |
| 47 | H 66%, now (5-Q) 74% | H 99%, now 100% |
| 60 | H 51%, now (6-Q) 69% | H 98%, now 100% |
| 90 | H 38%, now (6-M) 60% | H 94%, now 83% |

Level H is still stronger when 16–20% of the symbol is covered, for example by a sticker, but the picture is less clear. That earlier renderer also rejected links of 380 and 445–500 characters; all 127 lengths tested up to the limit of 500 work now. To change the rule, edit `artFormat` in `matrix.ts` and run `bun test ./lib/qr-art` from `apps/web`.

### Known limits

- Short links look best. The longer the link, the more modules are fixed by data and the less of the subject is steered.
- On the 1200 px canvas jsQR miscounts the modules of some grid sizes (for example version 13 and most versions from 18 up) in a reduced frame, even for a plain black and white code. The retry on the next grid size exists for this reason; other readers are not affected.
- Scan rates come from simulated captures read by ZXing, jsQR, Apple Vision and Core Image. Test a printed copy on real phones before a large print run.
