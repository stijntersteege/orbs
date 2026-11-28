# 7. Deployment view

## Docker Compose (reference deployment)

```mermaid
flowchart LR
  subgraph Host[Docker host]
    subgraph orbs[container: orbs]
      K[Kestrel :8080<br/>API + static web app]
    end
    subgraph db[container: db]
      PG[(PostgreSQL 17)]
    end
    V1[(volume: db-data)]
    PG --- V1
    K -->|5432| PG
  end
  RP[Reverse proxy<br/>HTTPS] --> K
  Phone[Browser / app] --> RP
```

| Element | Image | Notes |
| --- | --- | --- |
| `orbs` | built from `Dockerfile` (`ghcr.io/stijntersteege/orbs`) | Multi-stage: Node builds the web app, the .NET SDK publishes the API, the runtime is `aspnet:10.0-alpine` running as the non-root `app` user. Health check on `/health`. |
| `db` | `postgres:17-alpine` | Data in the `db-data` volume. Port bound to `127.0.0.1` for local development only. |

## Single container (SQLite)

`docker run -p 8080:8080 -v orbs-data:/data ghcr.io/stijntersteege/orbs` stores everything in `/data/orbs.db`. Good for one person on one machine.

## Desktop app (Windows, macOS)

A Tauri shell (`desktop/`) bundles a self-contained build of the API with the web client in `wwwroot`. On launch it starts that server as a child process on `127.0.0.1` (port 47800, or any free port), with SQLite in the per-user app-data folder, and points its window at it. A random launch token, passed in `Orbs:Desktop:LaunchToken`, signs the window in once (`GET /api/auth/desktop`) as the first admin, which is created without a password. `Orbs:Desktop:ParentProcessId` makes the server stop when the app is gone. See the [desktop app guide](../guides/desktop-app.md).

## Development

| Process | Command | Port |
| --- | --- | --- |
| API | `make dev-api` | 5080 (SQLite in `backend/src/Orbs.Api/orbs.db`) |
| Web app | `make dev-web` | 5173, proxies `/api` and `/health` to 5080 |
| PostgreSQL (optional) | `docker compose up -d db` | 5432 |

## Mobile

The Capacitor shells bundle the built web app (`frontend/dist`) and talk to the server address saved in the app settings. See the [mobile guide](../guides/mobile.md).

## Releases

A `v*.*.*` tag runs the release workflow: multi-architecture image (amd64, arm64) to GHCR, tagged with the version, `major.minor` and `latest`, plus GitHub release notes. The same tag builds the desktop app (`desktop.yml`): an NSIS installer for Windows x64 and DMGs for Apple silicon and Intel Macs, attached to the release. They are not code-signed.
