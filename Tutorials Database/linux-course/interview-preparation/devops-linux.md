# Interview Questions: DevOps Linux

---

**1. Explain the difference between `systemctl restart` and `systemctl reload` for a service. When would using the wrong one cause problems?**

> `systemctl restart` stops the service completely (terminating the process) and starts a new instance — there's a brief window where the service is COMPLETELY DOWN. `systemctl reload` sends a signal (typically `SIGHUP`) to the running process, asking it to re-read its configuration WITHOUT terminating — the process continues serving requests throughout. Using `restart` when `reload` would suffice causes UNNECESSARY DOWNTIME — e.g., reloading nginx after a config change (`systemctl reload nginx`) lets nginx finish in-flight requests on old worker processes while spawning new workers with the updated config, whereas `restart` drops all current connections. Not all services support `reload` — if a service's unit file doesn't define a `ExecReload=`, `systemctl reload` may fail or fall back to `restart` depending on configuration. (Module 10, Module 15)

---

**2. Write a one-liner to find the 5 largest files under `/var/log`.**

> ```bash
> find /var/log -type f -exec du -h {} + | sort -rh | head -5
> ```
> `find /var/log -type f` finds regular files; `-exec du -h {} +` runs `du -h` on batches of found files (showing human-readable sizes); `sort -rh` sorts numerically in reverse (largest first), handling human-readable suffixes (K/M/G) correctly with `-h`; `head -5` limits to the top 5. (Module 03, Module 14)

---

**3. A bash script with `#!/bin/bash` at the top runs fine when executed as `./script.sh` but fails with "command not found" errors when run via `sh script.sh`. Why?**

> `sh` may be a symlink to `dash` (on Debian/Ubuntu) or another POSIX-compliant shell that is NOT bash — running `sh script.sh` executes the script's contents using `sh`'s interpreter, IGNORING the `#!/bin/bash` shebang line entirely (the shebang only takes effect when the script is executed directly via `./script.sh` or `bash script.sh`, where the kernel/shell reads the shebang to determine the interpreter). If the script uses BASH-SPECIFIC features (arrays, `[[ ]]` test syntax, `local` in certain contexts, string manipulation like `${var//search/replace}`), these may not be supported by `dash`, causing "command not found" or syntax errors. Always run scripts via `./script.sh` (respects shebang) or explicitly `bash script.sh`, and ensure the shebang matches the features used. (Module 09)

---

**4. How would you find which process is listening on port 8080, and then find which Docker container (if any) it belongs to?**

> ```bash
> sudo ss -tlnp | grep :8080
> # Shows the PID, e.g., PID=12345
>
> # Check if it's a docker-proxy process (common for published container ports)
> ps -p 12345 -o comm,args
>
> # If it's docker-proxy, find the container
> docker ps --filter "publish=8080"
> ```
> `ss -tlnp` (Module 07) shows listening TCP sockets with process info (`-p` requires root for other users' processes). If the process is `docker-proxy`, the actual application is inside a container — `docker ps --filter "publish=8080"` finds which container published that port. (Module 07, Module 16)

---

**5. Explain `nohup` and how it relates to (and differs from) running a process under `systemd` or `screen`/`tmux`.**

> `nohup` ("no hang up") prevents a process from receiving `SIGHUP` when its controlling terminal closes (e.g., when an SSH session ends), and redirects output to `nohup.out` by default — allowing a command started in a terminal to continue running after you disconnect. However, `nohup` does NOT provide: automatic restart on crash, log management, resource limits, or the ability to easily re-attach and interact with the process. `screen`/`tmux` create persistent terminal SESSIONS that survive disconnection — you can re-attach and interact with the running program as if you never left, useful for INTERACTIVE long-running tasks (e.g., a long `npm install` or interactive debugging session). `systemd` (Module 10) is the PRODUCTION-APPROPRIATE solution: services run as proper system services with automatic restart on failure/boot, centralized logging via journald, resource limits via cgroups, and dependency management — `nohup` and `screen` are useful for ad-hoc/interactive use but should not be how production services are run.

---

**6. What's the difference between `apt update` and `apt upgrade`? What could go wrong if you only run `apt upgrade` without `apt update` first?**

> `apt update` refreshes the LOCAL CACHE of available package versions from configured repositories — it does NOT install or upgrade anything, just updates apt's knowledge of what's available. `apt upgrade` installs newer versions of currently-installed packages, based on the LOCAL CACHE. If you run `apt upgrade` WITHOUT first running `apt update`, apt uses STALE information about available versions — it might not upgrade a package at all (because the cache doesn't know a newer version exists), potentially leaving a server running an OUTDATED, possibly VULNERABLE package version even after "upgrading," giving a false sense of being up-to-date. (Module 08)

---

**7. How do you check how long a Linux server has been running, and how would you find out when it was last rebooted?**

> ```bash
> uptime              # shows current time, uptime duration, users, load average
> who -b              # shows last boot time
> last reboot         # shows reboot history (from /var/log/wtmp)
> uptime -s           # shows the exact boot timestamp
> ```
> (Module 02, Module 11) — `uptime`'s load average values are also useful: they show the average number of processes wanting CPU time over the last 1/5/15 minutes, useful for quickly assessing if a server is under sustained load.

---

**8. You need to schedule a task to run every 15 minutes, but ONLY between 9 AM and 5 PM on weekdays. Write the cron expression.**

> ```
> */15 9-17 * * 1-5 /path/to/script.sh
> ```
> Breaking down the 5 fields (`MIN HOUR DAY MONTH WEEKDAY`): `*/15` = every 15 minutes; `9-17` = hours 9 through 17 (9 AM to 5 PM, INCLUSIVE — so it will also run AT 5:00, 5:15, etc., meaning the last runs are at 17:45; if you want to STOP by 5 PM exactly, use `9-16` plus a separate consideration); `*` = any day of month; `*` = any month; `1-5` = Monday through Friday (cron weekdays: 0=Sunday, 1=Monday, ..., 6=Saturday). (Module 09, Module 20)

---

**9. Explain the principle of least privilege as it applies to a Linux server running a Node.js application.**

> Least privilege means each component should have ONLY the permissions/access it needs to function — nothing more. Applied to a Node.js production server (Module 13/15): the application should run as a DEDICATED NON-ROOT USER (not `root`), so a vulnerability in the app (e.g., a code injection bug) can't be leveraged to gain full system control. The app's database user should have permissions limited to the SPECIFIC database/collections it needs (not admin-on-everything). SSH access should use individual user accounts with `sudo` for specific needs (Module 05/12), not shared root logins. File permissions (Module 04) should restrict `.env` files containing secrets to be readable only by the app's user (`chmod 600`). In a CI/CD context (Module 19), deploy keys should be scoped to only the deployment action needed, not broad repository/server access. Each layer of restriction limits the BLAST RADIUS if any single component is compromised.

---

**10. What is the purpose of `ulimit`, and give a production scenario where the default limits could cause problems.**

> `ulimit` controls per-process resource limits set by the kernel — e.g., `ulimit -n` (max open file descriptors), `ulimit -u` (max user processes), `ulimit -f` (max file size). Production scenario: a Node.js application handling many concurrent connections (each socket consumes a file descriptor) might hit the default `ulimit -n` (often 1024) under high load, causing `EMFILE` ("too many open files") errors — new connections fail, database connections can't be established, even though the SERVER has plenty of memory/CPU available. The fix is to raise the limit (`ulimit -n 65536` for the relevant user/systemd service via `LimitNOFILE=` in the unit file, Module 10) — but this should be a DELIBERATE, MONITORED change, since a process leaking file descriptors (a bug) combined with a very high limit could mask the underlying leak until it causes OTHER resource exhaustion. (Module 06, Module 11)
