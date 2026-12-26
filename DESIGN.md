# Design

## Need

Discord users run a snippet in one of 20 languages and see its output, compile time and run time.
One bot on one Docker host, at a few runs a minute.

## Floors

- User code cannot reach the network, the host, another run, or the harness that supervises it.
- Every run ends, even if the bot dies.
- Failures are reported as failures, never as a result.
- Compile and run times exclude each other and container startup.

The goal above those floors is simplicity. Speed and image size only need to be good enough.

## Shape

`command.ts` talks to Discord, `runner.ts` owns containers, `sandbox/harness.mjs` owns processes
inside one container, and `languages.ts` is the only list of languages.

## Numbers

Measured on a 10-CPU arm64 Docker Desktop host with 7.75 GB of memory.

| What                                              | Value                                             |
| ------------------------------------------------- | ------------------------------------------------- |
| Python hello world, end to end                    | 0.3 to 0.6 s                                      |
| C++ with `<print>`, end to end                    | 3 to 4 s                                          |
| 30 requests at once                               | 23 served in about 4 s, 7 refused                 |
| Memory at full load                               | 3 runs x 1 GB = 3 GB                              |
| Longest wait with a full queue of worst-case runs | 20 / 3 x 60 s = 400 s, under Discord's 15 minutes |

## Failures

| What goes wrong                           | What happens                                                 |
| ----------------------------------------- | ------------------------------------------------------------ |
| Program loops, forks or eats memory       | Step timeout, process limit or memory limit ends it          |
| Program floods output                     | Harness keeps 64 KB per stream                               |
| Bot dies during a run                     | The harness timeouts end the container, which removes itself |
| Harness hangs                             | The bot removes the container after 60 s                     |
| Too many requests                         | One run per user, 3 at once, 20 waiting, then "busy"         |
| Docker or the image is missing at startup | The bot exits with the reason                                |
| Docker fails later                        | The user is told the run failed, and the cause is logged     |

## Choices

| Choice                                                             | Given up                                           | Reopen when                                                             |
| ------------------------------------------------------------------ | -------------------------------------------------- | ----------------------------------------------------------------------- |
| A new container per run                                            | About 0.3 s of latency                             | That latency bothers users                                              |
| One image for all languages                                        | 3.8 GB on disk                                     | Disk or deploy time matters, or languages need separate releases        |
| Harness as root with three capabilities, user code as another user | A harness bug would run as root inside the sandbox | The harness grows beyond supervising processes                          |
| Bot holds the Docker socket                                        | Control of the bot is control of the host          | The host runs anything else: put a restricted runner service in between |
| Queue and per-user limit in memory                                 | Both reset on restart, and only one bot instance   | A second instance is needed                                             |

## Not verified

- A live Discord session.
- Building on amd64.
