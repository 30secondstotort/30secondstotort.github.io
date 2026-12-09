# Oleg Batura, Lead Unity Developer

My portfolio: [30secondstotort.github.io](https://30secondstotort.github.io)

Every game card is a small interactive scene. Try to eat everything with the hole, shoo the ladybug away, or click on
Bowmasters and Tank Stars until something unusual flies out.

## How it is made

Plain HTML, CSS and JavaScript modules. No frameworks, no libraries and no build step: what is in the repository is what
the browser gets.

```
index.html      content and markup
css/            one file per part of the page
js/
  main.js       starts everything; maps the data-effect attribute of a card to its effect
  ui/           theme, navigation, videos, achievements
  effects/      one module or folder per animated card
  lib/          shared helpers: frame loop, canvas, WebGL, occlusion
assets/
  games/        a folder per game: icon, gameplay video with a poster, screenshots
  companies/    logos
  effects/      baked textures
  icons/        favicon and small shapes
cv.pdf
```

Some parts worth a look:

- [`js/effects/meadow`](js/effects/meadow): about 25 000 blades of grass in WebGL 2. Blades are instanced and bent in the
  vertex shader by the wind and by a grid of springs under the mouse. They are drawn front to back, so hidden pixels are
  skipped by the depth test.
- [`js/effects/hole-game`](js/effects/hole-game): a mini-game with combos. Only small canvases that follow the hole are
  redrawn every frame, never the whole card.
- [`js/lib/gpu-points.js`](js/lib/gpu-points.js): stars and dust computed in a vertex shader, with one draw call and no
  uploads per frame.
- [`js/ui/videos.js`](js/ui/videos.js): videos are loaded one by one ahead of the scroll, because two decoders starting
  together can freeze Safari.

Effects run only while they are on screen, skip whatever is hidden behind the phones, fall back to a 2D canvas or a still
picture without a GPU, and respect the reduced motion setting.

## Development

JavaScript modules need a server, so opening `index.html` as a file does not work.

```sh
npm install
npm start       # http://localhost:3000
npm run lint
npm run format
```

## Credits

Game art, videos, logos and trademarks belong to their owners and are shown here to present my work.
