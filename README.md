# Sundown Drive

Drive through thirteen countries or visit Montréal’s fictional Old Port in an emerald roadster. In Montréal, open **Through time** to revisit the waterfront on another date.

## Play locally

From this directory, run `python -m http.server 8768 --bind 127.0.0.1 --directory dist`. Open the [world tour](http://127.0.0.1:8768/) or [Montréal](http://127.0.0.1:8768/?drive=montreal). Click a start button to enable audio. Use arrows or WASD to drive, Esc to pause, Y for the calendar and V to mute. Saves stay in browser storage. Export the calendar before changing hosts or ports.

Fast turns and passing lights can cause rapid brightness changes. Try [reduced motion and softer lighting](http://127.0.0.1:8768/?drive=montreal&motion=reduced&light=soft).

## Static release

Version 16.0.3 runs directly from `dist/`. Keep filename case, file bytes and the script order in `index.html` intact. The manual Pages workflow checks this directory against `site.sha256` before packaging its contents. Only run it on the approved default branch after distribution permissions and site visibility have been reviewed.

## Credits

The in-game credits include map, skyline, surface and model sources. [EOxCloudless](https://cloudless.eox.at/) by EOX IT Services GmbH contains modified Copernicus Sentinel data from 2016 and 2017. Mosaic tiles were assembled, compressed and overlaid with illustrated routes under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

[Downtown Miami Night Skyline from Watson Island](https://commons.wikimedia.org/wiki/File:Downtown_Miami_Night_Skyline_from_Watson_Island.jpg) by Daniel Christensen and its curved, colour-graded projection with faded edges are shared under [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). [Poly Haven](https://polyhaven.com/license) supplied CC0 surfaces and objects. The [font directory](dist/fonts/) includes the five font licenses.

The game incorporates artwork, radio and effects from Sundown Drive v13 and materials adapted from supplied glove, roadster and waterfront images. The optional Septembers screening uses an instrumental generated with OpenAI Sound. Individual asset licenses apply.
