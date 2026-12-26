<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/wordmark-dark.svg">
  <img src="./docs/wordmark-light.svg" alt="coderun" width="480">
</picture>

A Discord bot that runs your code in a locked-down Docker container.

<a href="#quick-start">Quick start</a> /
<a href="#languages">Languages</a> /
<a href="#how-it-works">How it works</a> /
<a href="DESIGN.md">Design</a>

</div>

## Features

- **20 languages** in one image
- **Separate timings** for compile and run, excluding container startup
- **Sealed runs:** no network, read-only filesystem, memory, CPU, process and time limits
- **stdin support** through an optional second field

## Languages

| Compiled                                                                     | Interpreted                                       |
| ---------------------------------------------------------------------------- | ------------------------------------------------- |
| C, C++, Rust, Go, Java, Kotlin, C#, TypeScript, Haskell, OCaml, Zig, Fortran | Python, JavaScript, Ruby, PHP, Perl, Lua, Bash, R |

Java code needs a class named `Main`.

## Quick start

You need [mise](https://mise.jdx.dev) and Docker. The first sandbox build downloads several toolchains
and produces an image of about 3.8 GB.

```bash
cp .env.example .env
```

Set `DISCORD_TOKEN` in `.env`. Set `DISCORD_GUILD_ID` to register `/run` in one server immediately.

```bash
mise install
```

```bash
mise run install
```

```bash
mise run start
```

## How it works

```mermaid
flowchart LR
  D[Discord /run] --> B[bot] --> C[fresh container] --> H[harness] --> P[your program]
```

Every run gets its own container. The harness compiles, runs, times each step and returns the result.
See [DESIGN.md](DESIGN.md) for limits, failure handling and trade-offs.

## Run the bot in Docker

```bash
docker compose build sandbox bot
```

```bash
docker compose up -d bot
```

> [!WARNING]
> The bot container mounts the host Docker socket, which gives it root-level control of that host. Use
> a machine you are happy to dedicate to it. User code runs in separate containers without the socket.

The bot process runs as a non-root user in the socket's group. That group is `0` on Docker Desktop. On
Linux, set `DOCKER_SOCKET_GID` to the output of `stat -c %g /var/run/docker.sock`.

## Development

```bash
mise run check
```

```bash
mise run test
```

To add a language, add its toolchain to `sandbox/Dockerfile` and one entry to `src/languages.ts`.
