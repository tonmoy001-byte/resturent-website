# Photo sources

All photos are from [Pexels](https://www.pexels.com/license/) (Pexels License:
free to use, including commercially; attribution not required). They are
sample photos for this concept — replace them with the restaurant's own
photos before launch. Files were resized locally (max 1600px wide) and
metadata stripped; no other edits.

| File | Pexels photo | Source URL used |
|---|---|---|
| `assets/chef-plating.jpg` | 2403392 | https://images.pexels.com/photos/2403392/pexels-photo-2403392.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940 |
| `assets/hero-room.jpg` | 26729400 | https://images.pexels.com/photos/26729400/pexels-photo-26729400.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940 |
| `assets/dish-grill.jpg` | 13990470 | https://images.pexels.com/photos/13990470/pexels-photo-13990470.jpeg?auto=compress&cs=tinysrgb&w=1260&h=750&dpr=1 |
| `assets/dish-pasta.jpg` | 750072 | https://images.pexels.com/photos/750072/pexels-photo-750072.jpeg?auto=compress&cs=tinysrgb&dpr=3&h=750&w=1260 |
| `assets/dish-pasta2.jpg` | 17804215 | https://images.pexels.com/photos/17804215/pexels-photo-17804215.jpeg?auto=compress&cs=tinysrgb&w=1200&h=800&fit=crop&crop=entropy |
| `assets/dish-dessert.jpg` | 12622394 | https://images.pexels.com/photos/12622394/pexels-photo-12622394.jpeg?auto=compress&cs=tinysrgb&w=750 |
| `assets/drinks.jpg` | 34125552 | https://images.pexels.com/photos/34125552/pexels-photo-34125552/free-photo-of-rey-buerrito.jpeg?auto=compress&cs=tinysrgb&w=800&loading=lazy |
| `assets/kitchen-flame.jpg` | 6897406 | https://images.pexels.com/photos/6897406/pexels-photo-6897406.jpeg?auto=compress&cs=tinysrgb&w=750 |

Photo page pattern: `https://www.pexels.com/photo/<id>/`

Font: Instrument Sans via Taste Skill `font.css`, licence in `OFL.txt`.
Design: Taste Skill 2.6 (Award Design Kit), "light" direction.

Note (2026-12-24 push): the GitHub connector used for the first push can
only write text files, not JPGs, so `index.html` currently loads these
photos from the Pexels CDN URLs above. Local copies are kept in `assets/`
in the working folder; upload that folder to the repo and switch the
`src` values back to `assets/...` to self-host them.
