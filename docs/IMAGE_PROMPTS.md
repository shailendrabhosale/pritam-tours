# Destination image prompts

Two prompts per destination card, for an image tool of your choice (ChatGPT, Gemini, Midjourney and similar):

- **A · Photo:** a cinematic, photo-real landscape or aerial view of the real place, graded to match the site's dusk palette.
- **B · Art:** an artistic version of the same view, as a layered paper-cut piece, matching the dark craft-paper theme.

Use one image per card: A or B, whichever looks better. This session can't generate images (no image tool), and §2 of the spec rules out stock photos, so these images come from you, and **the owner approves each one before it goes live** (OPEN_QUESTIONS Q6). AI pictures of real places can look convincing but get details wrong, so check each one against a real photo of the place before approving it. Shirdi especially: a temple is easy to misdraw, so prefer the owner's own photo there.

## Size and drop-in

- **Size:** 1600 × 1000 px (16:10, landscape). If the tool only offers 16:9 or 3:2, use that: the card crops the centre. Free tools often give less; 1376 × 768 and 1536 × 1024 were both tested and fill the card at up to 1280 px wide.
- **Framing:** keep the main subject and the horizon inside the middle 80 %. The card shows the whole 16:10 picture, the region tag covers the top-left corner, and hovering zooms in slightly.
- **File:** save as `src/assets/destinations/<slug>.jpg` (`.png` or `.webp` also work), using the exact slugs below. The card switches from the drawing to the photo by itself, and the build makes sharp AVIF and WebP copies up to 1280 px wide.

---

## 1. Mahabaleshwar · `mahabaleshwar`

**View:** a Sahyadri (Western Ghats) cliff-edge viewpoint, with forested ridges fading into misty valleys.

**A · Photo:**

```text
Cinematic wide landscape photograph from a cliff-edge viewpoint in Mahabaleshwar, Maharashtra: steep Sahyadri escarpments covered in dense green forest, layers of ridges fading into blue haze, low clouds and mist filling the deep valleys below, a red laterite path and a simple railing at the edge in the foreground. Golden hour turning to dusk; the sky graded from mango and coral near the horizon up to magenta and deep plum-purple; warm, rich, natural colours with soft contrast; cinematic colour grade. Shot on a full-frame camera with a 24 mm lens, high detail, 16:10. No text, no watermark, no logos or shop signs, no brand names, no close-up faces (distant small figures at most), no fisheye, no borders.
```

**B · Art:**

```text
Layered paper-cut art, a papercraft diorama made of dark plum craft paper with cut layers in deep purple, wine, magenta, coral, mango and sun yellow; soft shadows between layers; small hand-drawn chalk doodle accents; art-book illustration; textured paper grain. Layered Sahyadri ridges receding into mist, cloud bands drifting through the valleys, a small cliff-edge viewpoint with a railing, a strawberry-red sun low in the sky. 16:10. No text, no watermark, no logos or shop signs, no brand names, no close-up faces (distant small figures at most), no fisheye, no borders.
```

## 2. Panchgani · `panchgani`

**View:** Table Land, a huge flat laterite plateau above the Krishna valley, with reservoir backwaters below.

**A · Photo:**

```text
Cinematic aerial drone photograph of the Table Land plateau at Panchgani, Maharashtra: a vast flat-topped laterite tableland with dry golden grass and dark rock, its edge dropping into the green Krishna valley, the Krishna river and reservoir backwaters glinting far below, rolling Sahyadri hills on the horizon. Golden hour turning to dusk; the sky graded from mango and coral near the horizon up to magenta and deep plum-purple; warm, rich, natural colours with soft contrast; cinematic colour grade. High altitude, wide angle, high detail, 16:10. No text, no watermark, no logos or shop signs, no brand names, no close-up faces (distant small figures at most), no fisheye, no borders.
```

**B · Art:**

```text
Layered paper-cut art, a papercraft diorama made of dark plum craft paper with cut layers in deep purple, wine, magenta, coral, mango and sun yellow; soft shadows between layers; small hand-drawn chalk doodle accents; art-book illustration; textured paper grain. A flat-topped mesa plateau in the foreground, a winding river and reservoir in the valley below, rolling hills behind, a large setting sun. 16:10. No text, no watermark, no logos or shop signs, no brand names, no close-up faces (distant small figures at most), no fisheye, no borders.
```

## 3. Lonavala · `lonavala`

**View:** monsoon ghats, with green hills, many thin waterfalls on basalt cliffs, and mist.

**A · Photo:**

```text
Cinematic landscape photograph of the Western Ghats near Lonavala, Maharashtra, in the monsoon: lush green hills and dark basalt cliffs with many thin white waterfalls streaming down, low clouds rolling over the ridges, a misty valley, wet grass in the foreground. Dusk light breaking under the clouds, golden hour turning to dusk; the sky graded from mango and coral near the horizon up to magenta and deep plum-purple; warm, rich, natural colours with soft contrast; cinematic colour grade. 24 mm, high detail, 16:10. No text, no watermark, no logos or shop signs, no brand names, no close-up faces (distant small figures at most), no fisheye, no borders.
```

**B · Art:**

```text
Layered paper-cut art, a papercraft diorama made of dark plum craft paper with cut layers in deep purple, wine, magenta, coral, mango and sun yellow; soft shadows between layers; small hand-drawn chalk doodle accents; art-book illustration; textured paper grain. Green paper hills with cut-paper waterfalls, layered rain clouds, a few chalk-drawn raindrops, a soft sunset glow under the clouds. 16:10. No text, no watermark, no logos or shop signs, no brand names, no close-up faces (distant small figures at most), no fisheye, no borders.
```

## 4. Khandala · `khandala`

**View:** the Bhor Ghat valley, with steep cliffs and a railway line and road winding through the ghats.

**A · Photo:**

```text
Cinematic aerial photograph of the Bhor Ghat near Khandala, Maharashtra: a deep green valley between sheer rock cliffs, a railway line with tunnels and a winding ghat road hugging the mountainside, a tall rock cliff profile above the valley, layered hills into the distance. Golden hour turning to dusk; the sky graded from mango and coral near the horizon up to magenta and deep plum-purple; warm, rich, natural colours with soft contrast; cinematic colour grade. Wide angle, high detail, 16:10. No text, no watermark, no logos or shop signs, no brand names, no close-up faces (distant small figures at most), no fisheye, no borders.
```

**B · Art:**

```text
Layered paper-cut art, a papercraft diorama made of dark plum craft paper with cut layers in deep purple, wine, magenta, coral, mango and sun yellow; soft shadows between layers; small hand-drawn chalk doodle accents; art-book illustration; textured paper grain. Steep paper-cut cliffs, a zigzag road and a tiny train crossing a bridge into a tunnel, layered valley ridges, a setting sun. 16:10. No text, no watermark, no logos or shop signs, no brand names, no close-up faces (distant small figures at most), no fisheye, no borders.
```

## 5. Alibaug · `alibaug`

**View:** a beach at low tide with a stone sea fort offshore, and fishing boats.

**A · Photo:**

```text
Cinematic landscape photograph of Alibaug beach, Maharashtra, at low tide: wet sand reflecting the sky, an old stone sea fort sitting in the water just offshore, wooden fishing boats pulled up on the beach, casuarina trees along the shore. Golden hour turning to dusk; the sky graded from mango and coral near the horizon up to magenta and deep plum-purple; warm, rich, natural colours with soft contrast; cinematic colour grade. 35 mm, high detail, 16:10. No text, no watermark, no logos or shop signs, no brand names, no close-up faces (distant small figures at most), no fisheye, no borders.
```

**B · Art:**

```text
Layered paper-cut art, a papercraft diorama made of dark plum craft paper with cut layers in deep purple, wine, magenta, coral, mango and sun yellow; soft shadows between layers; small hand-drawn chalk doodle accents; art-book illustration; textured paper grain. A low stone fort on a small island in a calm sea, fishing boats on the sand, casuarina trees, gulls, a large low sun. 16:10. No text, no watermark, no logos or shop signs, no brand names, no close-up faces (distant small figures at most), no fisheye, no borders.
```

## 6. Ganpatipule · `ganpatipule`

**View:** a red-stone temple right on the shore of a curving beach, with coconut palms and a hillock behind.

**A · Photo:**

```text
Cinematic photograph from the hillock above Ganpatipule beach, Konkan coast, Maharashtra: a curving beach with a red-stone temple right on the shore, tall coconut palms, clear blue-green sea with white-edged waves, red laterite soil and tiled roofs among the trees. Golden hour turning to dusk; the sky graded from mango and coral near the horizon up to magenta and deep plum-purple; warm, rich, natural colours with soft contrast; cinematic colour grade. 35 mm, high detail, 16:10. No text, no watermark, no logos or shop signs, no brand names, no close-up faces (distant small figures at most), no fisheye, no borders.
```

**B · Art:**

```text
Layered paper-cut art, a papercraft diorama made of dark plum craft paper with cut layers in deep purple, wine, magenta, coral, mango and sun yellow; soft shadows between layers; small hand-drawn chalk doodle accents; art-book illustration; textured paper grain. A small red-stone temple on the sand, coconut palms, curling paper waves, a red laterite hill behind, a warm setting sun. 16:10. No text, no watermark, no logos or shop signs, no brand names, no close-up faces (distant small figures at most), no fisheye, no borders.
```

## 7. Ratnagiri · `ratnagiri`

**View:** horseshoe-shaped old fort walls on a barren cliff above the sea, with a white lighthouse.

**A · Photo:**

```text
Cinematic aerial photograph of Ratnagiri's coast, Maharashtra: the walls of an old horseshoe-shaped fort on a rugged cliff, with the sea on three sides, a white lighthouse beside the fort, waves breaking white on the rocks below, a dark-sand beach curving away. Golden hour turning to dusk; the sky graded from mango and coral near the horizon up to magenta and deep plum-purple; warm, rich, natural colours with soft contrast; cinematic colour grade. Drone view, high detail, 16:10. No text, no watermark, no logos or shop signs, no brand names, no close-up faces (distant small figures at most), no fisheye, no borders.
```

**B · Art:**

```text
Layered paper-cut art, a papercraft diorama made of dark plum craft paper with cut layers in deep purple, wine, magenta, coral, mango and sun yellow; soft shadows between layers; small hand-drawn chalk doodle accents; art-book illustration; textured paper grain. A tall cliff with old fort walls, a white paper lighthouse, crashing cut-paper waves, gulls, a ripe mango-coloured sun on the horizon. 16:10. No text, no watermark, no logos or shop signs, no brand names, no close-up faces (distant small figures at most), no fisheye, no borders.
```

## 8. Tarkarli · `tarkarli`

**View:** turquoise clear water and white sand, and the Karli river meeting the sea at Devbagh around a long sandbar.

**A · Photo:**

```text
Cinematic aerial drone photograph of Tarkarli, Sindhudurg coast, Maharashtra: a long white-sand spit lined with palm and casuarina trees between the calm Karli river backwaters and the Arabian Sea, clear turquoise shallows, a few wooden boats. Golden hour turning to dusk; the sky graded from mango and coral near the horizon up to magenta and deep plum-purple; warm, rich, natural colours with soft contrast; cinematic colour grade. High altitude, high detail, 16:10. No text, no watermark, no logos or shop signs, no brand names, no close-up faces (distant small figures at most), no fisheye, no borders.
```

**B · Art:**

```text
Layered paper-cut art, a papercraft diorama made of dark plum craft paper with cut layers in deep purple, wine, magenta, coral, mango and sun yellow; soft shadows between layers; small hand-drawn chalk doodle accents; art-book illustration; textured paper grain. A long sandbar between a calm river and the sea, turquoise paper shallows, palm trees, small wooden boats, fish and starfish doodles. 16:10. No text, no watermark, no logos or shop signs, no brand names, no close-up faces (distant small figures at most), no fisheye, no borders.
```

## 9. Kolhapur · `kolhapur`

**View:** Rankala Lake at sunset, with a stone lakeside promenade and the city beyond.

**A · Photo:**

```text
Cinematic landscape photograph of Rankala Lake, Kolhapur, Maharashtra, at sunset: a wide calm lake reflecting the sky, a stone lakeside promenade and a heritage stone building on the far shore, low hills and the city's lights beginning to glow. Golden hour turning to dusk; the sky graded from mango and coral near the horizon up to magenta and deep plum-purple; warm, rich, natural colours with soft contrast; cinematic colour grade. 35 mm, high detail, 16:10. No text, no watermark, no logos or shop signs, no brand names, no close-up faces (distant small figures at most), no fisheye, no borders.
```

**B · Art:**

```text
Layered paper-cut art, a papercraft diorama made of dark plum craft paper with cut layers in deep purple, wine, magenta, coral, mango and sun yellow; soft shadows between layers; small hand-drawn chalk doodle accents; art-book illustration; textured paper grain. A calm lake with reflections, a domed heritage building on the shore, a lakeside promenade with lamps, a large setting sun. 16:10. No text, no watermark, no logos or shop signs, no brand names, no close-up faces (distant small figures at most), no fisheye, no borders.
```

## 10. Nashik · `nashik`

**View:** vineyard rows on rolling hills, with Sahyadri peaks in the distance.

**A · Photo:**

```text
Cinematic landscape photograph of vineyards near Nashik, Maharashtra, at golden hour: long straight rows of grapevines over gentle rolling hills, a lake in the middle distance, flat-topped Sahyadri peaks on the horizon. Golden hour turning to dusk; the sky graded from mango and coral near the horizon up to magenta and deep plum-purple; warm, rich, natural colours with soft contrast; cinematic colour grade. 50 mm, high detail, 16:10. No text, no watermark, no logos or shop signs, no brand names, no close-up faces (distant small figures at most), no fisheye, no borders.
```

**B · Art:**

```text
Layered paper-cut art, a papercraft diorama made of dark plum craft paper with cut layers in deep purple, wine, magenta, coral, mango and sun yellow; soft shadows between layers; small hand-drawn chalk doodle accents; art-book illustration; textured paper grain. Curving rows of paper vines across rolling hills, grape-bunch doodles, distant mountains, a warm setting sun. 16:10. No text, no watermark, no logos or shop signs, no brand names, no close-up faces (distant small figures at most), no fisheye, no borders.
```

## 11. Shirdi · `shirdi`

**View:** a temple town at dusk, with warm lamps and marigolds. Prefer the owner's real photo here (see the top of this file).

**A · Photo:**

```text
Cinematic photograph of a temple town in Shirdi, Maharashtra, at dusk: the white temple complex glowing with warm lamps, marigold garlands, a calm courtyard, the sky after sunset. Golden hour turning to dusk; the sky graded from mango and coral near the horizon up to magenta and deep plum-purple; warm, rich, natural colours with soft contrast; cinematic colour grade. 35 mm, high detail, respectful and calm, 16:10. No text, no watermark, no logos or shop signs, no brand names, no close-up faces (distant small figures at most), no fisheye, no borders.
```

**B · Art:**

```text
Layered paper-cut art, a papercraft diorama made of dark plum craft paper with cut layers in deep purple, wine, magenta, coral, mango and sun yellow; soft shadows between layers; small hand-drawn chalk doodle accents; art-book illustration; textured paper grain. A white temple silhouette with glowing lamps, marigold garlands and flowers, small oil lamps in the foreground, a soft dusk sky. 16:10. No text, no watermark, no logos or shop signs, no brand names, no close-up faces (distant small figures at most), no fisheye, no borders.
```

## 12. North Goa · `north-goa`

**View:** from an old laterite fort on a hill over Vagator's red cliffs and beach, with a river mouth and palm groves.

**A · Photo:**

```text
Cinematic photograph from the laterite walls of an old hilltop fort in North Goa looking down at Vagator: red laterite and dark basalt cliffs, a sandy cove, the river mouth and coconut palm groves stretching north along the coast. Golden hour turning to dusk; the sky graded from mango and coral near the horizon up to magenta and deep plum-purple; warm, rich, natural colours with soft contrast; cinematic colour grade. 24 mm, high detail, 16:10. No text, no watermark, no logos or shop signs, no brand names, no close-up faces (distant small figures at most), no fisheye, no borders.
```

**B · Art:**

```text
Layered paper-cut art, a papercraft diorama made of dark plum craft paper with cut layers in deep purple, wine, magenta, coral, mango and sun yellow; soft shadows between layers; small hand-drawn chalk doodle accents; art-book illustration; textured paper grain. Old fort walls in the foreground, red paper cliffs, a curving cove, palm groves, a big low sun over the sea. 16:10. No text, no watermark, no logos or shop signs, no brand names, no close-up faces (distant small figures at most), no fisheye, no borders.
```

## 13. South Goa · `south-goa`

**View:** a quiet palm-fringed bay with golden sand, fishing canoes and a wooded headland.

**A · Photo:**

```text
Cinematic landscape photograph of a quiet beach in South Goa: wide golden sand, a line of coconut palms, gentle surf, a couple of wooden fishing canoes, a green wooded headland closing the bay. Golden hour turning to dusk; the sky graded from mango and coral near the horizon up to magenta and deep plum-purple; warm, rich, natural colours with soft contrast; cinematic colour grade. 35 mm, high detail, 16:10. No text, no watermark, no logos or shop signs, no brand names, no close-up faces (distant small figures at most), no fisheye, no borders.
```

**B · Art:**

```text
Layered paper-cut art, a papercraft diorama made of dark plum craft paper with cut layers in deep purple, wine, magenta, coral, mango and sun yellow; soft shadows between layers; small hand-drawn chalk doodle accents; art-book illustration; textured paper grain. A quiet cove between two wooded headlands, a small fishing canoe, palms and a hammock, calm layered waves. 16:10. No text, no watermark, no logos or shop signs, no brand names, no close-up faces (distant small figures at most), no fisheye, no borders.
```

## 14. Calangute · `calangute`

**View:** a long, wide, lively beach with shack umbrellas and parasailing chutes in the sky.

**A · Photo:**

```text
Cinematic aerial photograph of Calangute beach, North Goa: a long wide sandy beach, rows of colourful beach umbrellas and loungers in front of beach shacks, rolling waves, a few parasailing chutes in the sky, palms behind the shore. Golden hour turning to dusk; the sky graded from mango and coral near the horizon up to magenta and deep plum-purple; warm, rich, natural colours with soft contrast; cinematic colour grade. Drone view, high detail, 16:10. No text, no watermark, no logos or shop signs, no brand names, no close-up faces (distant small figures at most), no fisheye, no borders.
```

**B · Art:**

```text
Layered paper-cut art, a papercraft diorama made of dark plum craft paper with cut layers in deep purple, wine, magenta, coral, mango and sun yellow; soft shadows between layers; small hand-drawn chalk doodle accents; art-book illustration; textured paper grain. Rows of paper beach umbrellas, rolling waves, a surfboard, a parasail in the sky, palms behind the beach. 16:10. No text, no watermark, no logos or shop signs, no brand names, no close-up faces (distant small figures at most), no fisheye, no borders.
```

## 15. Baga · `baga`

**View:** the creek meeting the sea, beach shacks with string lights at dusk, and a rocky headland.

**A · Photo:**

```text
Cinematic landscape photograph of Baga, North Goa, at dusk: the Baga creek curving out to meet the sea, beach shacks with warm string lights along the sand, a rocky green headland to the north, wet sand reflecting the glowing sky. Golden hour turning to dusk; the sky graded from mango and coral near the horizon up to magenta and deep plum-purple; warm, rich, natural colours with soft contrast; cinematic colour grade. 24 mm, high detail, 16:10. No text, no watermark, no logos or shop signs, no brand names, no close-up faces (distant small figures at most), no fisheye, no borders.
```

**B · Art:**

```text
Layered paper-cut art, a papercraft diorama made of dark plum craft paper with cut layers in deep purple, wine, magenta, coral, mango and sun yellow; soft shadows between layers; small hand-drawn chalk doodle accents; art-book illustration; textured paper grain. A beach hut with string lights, a creek curving into the sea, a palm tree, lanterns, music-note doodles, the first stars. 16:10. No text, no watermark, no logos or shop signs, no brand names, no close-up faces (distant small figures at most), no fisheye, no borders.
```

## 16. Panaji · `panaji`

**View:** the Mandovi river waterfront at dusk, colourful Latin-quarter houses, and a white church with zig-zag steps.

**A · Photo:**

```text
Cinematic photograph of Panaji, Goa, at dusk: the wide Mandovi river with the city's waterfront lights reflected in it, colourful Portuguese-era houses with tiled roofs on the hillside, a white church with a zig-zag staircase. Golden hour turning to dusk; the sky graded from mango and coral near the horizon up to magenta and deep plum-purple; warm, rich, natural colours with soft contrast; cinematic colour grade. 35 mm, high detail, 16:10. No text, no watermark, no logos or shop signs, no brand names, no close-up faces (distant small figures at most), no fisheye, no borders.
```

**B · Art:**

```text
Layered paper-cut art, a papercraft diorama made of dark plum craft paper with cut layers in deep purple, wine, magenta, coral, mango and sun yellow; soft shadows between layers; small hand-drawn chalk doodle accents; art-book illustration; textured paper grain. A row of colourful paper houses with tiled roofs, a white church on steps, a river with a small boat, street lamps, a big setting sun. 16:10. No text, no watermark, no logos or shop signs, no brand names, no close-up faces (distant small figures at most), no fisheye, no borders.
```

## 17. Palolem · `palolem`

**View:** a crescent bay lined with coconut palms, beach huts, wooden boats and a small wooded island.

**A · Photo:**

```text
Cinematic aerial photograph of Palolem beach, South Goa: a perfect crescent-shaped bay with calm turquoise water, a dense line of coconut palms, colourful wooden beach huts among the trees, wooden fishing boats on the sand, a small forested island at the northern end. Golden hour turning to dusk; the sky graded from mango and coral near the horizon up to magenta and deep plum-purple; warm, rich, natural colours with soft contrast; cinematic colour grade. Drone view, high detail, 16:10. No text, no watermark, no logos or shop signs, no brand names, no close-up faces (distant small figures at most), no fisheye, no borders.
```

**B · Art:**

```text
Layered paper-cut art, a papercraft diorama made of dark plum craft paper with cut layers in deep purple, wine, magenta, coral, mango and sun yellow; soft shadows between layers; small hand-drawn chalk doodle accents; art-book illustration; textured paper grain. A crescent paper bay lined with palms and huts, wooden canoes, a small island, a crescent moon rising beside the setting sun. 16:10. No text, no watermark, no logos or shop signs, no brand names, no close-up faces (distant small figures at most), no fisheye, no borders.
```
