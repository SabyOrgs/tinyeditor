# Pixel Camp

The TinyCodeCamp library contains 204 sprites with 486 editable SVG costumes, 27 backdrops and 42 sounds. The character and scenery illustrations were produced with generative art tools and converted to pixel grids. Game controls, scoring tiles and educational graphics were constructed on pixel grids. This library is distributed under GPL-3.0 with the editor.

Edit the named SVG and PNG files in `scripts/pixel-camp`. Sprite files use `Name-pose.svg`. Set tags, pose order and sounds in `scripts/catalog.json`. Run `node scripts/make-library.mjs` from the editor root. This writes the hashed assets, library indexes and default project references. Keep old hashed files available for existing projects.

In the school repository run `php bin/build-library.php` then `php bin/build-content.php` to sync library files and regenerate bundled projects.
