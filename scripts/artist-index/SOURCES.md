# Artist tag statistics

The index uses only tag metadata, with no source images. It combines StoryAura's artist names and a post snapshot encoded by Shio-Koube. Statistics include all ratings. Single-artist work only. Filtering, vocabulary selection and reliability weighting are described by the build scripts and the browser matcher.

* [StoryAura artist CSV](https://huggingface.co/datasets/StoryAura/Danbooru-Dataset-csv/blob/53cb576fa9e765a1f685f6c76f20461f358f731a/danbooru_artist_tags.csv), MIT notice in public/licenses/storyaura.txt
* [Shio-Koube Danbooru 2026](https://huggingface.co/datasets/Shio-Koube/danbooru2026-tags-uint32/tree/e925d4672e7a9e1ae8eed324c1ed1a680cde16dd), encoded from nyanko-devs/danbooru2026. Use danbooru2026_tags_uint32.tar.zst.

Run build.py in an empty scratch folder with these two inputs named artists.csv and raw.tar.zst, Python zstandard and g++ on little-endian Linux. The code expects this snapshot's NumPy v1 uint32 layout. Generated assets are already included under public/engine.
