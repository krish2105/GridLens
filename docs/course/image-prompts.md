# Image prompts for ChatGPT (ChatGPT Images 2.6)

Ready-to-paste prompts for every illustration GridLens needs: the deck, the landing page, the report and the pitch
video. One visual direction runs through all of them, so the images read as one project.

**Read first.** Every image made with these prompts is GenAI content. Slide 20 requires it to be encircled in the deck
and report, and every prompt actually used goes into `docs/course/genai-prompts.md` (date, model as ChatGPT shows
it, exact prompt, what was edited afterwards). Dr Roy accepted GenAI work on condition that it is disclosed
(`docs/course/questions-for-dr-roy.md`).

## The direction: "Engineered calm"

- **Look:** near-photoreal architectural render of one fictional, unnamed industrial-park microgrid. Late-morning
  overcast light, matte industrial materials, slate and graphite base, one teal accent, amber only on warning lights.
- **Second register, for explanations:** a flat 30° isometric cutaway of the same park, same palette.
- **Never:** cartoon people, leaves, globes, sunsets or golden hour, neon "energy" lines, holograms, AI-made
  dashboards, charts, numbers or logos.

Why: real microgrid, storage and grid-software companies lead with real hardware and real product screens, not
cartoons. Golden light would also steal amber, which the GridLens screens use for alerts.

**The image model supplies only the setting.** Headlines, numbers, charts, the real GridLens screens and the logo are
added in PowerPoint, Figma or HTML afterwards. That keeps every number true and avoids broken text.

## How to use these prompts

1. **Start the anchor first.** Open a new ChatGPT chat, pick **Horizontal** in the image shape menu and paste prompt
   **A0** below (it already contains every block). Regenerate or edit until the team approves it. This is the anchor
   image; save the original untouched in `assets/ai-originals/`.
2. **Every later image:** attach the anchor and start the message with
   `Image 1: style reference. Use only its palette, lighting and materials; do not copy its composition.`
   Then paste **STYLE**, **WORLD**, the image's own prompt and **CONSTRAINTS**, in that order. Paste them in full
   every time. Saying "same style as before" makes the series drift.
3. **Shape:** pick it in ChatGPT's menu (Horizontal, Square or Vertical) and also say it in the prompt. Typing pixel
   sizes in ChatGPT does nothing reliable. Use **Resize** for a new shape later.
4. **Edit one thing at a time** with:
   `Change only [X]. Keep the framing, camera angle, lighting, palette, park layout and every other object exactly as they are.`
5. **Before using an image,** run the checklist at the end of this file.

## Blocks pasted into every prompt

### STYLE (never change)

```text
STYLE:
Photorealistic architectural visualisation, restrained and documentary, like an engineering firm's project render.
Soft late-morning overcast daylight, even and diffuse, gentle shadows. No golden hour, no sunset, no cinematic lighting, no dramatic colour grading.
Matte, realistic materials: galvanised steel, powder-coated white containers, concrete pads, standing-seam metal roofs, monocrystalline solar panels with regular cell grids.
Palette: deep slate and graphite neutrals (about #0F172A to #1E293B), cool steel blue-grey for infrastructure, a single restrained teal accent (about #0D9488) on small details only. Amber (about #F59E0B) appears ONLY on warning or status lights. Muted, natural saturation.
Off-centre composition, one clear focal point, generous calm negative space.
No glamorisation, no heavy retouching, no glossy plastic look, no lens flare, no holograms, no glowing energy lines.
```

**Isometric variant** (for diagrams and benefit cards): replace the first line of STYLE with
`Clean flat 30-degree isometric technical cutaway illustration, simple geometric forms, thin consistent line weight, no gradients, no drop shadows, plain off-white (#F5F7F8) background.`
Keep the rest of STYLE.

### WORLD (never change)

```text
WORLD:
A fictional, unnamed industrial park on flat, dry terrain with a hazy horizon: three low factory sheds with rooftop solar arrays; one white battery-storage container on a concrete pad beside them; two diesel generator sets with exhaust stacks in a fenced gravel yard; a compact grid-tie substation with a short line of transmission towers at the east edge; access roads and a few plain white service vans.
Control-room interior: a calm, modern operations room with one large wall display and two operator desks; every screen shows soft, abstract, out-of-focus content only.
```

### CONSTRAINTS (always last)

```text
CONSTRAINTS:
No text, no lettering, no signage, no numbers, no logos, no brand names, no watermarks anywhere in the image.
No real company, no real place, no real person. Do not redesign the park or change its layout.
```

If the image has a person, add:
`One operator, about 40, grey-and-teal workwear, natural relaxed hands, face partly turned away from the camera.`

## A0 — Anchor image (paste exactly; Horizontal)

```text
USE: Anchor image for a whole visual series: a 16:9 landscape establishing view of an industrial-park microgrid.

STYLE:
Photorealistic architectural visualisation, restrained and documentary, like an engineering firm's project render.
Soft late-morning overcast daylight, even and diffuse, gentle shadows. No golden hour, no sunset, no cinematic lighting, no dramatic colour grading.
Matte, realistic materials: galvanised steel, powder-coated white containers, concrete pads, standing-seam metal roofs, monocrystalline solar panels with regular cell grids.
Palette: deep slate and graphite neutrals (about #0F172A to #1E293B), cool steel blue-grey for infrastructure, a single restrained teal accent (about #0D9488) on small details only. Amber (about #F59E0B) appears ONLY on warning or status lights. Muted, natural saturation.
Off-centre composition, one clear focal point, generous calm negative space.
No glamorisation, no heavy retouching, no glossy plastic look, no lens flare, no holograms, no glowing energy lines.

WORLD:
A fictional, unnamed industrial park on flat, dry terrain with a hazy horizon: three low factory sheds with rooftop solar arrays; one white battery-storage container on a concrete pad beside them; two diesel generator sets with exhaust stacks in a fenced gravel yard; a compact grid-tie substation with a short line of transmission towers at the east edge; access roads and a few plain white service vans.

SHOT:
High three-quarter aerial view, 35 mm feel, deep focus. The whole park sits in the right 55% of the frame; the left 45% is calm, pale overcast sky and empty ground, kept free for a headline. The battery container is the focal point, with a small teal detail on its door. Power reads left to right: substation on the right edge, factories in the middle.

CONSTRAINTS:
No text, no lettering, no signage, no numbers, no logos, no brand names, no watermarks anywhere in the image.
No real company, no real place, no real person.
```

## Deck (16:9, Horizontal)

Each prompt below is the **SHOT** part. Wrap it: anchor attached, then STYLE, WORLD, this, CONSTRAINTS.

**D1 Title slide**
```text
USE: Deck title slide, 16:9 landscape.
SHOT: The same park as Image 1 from a lower, wider angle at the same time of day. The park sits in the lower right third; the upper left 50% is quiet, slightly darker slate-toned overcast sky for the title. Calm, confident, no people.
```

**D2 Section divider — The problem** (peak prices and blackouts)
```text
USE: Section divider, 16:9 landscape.
SHOT: Medium-wide view of the fenced generator yard. One diesel generator's small status light glows amber; everything else is calm and neutral. A transmission tower in the background is slightly out of focus. Right 40% of the frame holds the subject; left 60% is plain concrete wall and sky for text.
```

**D3 Section divider — Data and forecasting**
```text
USE: Section divider, 16:9 landscape.
SHOT: Close, eye-level view across a rooftop solar array toward the next factory roof; regular cell grids, a weather mast with an anemometer at the edge. Shallow but motivated depth of field. Subject in the lower right; the upper left is pale sky for text.
```

**D4 Section divider — Control and scheduling**
```text
USE: Section divider, 16:9 landscape.
SHOT: Medium view of the white battery-storage container on its concrete pad, doors closed, one small teal status light. A factory wall in soft focus behind it. Container in the right third; left two thirds are empty concrete and wall for text.
```

**D5 Section divider — Resilience** (islanding)
```text
USE: Section divider, 16:9 landscape.
SHOT: Wide view of the substation at the east edge with its transmission towers; the park behind it is lit from inside and steady while the sky is flat and grey. One amber status light on the substation cabinet. Subject on the right; left half is calm sky for text.
```

**D6 Section divider — Operator and copilot**
```text
USE: Section divider, 16:9 landscape.
SHOT: Eye-level interior of the control room from the doorway: the large wall display shows only soft, abstract, out-of-focus shapes in slate and teal; two empty operator desks. Cool, even interior light. Room on the right; a plain dark wall on the left 45% for text.
```

**D7 Section divider — Business case and roadmap**
```text
USE: Section divider, 16:9 landscape.
SHOT: The same park as Image 1 seen from far away and higher, small in the lower right corner, with a second, empty plot of flat land beside it suggesting room to grow. Most of the frame is calm sky and ground for text.
```

**D8 How it works** (isometric register; labels added in the deck, not in the image)
```text
USE: Explanatory slide diagram, 16:9 landscape, isometric variant of STYLE.
SHOT: Isometric cutaway of the same park: substation on the right, factories with rooftop solar in the middle, the battery container and generator yard on the left, the control room as a small cutaway building in front. Plain lines connect the assets to the control room, drawn as thin slate lines with one teal line from the control room to the battery. Leave clear empty space beside each asset for labels that will be added later.
```

## Landing page (`/welcome`)

**L1 Hero** (Horizontal, 16:9)
```text
USE: Website hero image, 16:9 landscape, must still work when cropped to the right half on mobile.
SHOT: The same park as Image 1, slightly closer, everything important inside the right half of the frame. The left half is soft overcast sky fading to pale ground, very low contrast, for the headline and button.
```

**L2–L4 Benefit cards** (Square, isometric register; one per benefit in Gagandeep's landing copy)
```text
USE: Square benefit illustration, isometric variant of STYLE, one object on a plain off-white field.
SHOT (L2, lower energy cost): the battery container and one rooftop solar array, side by side, with a single teal line between them.
SHOT (L3, rides through a blackout): the substation with a small open breaker symbol and the factory beside it still lit; one amber status light.
SHOT (L4, a person approves every change): a small operator desk with one screen showing abstract shapes and a simple check-mark shape in teal; no hands, no face.
```
Ask for a transparent background only if needed, and check the downloaded PNG really has one (a drawn checkerboard is not transparency).

## Report

**R1 Cover** (Vertical, 2:3; crop to A4 later)
```text
USE: Report cover, 2:3 portrait, light variant: replace the slate palette with a pale pearl-grey background (#F1F5F9) and keep slate for the buildings.
SHOT: The same park as Image 1, small and centred in the lower half, seen from a high aerial angle. The top 40% is empty, pale and even for the title; a clear band at the bottom for the group name and date.
```

**R2–R6 Chapter openers** (Horizontal, 3:1 wide strip; ask for "a very wide 3:1 banner")
```text
USE: Very wide 3:1 chapter-opener banner, light variant (pale pearl-grey background).
SHOT (R2 Data): a close crop of rooftop solar panels and the weather mast.
SHOT (R3 Forecasting and control): the battery container and solar array, low angle.
SHOT (R4 Resilience): the substation and towers under a flat grey sky, one amber light.
SHOT (R5 Ethics and oversight): the empty control room with two desks, calm.
SHOT (R6 Roadmap): the park far away with empty land beside it.
```

## Pitch video storyboard (Horizontal, 16:9; key action inside the central 90%)

Use these frames to plan the 90-second video. Power and motion read left to right in every frame. The real GridLens
screens are recorded from the app and edited in; they are never generated.

| Frame | Shot | Prompt (SHOT part) | Note for the edit |
|---|---|---|---|
| V1 | Extreme wide aerial | `The same park as Image 1, extreme wide aerial at late morning, slow push-in implied, park centred low with sky above.` | opening, voice-over starts |
| V2 | Wide | `Wide shot along a rooftop solar array, panels in regular rows, the next factory roof beyond.` | "solar covers part of the load" |
| V3 | Medium | `Medium shot of the battery container, doors closed, one small teal status light.` | "the battery shifts energy" |
| V4 | Close-up | `Close-up of a diesel generator's control panel with one amber status light; the rest neutral.` | "but peaks and outages cost money" |
| V5 | Wide interior | `Wide shot of the control room from the doorway, wall display with soft abstract shapes, two desks.` | cut to the operator |
| V6 | Over-the-shoulder | `Over-the-shoulder shot of one operator at a desk, screen showing soft abstract shapes only, face turned away.` (add the person line) | replace the screen with the real GridLens app recording |
| V7 | Match cut | `Medium shot of the battery container framed exactly like V3, its teal light now slightly brighter.` | match cut from a dashboard tile to the container |
| V8 | Extreme wide aerial | `The same park as Image 1, extreme wide aerial, generous empty sky in the top half for the end card.` | end card and disclosure |

## Checklist for every image

- [ ] STYLE, WORLD and CONSTRAINTS pasted in full; the anchor attached as Image 1.
- [ ] No real logos, brands, people, named places or living artists' names in the prompt.
- [ ] No text in the image ("no text" kept); any words go on in the layout tool.
- [ ] Inspected at 100%: solar cell grids, container doors and vents, generator exhaust stacks, tower lattices, hands,
      stray lettering, object counts.
- [ ] Amber only on warning lights; no golden-hour wash.
- [ ] No charts, numbers, dashboards or diagrams-as-fact from the image model.
- [ ] Headline contrast over the image at least 4.5:1 (3:1 for large text); add a dark or light scrim if not.
- [ ] Caption on the image: `AI-generated illustration ([app and model exactly as shown, e.g. ChatGPT Images 2.6], OpenAI), [month year]`, plus
      `Concept render, not a real installation` on realistic scenes; the video says so in the end card. In the deck
      and report, also encircle it (slide 20).
- [ ] Row added to `docs/course/genai-prompts.md`: file name, app and model exactly as shown in the app (the image
      model can differ by app and plan), date, full prompt as pasted, edits made.
- [ ] Untouched original saved in `assets/ai-originals/` before any crop or export (exports strip the built-in
      provenance data).
- [ ] Alt text written for every web use.
- [ ] The GridLens logo is drawn by a team member, never generated: purely AI-made images cannot be protected by
      copyright, so anyone could copy an AI logo.
