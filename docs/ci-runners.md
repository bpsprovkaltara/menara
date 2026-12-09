# CI runners

Menara CI (`ci.yml`, `docker-build-check.yml`) runs on the self-hosted runner `bps6500`. The runner is registered at the
`bpsprovkaltara` organization level and is shared with `kinara-app` and `sigura`. This page is the host runbook for adding
capacity and for switching Menara CI to GitHub-hosted runners in an emergency. It contains no tokens; never write a runner
registration token into a file, commit or chat.

## Why jobs queue

- One runner instance means one job at a time across all three repositories. Pushes from several repos arrive together, so
  jobs wait for tens of minutes to several hours although each one runs for 1 to 15 minutes.
- Everything the runner's Linux user (`ghrunner`) runs shares one systemd cap in
  `/etc/systemd/system/user-2500.slice.d/50-ci-limits.conf` (CPU, memory, tasks). More runner instances add job slots, not
  capacity, so the cap must be raised together with the slot count.
- The host is shared with Coolify production containers (about 44 at the last check) on 4 cores and 23 GiB of RAM.

## Host steps (admin with sudo)

1. **Look first (read-only).** As the admin:

   ```bash
   sudo -u ghrunner env XDG_RUNTIME_DIR=/run/user/2500 bash -c '
     systemctl --user list-units --no-pager | grep -i -E "runner|docker"
     docker ps -a --format "{{.Names}} {{.Status}}"
     docker system df
     du -sh ~/actions-runner/_work ~/.cache/ms-playwright ~/.bun/install/cache 2>/dev/null
   '
   cat /etc/systemd/system/user-2500.slice.d/50-ci-limits.conf
   ```

   Note how the existing runner is started (user unit or login session) and which environment it needs (for example the
   rootless Docker socket). New instances must start the same way.

2. **Keep the cap in step with the slot count.** Applied and live: `CPUQuota=300%`, `MemoryHigh=7G`, `MemoryMax=8G`,
   `TasksMax=4096` (apply later edits with `sudo systemctl daemon-reload`). Before that the cap was `200%` / `5G` / `6G`, and
   counters on 2026-12-07 showed it already throttling a single runner (`memory.events` `high` in the millions, about 5% of
   CPU periods throttled).

   The CPU quota is what protects production. A low `CPUWeight=` in the `user-2500.slice` drop-in has no effect against
   production: containers run under `system.slice` and the runner under `user.slice`, and weights only compete between
   siblings. Only if production slows down during CI, optionally run `sudo systemctl set-property user.slice CPUWeight=50`;
   this also lowers the priority of admins' own SSH sessions.

3. **Register one more instance (2 in total).** The second instance is not registered yet. Create the registration token
   yourself in GitHub: organization Settings > Actions > Runners > New self-hosted runner. Then, as `ghrunner`, extract the
   runner package into its own directory (`actions-runner-2`, with its own `_work`), run
   `./config.sh --url https://github.com/bpsprovkaltara --token <TOKEN> --labels bps6500 --name bps6500-2 --unattended`
   (the `self-hosted` label is added automatically), and let the token expire unused afterwards.

   Add a third instance only if jobs still queue after a week or two with two, and the `available` column of `free -h`
   stays above about 4 GiB while CI runs.

4. **Start it like the first runner, inside `ghrunner`'s user session.** Do not use `./svc.sh install`: it creates a
   system-wide unit outside `user-2500.slice`, so the cap would not apply to the host-side `bun`, `vitest` and `next build`
   processes. Use a `systemctl --user` unit (`ExecStart=%h/actions-runner-N/run.sh`, `Restart=always`,
   `KillSignal=SIGTERM`, a long `TimeoutStopSec`) and `loginctl enable-linger ghrunner` (already enabled).

5. **Check.** In organization Settings > Actions > Runners both instances show Idle, then run the verification below.

Other repositories get the new slot too (same label). `sigura`'s `deploy.yml` uses `runs-on: self-hosted` without the
`bps6500` label and runs `docker compose build --no-cache` and a daemon-wide `docker image prune -f`, so it can also land on
a new instance; tell its owner.

## Verify queue times

Open a PR (or re-run one) and compare when each job was created and when it started. With two idle instances, two jobs
should start within seconds and the rest as slots free up:

```bash
gh api repos/bpsprovkaltara/menara/actions/runs/<run-id>/jobs \
  --jq '.jobs[] | [.name, .runner_name, .created_at, .started_at] | @tsv'
```

Reference before the change (2026-11-19 to 2026-12-06): median wait 33 min, p90 165 min, max 355 min per job.

## Emergency switch: GitHub-hosted runners

Every Menara job takes its runner from the repository variable `CI_RUNNER` and falls back to `bps6500` when it is unset:

```yaml
runs-on: ${{ fromJSON(vars.CI_RUNNER || '["self-hosted","bps6500"]') }}
```

- To switch: repository Settings > Secrets and variables > Actions > Variables > New repository variable `CI_RUNNER` with a
  JSON value, for example `"ubuntu-latest"` (with the quotes). Delete the variable to go back to `bps6500`.
- There is no automatic fallback. Use it only while the self-hosted runner is down or badly backed up.
- The organization is on the Free plan with 2,000 hosted minutes a month shared by all private repositories (Menara used
  about 1,295 in October, `kinara-app` about 2,090 in November), so hosted runners must not stay the default.
- `kinara-app` and `sigura` do not have this switch.
