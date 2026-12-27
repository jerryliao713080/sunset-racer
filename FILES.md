# What each file does

Plain JavaScript, no build step. Everything hangs on one object, `window.G`. Comments in the code are in English; the game's own sentences are written in Traditional Chinese and translated in `lang/`.

**Page and language**

- `index.html`: the page, the interface and the loading sequence
- `i18n.js`, `lang/`: picks the language. In `lang/`, the left side is the original sentence and the right side its translation; anything missing is shown in Chinese
- `stage.js`: the wet tarmac behind the menu. It is all the game loads when it opens; a track is read when a race on it starts, and the one before it is dropped
- `game.js`: driving, rivals, cameras, garage and scoring
- `three.module.min.js`: [Three.js](https://threejs.org/) r170 (MIT), used when the copy on the CDN cannot be loaded

**Tracks and scenery**

- `tracks.js`: the list of tracks, their light and difficulty, and switching between them
- `track.js`: builds road, terrain, sea and sky from a track's data
- `kit.js`: trees, stands, barriers, flags and start gantries shared by all tracks
- `trees.js`, `tex/`: trees and scanned surfaces (asphalt, grass, rock, tiles, plaster), downloaded when a track needs them. Half-size pictures come first (`tex/s/`, `tex/tr-*.js`); the full ones (`tex/*.js`, `tex/h/`) replace them while the menu is open
- `sw.js`: keeps downloaded files on the device, so later starts need almost no data. `files.js` holds a mark of each file's content (made by a script), so a new version only downloads what changed
- `crowd.js`, `people.js`: spectators. Near ones are 3D people, far ones are pictures of the same people
- `weather.js`: light, grip, snow cover and falling rain or snow
- `quake.js`: rockfall and earthquakes
- `tracks/`: course, buildings, scene, sky and thumbnail of each track, downloaded when chosen (`scene-*.js` holds the scenery). Among them:
  - `road-hill.js`: roads cut into a mountainside; `summit-wuling.js`, `cross-marks.js`, `coast-marks.js`: landmarks of Wuling, the Cross-Island Highway and the Qingshui coast; `pit-park.js`: pit buildings and paddocks
  - `street-tw.js`: streets of Banqiao and Taipei: arcades, signs, scooters, taxis, buses and road markings
  - `landmarks-tw.js`, `metro-tw.js`, `wenhua-tw.js`, `fuzhong-tw.js`, `guanqian-tw.js`: Banqiao's landmarks, the metro line and its streets
  - `landmarks.js`, `lm-kit.js`, `lm-taipei.js`, `lm-tokyo.js`, `lm-paris.js`, `lm-sf.js`: landmarks of Taipei, Tokyo, Paris and San Francisco, and the parts they share

**Cars and driving**

- `cars.js`: the 12 cars, their performance, the online setups and the trim table that keeps those fair
- `cars/`: 3D models. `-lo` is the light version for rivals. Downloaded when a car is chosen
- `car.js`: loads the models and handles paint, windows, lights and wheels
- `cockpit.js`, `cabin/`: the cockpit view with a turning wheel, live gauges and mirror
- `physics.js`: tyre grip, centrifugal force, gravity, suspension and weight transfer
- `street.js`: street traffic, police, collisions, flying parts and slow motion
- `crash.js`: damage to your own car, rolling over, and getting back on the road

**Picture and sound**

- `core.js`: shared tools, materials and noise textures
- `post.js`: ambient occlusion, wet-road reflections, bloom, film colours, and anti-aliasing over several frames
- `engine.js`, `snd/`: the engine sound player and recordings of real cars for each type of engine
- `sound.js`: gear changes, rivals, wind, tyres and mixing
- `music.js`, `music/`: background music, downloaded when played

**Modes, progress and online play**

- `modes.js`: ways to play, speed cameras, drift zones, short boost, blacklist, ghosts and challenge links
- `season.js`, `map.js`: cups, points and the world map
- `story.js`, `script.js`, `story/`: the story, its script and its pictures
- `profile.js`: driver profile and records
- `save.js`: saved data, merging of progress from several open tabs, and the link that carries progress to another browser
- `star.js`: the star button and the GitHub star count
- `net.js`: room list, rooms and race synchronisation
- `link.js`: the connection layer (relays, signatures, WebRTC), bundled from `link.src.js` with `npx esbuild link.src.js --bundle --minify --format=iife --target=es2020 --outfile=link.js`; needs `@noble/secp256k1` (MIT, Paul Miller)

**About the project**

- `LICENSE.md`, `NOTICE.md`, `CREDITS.md`: licence, what keeps its own licence, and the authors and sources
