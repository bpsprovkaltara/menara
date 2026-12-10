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

2. **Raise the cap first.** Current values: `CPUQuota=200%`, `MemoryHigh=5G`, `MemoryMax=6G`. Counters on 2026-12-07 showed
   the cap already throttling a single runner (`memory.events` `high` in the millions, about 5% of CPU periods throttled).
   For 3 slots, start around `CPUQuota=300%`, `MemoryHigh=8G`, `MemoryMax=10G`, then check production headroom
   (`free -h`, Coolify dashboards) before settling. Apply with `sudo systemctl daemon-reload`.
   Keep CI at lower priority than production (for example a low `CPUWeight=` in the same drop-in).

3. **Register 2 more instances (3 total; a 4th only if production headroom allows).** Create the registration token yourself in
   GitHub: organization Settings > Actions > Runners > New self-hosted runner. Then, as `ghrunner`, for each instance
   (`actions-runner-2`, `actions-runner-3`): extract the runner package into its own directory, run
   `./config.sh --url https://github.com/bpsprovkaltara --token <TOKEN> --labels bps6500 --name bps6500-2 --unattended`
   (the `self-hosted` label is added automatically), and let the token expire unused afterwards. Each instance needs its own
   directory and `_work`.

4. **Start them like the first runner, inside `ghrunner`'s user session.** Do not use `./svc.sh install`: it creates a
   system-wide unit outside `user-2500.slice`, so the cap would not apply to the host-side `bun`, `vitest` and `next build`
   processes. Use a `systemctl --user` unit per instance (`ExecStart=%h/actions-runner-N/run.sh`, `Restart=always`,
   `KillSignal=SIGTERM`, a long `TimeoutStopSec`) and `loginctl enable-linger ghrunner` (already enabled).

5. **Check.** In organization Settings > Actions > Runners all instances show Idle, then run the verification below.

Other repositories get the new slots too (same label). `sigura`'s `deploy.yml` uses `runs-on: self-hosted` without the
`bps6500` label and runs `docker compose build --no-cache` and a daemon-wide `docker image prune -f`, so it can also land on
a new instance; tell its owner.

## Verify queue times

Open a PR (or re-run one) and compare when each job was created and when it started. Jobs of one run should start within
seconds of each other when slots are free:

```bash
gh api repos/bpsprovkaltara/menara/actions/runs/<run-id>/jobs \
  --jq '.jobs[] | [.name, .runner_name, .created_at, .started_at] | @tsv'
```

Reference before the change (2026-11-19 to 2026-12-06): median wait 33 min, p90 165 min, max 355 min per job.

## Emergency switch: GitHub-hosted runners

A repository variable `CI_RUNNER` lets one setting move all Menara jobs between runners. The workflows take their runner from

```yaml
runs-on: ${{ fromJSON(vars.CI_RUNNER || '["self-hosted","bps6500"]') }}
```

so the default stays `bps6500`. This `runs-on` change is applied separately, after the CI reliability PR (#102) merges,
because both edit the same lines of `ci.yml`. Until it lands, the variable has no effect.

- To switch: repository Settings > Secrets and variables > Actions > Variables > New repository variable `CI_RUNNER` with a
  JSON value, for example `"ubuntu-latest"` (with the quotes). Delete the variable to go back to `bps6500`.
- There is no automatic fallback. Use it only while the self-hosted runner is down or badly backed up.
- The organization is on the Free plan with 2,000 hosted minutes a month shared by all private repositories (Menara used
  about 1,295 in October, `kinara-app` about 2,090 in November), so hosted runners must not stay the default.
- `kinara-app` and `sigura` do not have this switch.
