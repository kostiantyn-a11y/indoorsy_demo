# Indoorsy: the trailer

A looping, auto-playing trailer page for Indoorsy, built for an iPad Pro in landscape. It is a web page, not a video: one HTML file, one stylesheet, one script, no build step and nothing loaded from other hosts.

Running time is about two and a half minutes, then it loops.

## Put it on GitHub Pages

The workflow in `.github/workflows/pages.yml` publishes the site on every push to `main`, and can be run by hand from the Actions tab.

It needs **Settings → Pages → Source** set to **GitHub Actions**. The page is then live at `https://<owner>.github.io/indoorsy_demo/`.

To publish from another branch as well, add it to the workflow's `branches` list and allow it under **Settings → Environments → github-pages → Deployment branches**.

Pages on a private repository needs a paid GitHub plan; on a free plan the repository has to be public. Either way, a Pages site can be opened by anyone who has the URL.

## Run it on the iPad

1. Open the URL in Safari, then **Share → Add to Home Screen**. Launch it from the Home Screen icon: that removes Safari's bars and gives the trailer the whole display.
2. Hold the iPad in landscape.
3. The page asks iPadOS to keep the screen awake. For a long unattended run, also set **Settings → Display & Brightness → Auto-Lock → Never** and keep it on power.
4. Turn **Low Power Mode** off (Settings → Battery). With it on, Safari draws at half the frame rate and the motion looks choppy.
5. Optional, for a stand: **Settings → Accessibility → Guided Access** locks the iPad to the trailer.

After the trailer has loaded once with a connection, the iPad keeps a copy. If the venue Wi-Fi drops, or the page is reloaded with no network, it still plays. When there is a connection, the page always loads the latest version.

The page is silent by design.

## Controls

| Action | Touch | Keyboard |
|---|---|---|
| Pause / resume | tap the middle | Space |
| Next scene | tap the right edge | → |
| Previous scene (or restart the current one) | tap the left edge | ← |
| Fullscreen (desktop browsers) | | F |

URL options: `?scene=pitch` (or a number) starts at a scene, `?t=42` starts at a time in seconds, `?paused=1` loads paused, `?motion=full` ignores the device's Reduce Motion setting, `?motion=reduced` forces the calmer version.

Scene names, in order: `rating`, `open`, `problem`, `turn`, `events`, `forum`, `moments`, `rewards`, `heist`, `brought`, `pitch`, `club`, `title`, `stinger`.

## Changing things

- **Copy** lives in `index.html`, one `<section class="scene">` per scene. Big headlines are `<h2 class="slam" data-fit="each">` with one `<span class="ln">` per line; every line is scaled to the width in `data-w`, so a longer line simply gets smaller type.
- **Timing and motion** live in `js/trailer.js`, one function per scene in the `scenes` object. Scene lengths are the second argument of each `scene(...)` call. The four app-screen slides are the exception: their length is worked out from the amount of copy on them (`readTime`), so editing that copy retimes the slide.
- **Colours and layout** live in `css/trailer.css`. The stage is a fixed 1366 × 1024 canvas that is scaled to fit the screen.
- After changing the stylesheet or the script, raise the `?v=` number on both in `index.html`. Browsers keep those two files for a while, and the number makes them fetch the new pair together with the new page.
- The QR code and the address on the last card point at `https://getindoorsy.com/`. To change the QR, replace `assets/brand/qr.svg`.

To preview on a computer, open `index.html` in a browser.

## What is in here

```
index.html              scenes and copy
css/trailer.css         styles
js/trailer.js           timeline, controls, wake lock
js/vendor/gsap/         GSAP 3.15 (core, SplitText, CustomEase)
fonts/                  Anton, Marcellus, Red Hat Display
assets/                 illustrations, app screens, icons, brand marks
sw.js                   offline copy: network first, stored copy when the network fails
manifest.webmanifest    Home Screen install settings
CREDITS.md              sources and licences
```
