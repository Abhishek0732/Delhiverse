# DelhiVerse

Browser-based 3D open-world exploration and driving game set in Delhi NCR, playable directly in desktop, mobile, and tablet browsers with zero backend required.

## Features

- **Delhi NCR Map:** Explore Kartavya Path, India Gate, Secretariat wings, Janpath, Red Fort, Chandni Chowk, Metro stations, Delhi Mall, Yamuna Bridge, and Noida Sector 18 with distance-based outer-district streaming and a live minimap + road-graph route guidance.
- **4 Drivable Vehicles & Garage:** Cruiser, Sedan, Auto-Rickshaw, and DTC Bus with distinct handling profiles, automatic gear indicator (`P/R/N/1-5`), brake/turn lights, horn, 1st/3rd-person camera toggle, and an interactive 3D Garage with paint customization and XP unlocks.
- **Missions & Local Progression:** 8 data-driven Central Delhi missions (`landmark-visit`, `passenger-drop`, `city-delivery`, `checkpoint-drive`, `free-exploration`) with ₹ Rupee & XP rewards, best completion times, and district discovery bonuses.
- **AI Traffic & Pedestrians:** Signal-obeying traffic and zebra-crossing pedestrians with density presets (`Low` / `Medium` / `High`).
- **Atmosphere, Weather & Audio:** Smooth Golden Hour / Dusk / Night transitions, Clear / Haze / Rain weather with wet-road shading, Car FM radio, Web Audio engine/horn/city ambience, and separate Master / Music / Effects volume controls.
- **Cross-Platform Touch Controls:** Auto-detected multi-touch controls (analog virtual joystick on foot, steering/pedals when driving, drag-to-look, pinch-to-zoom, quick action bar) plus safe-area insets and portrait orientation hints.
- **Local Save System:** Versioned `IndexedDB` + `LocalStorage` persistence for progress & settings, `Continue Saved Game`, confirmed `New Game` reset, and downloadable `.json` backup export/import.

---

## Requirements & Running Locally

### Option 1: Docker (Recommended — No Host Node Install Needed)

```bash
docker compose up --build
```

Open `http://localhost:5175` in Chrome, Edge, Firefox, or Safari.

```bash
# Run unit tests (Vitest)
docker compose run --rm frontend npm test

# Typecheck and build static production bundle
docker compose run --rm frontend npm run build

# Stop containers
docker compose down
```

### Option 2: Local Node.js (Node 20+)

```bash
cd frontend
npm ci
npm run dev
```

---

## Controls

### Desktop (Keyboard & Mouse)

| Input | Action |
| :--- | :--- |
| Click 3D View | Lock pointer for mouse look |
| `W / A / S / D` | Move on foot or drive/steer vehicle |
| `Shift` | Sprint (on foot) |
| `Space` | Jump (on foot) / Handbrake (driving) |
| `E` | Enter / Exit any vehicle (Cruiser, Sedan, Auto, DTC Bus) |
| `H` | Honk vehicle horn |
| `C` | Toggle 1st-person / 3rd-person camera (when driving) |
| `G` | Open Vehicle Garage |
| `R` | Reset vehicle upright if stuck |
| `T` | Cycle Golden Hour / Dusk / Night |
| `V` | Cycle Clear / Haze / Rain weather |
| `M` | Start next Central Delhi mission |
| `N` | Switch Car FM song (when driving) |
| `U` | Mute / unmute music & audio |
| `Mouse / Wheel` | Orbit camera & zoom |
| `F3` | Toggle debug telemetry overlay (FPS, coordinates, draw calls, triangles) |
| `Esc` | Release mouse / toggle pause |

### Mobile & Tablet Touch Controls

DelhiVerse adapts automatically on touch-capable screens (configurable in **Settings -> Touch Controls**: `Auto`, `Always`, or `Off`, with opacity and joystick scale sliders):

- **Left Thumb:** Virtual analog joystick on foot; **Left / Right** steering buttons when driving.
- **Right Thumb:** **Sprint / Jump / Enter** on foot; **Gas / Brake / Handbrake / Horn / Exit / Reset / Cam / FM** when driving.
- **Drag / Pinch Anywhere:** Drag to orbit the camera; two-finger pinch to zoom.
- **Top Quick Bar:** One-tap buttons for Time, Weather, Garage, Missions, and Pause.

---

## Static Deployment

DelhiVerse builds to pure static files in `frontend/dist/` with relative asset paths (`base: './'`), requiring **no backend server**:

```bash
cd frontend
npm ci
npm run build
```

Deploy `frontend/dist/` to **GitHub Pages**, **Cloudflare Pages**, **Netlify**, or any static CDN. If hosting under a fixed subpath and you prefer an explicit base path, set `VITE_BASE_PATH=/your-subpath/` during `npm run build`.

---

## Known Limitations & Supported Browsers

- **Single-Player Offline-Capable Architecture:** No accounts, cloud sync, or multiplayer. Browser-local saves (`IndexedDB` / `LocalStorage`) stay on the device and do not automatically sync between phone, tablet, and desktop (use **Export/Import Save Backup (.json)** to transfer saves).
- **Supported Browsers:** Modern WebGL2-capable browsers (Desktop Chrome/Edge/Firefox/Safari, Android Chrome, iOS Safari).
- **Real-Device Touch Testing:** Desktop and mobile/tablet viewport rendering (`1280x720`, `390x844`, `844x390`) has been verified in headless Chromium; physical iOS Safari and Android Chrome playtesting is recommended before public release.

---

## Documentation & Roadmap

- [Roadmap Status](docs/ROADMAP.md)
- [Architecture Overview](docs/ARCHITECTURE.md)
- [QA & Performance Report](docs/QA_REPORT.md)
- [World & Asset Notes](docs/ASSETS.md)

---

## Contributing & License

- Pull requests should keep the frontend-only architecture intact and pass `npm test` and `npm run build` inside `frontend/` (automated via `.github/workflows/frontend-ci.yml`).
- Original source code is licensed under the [MIT License](LICENSE).
- **Audio Attribution:** *Naraina*, *Jalandhar*, and *Dhaka* by Kevin MacLeod ([incompetech.com](https://incompetech.com/)), licensed under Creative Commons: By Attribution 4.0 License (CC-BY 4.0).
