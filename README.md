# DelhiVerse

Browser-based 3D open-world exploration and driving game set in Delhi NCR (Prototype 0.1 — India Gate & Kartavya Path foundation).

## Running with Docker (No Host Installs Required)

Make sure Docker Desktop is running, then from `D:\Game\delhiverse`:

```powershell
docker compose up --build
```

Open `http://localhost:5175` in Chrome, Edge, or Firefox.

### Useful Container Commands

```powershell
# Typecheck and production build
docker compose run --rm frontend npm run build

# Run unit tests
docker compose run --rm frontend npm test

# Stop and remove containers
docker compose down
```

## Controls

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
| `F3` | Toggle debug telemetry overlay (FPS, coordinates, vehicle) |
| `Esc` | Release mouse / toggle pause |

### Mobile & Tablet Touch Controls

DelhiVerse adapts automatically on touch-capable screens (configurable in **Settings -> Touch Controls**: `Auto`, `Always`, or `Off`, with opacity and joystick scale sliders):

- **Left Thumb:** Virtual analog joystick on foot; **Left / Right** steering buttons when driving.
- **Right Thumb:** **Sprint / Jump / Enter** on foot; **Gas / Brake / Handbrake / Horn / Exit / Reset / Cam / FM** when driving.
- **Drag / Pinch Anywhere:** Drag to orbit the camera; two-finger pinch to zoom.
- **Top Quick Bar:** One-tap buttons for Time, Weather, Garage, Missions, and Pause.

## Audio Attribution

- *Naraina*, *Jalandhar*, and *Dhaka* by Kevin MacLeod ([incompetech.com](https://incompetech.com/)), licensed under Creative Commons: By Attribution 4.0 License.
