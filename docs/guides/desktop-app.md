# Desktop app

The desktop app is the easiest way to use Orbs on your own Windows PC or Mac. It needs no Docker, no terminal and no account with anyone: install it, open it and start chatting. Everything runs and stays on your computer.

## Download

Get the latest version from the [releases page](https://github.com/stijntersteege/orbs/releases/latest):

| Your computer | File |
| --- | --- |
| Windows 10 or 11 | `Orbs-Windows-x64-setup.exe` |
| Mac with Apple silicon (M1 and newer) | `Orbs-macOS-AppleSilicon.dmg` |
| Mac with an Intel processor | `Orbs-macOS-Intel.dmg` |

Not sure which Mac you have? Open the Apple menu and choose **About This Mac**. If it says *Chip: Apple M…*, take the Apple silicon download.

## Install on Windows

1. Open `Orbs-Windows-x64-setup.exe`.
2. Windows may show **Windows protected your PC**. Orbs is free and not code-signed, so Windows does not recognise it yet. Click **More info**, then **Run anyway**.
3. Follow the installer. It installs Orbs for you only, so it does not ask for administrator rights.
4. Open **Orbs** from the Start menu.

## Install on a Mac

1. Open the `.dmg` file and drag **Orbs** into **Applications**.
2. Open Orbs from Applications. The first time, macOS says it cannot verify the app, because Orbs is not signed with a paid Apple developer account. Click **Done**.
3. Open **System Settings > Privacy & Security**, scroll down to the message about Orbs and click **Open Anyway**. Confirm with your password or Touch ID.
4. Orbs opens. From now on it opens normally.

If macOS says Orbs **is damaged and can't be opened**, the download was quarantined. Open **Terminal** and run this once, then open Orbs again:

```bash
xattr -cr /Applications/Orbs.app
```

## First steps

Orbs opens with a demo orb called Pip and the Echo model, so you can look around without a key. Then:

1. Under **Models**, add a model: an API key from OpenRouter, OpenAI, Anthropic or Google, or a model that runs on your own computer with [Ollama](https://ollama.com) or [LM Studio](https://lmstudio.ai).
2. Make your first orb, choose what it can read and start chatting.

[Using Orbs](using-orbs.md) is a tour of everything an orb can do.

You do not need a password: the app signs you in by itself. You can change your name under **Account**. To use Orbs from your phone or share it with others, run it on a server with Docker instead ([self-hosting](self-hosting.md)).

## Your data

Orbs keeps everything in one folder on your computer:

| | Data | Logs |
| --- | --- | --- |
| Windows | `%APPDATA%\io.github.stijntersteege.orbs` | `%LOCALAPPDATA%\io.github.stijntersteege.orbs\logs` |
| Mac | `~/Library/Application Support/io.github.stijntersteege.orbs` | `~/Library/Logs/io.github.stijntersteege.orbs` |

The data folder holds `orbs.db`: your orbs, chats, files and (encrypted) keys. To back it up, quit Orbs and copy that file. To move to another computer, put the copy in the same folder there before you first open Orbs.

## Update

When a new version is out, Orbs shows a notice in the bottom-right corner. **Install and restart** downloads it, checks that it really comes from the Orbs project, installs it and opens Orbs again; it takes a minute and your data stays where it is. On Windows the installer shows a progress window while it works. **Download** gets the installer instead, if you would rather install it yourself the same way as the first time. **What's new** opens the release notes, and **Later** keeps that version quiet until the next one.

Under **Settings > General > Updates** you see which version you have, can **Check now**, **Install and restart**, and turn the automatic check off. Orbs then only looks for updates when you ask. The check asks GitHub which version is the newest; nothing about you is sent.

Orbs 1.2 and earlier cannot install updates themselves: download the new version once, and from then on Orbs updates in place.

## Uninstall

- **Windows:** **Settings > Apps > Installed apps > Orbs > Uninstall**.
- **Mac:** drag Orbs from Applications to the Bin.

Uninstalling keeps your data. Delete the data folder above as well to remove everything.

## Troubleshooting

- **Orbs could not start.** Quit Orbs (on a Mac with **Cmd+Q**) and open it again. If it keeps happening, [report a bug](https://github.com/stijntersteege/orbs/issues/new/choose) and attach `server.log` from the logs folder.
- **A local model does not answer.** Check that Ollama or LM Studio is running, and use its address on this computer, such as `http://localhost:11434/v1` for Ollama.
- **"You were signed out".** Quit Orbs and open it again; it signs you back in.

## How it works

The app is a small [Tauri](https://tauri.app) window (`desktop/`) around the normal Orbs server. When it opens, it starts the bundled server, a self-contained .NET build with the web client inside, so nothing else needs to be installed. The server listens on `127.0.0.1` only, so other computers cannot reach it. It runs with SQLite in the data folder, local network addresses allowed (for Ollama and LM Studio), and local MCP servers allowed.

The app creates a random launch token each time it starts and passes it to the server. Its window uses that token once to sign in as the person at the computer: the first admin account, created without a password on the first launch. Other programs on the computer do not know the token, so they cannot sign in. The server watches the app and stops when it quits, also when it crashes.

In-place updates use Tauri's [updater](https://v2.tauri.app/plugin/updater/). The app reads `latest.json` from the newest GitHub release, downloads the package for this computer and checks its signature against the public key in `desktop/src-tauri/tauri.conf.json` before installing, so a changed or foreign download is refused. The web app asks for the install through one app command, `install_update`; the app grants it to the server's own address in its own window only, and to nothing else. Before installing, the app stops the server, so the installer can replace its files.

### Build it yourself

You need the .NET 10 SDK, Node.js 24 with pnpm, and [Rust](https://rustup.rs) with the [Tauri prerequisites](https://tauri.app/start/prerequisites/) for your system.

```bash
cd frontend && pnpm install && cd ..
cd desktop
pnpm install
pnpm prepare-server   # builds the web client and a self-contained server into desktop/server
pnpm dev              # opens the app (debug build)
pnpm build            # makes an installer in src-tauri/target/release/bundle
```

`pnpm build` leaves out the signed update packages, which need the project's private signing key. Your own build installs and runs normally; it just cannot install updates in place.

Release builds come from [`.github/workflows/desktop.yml`](../../.github/workflows/desktop.yml). Every version tag builds the Windows and both macOS downloads and attaches them to the GitHub release. You can also start that workflow by hand under **Actions > Desktop app** to try a build without releasing. With the signing secrets set, it also signs the update packages and writes `latest.json`; [CONTRIBUTING.md](../../CONTRIBUTING.md#releasing) explains the one-time key setup.
