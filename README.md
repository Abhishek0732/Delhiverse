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
| `E` | Enter / Exit Delhi Cruiser vehicle |
| `R` | Reset vehicle upright if stuck |
| `T` | Cycle Golden Hour / Dusk / Night |
| `M` | Start next Central Delhi mission |
| `Mouse / Wheel` | Orbit camera & zoom |
| `Esc` | Release mouse / toggle pause |
