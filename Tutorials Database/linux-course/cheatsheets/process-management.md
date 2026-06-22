# Cheatsheet: Process & Service Management

## Viewing Processes (Module 06)

```bash
ps aux                      # all processes, all users, full format
ps aux | grep node            # find a specific process
ps -ef                          # alternative format (parent PIDs)
pstree                            # process tree view

top                          # interactive process viewer
htop                           # improved interactive viewer (if installed)

pidof node                  # get PID(s) of a process by name
pgrep -f "node server.js"     # find PID by full command match
```

## Killing Processes (Module 06)

```bash
kill PID                  # send SIGTERM (graceful shutdown request)
kill -9 PID                 # send SIGKILL (force kill, no cleanup)
kill -SIGTERM PID              # explicit signal name
killall node                     # kill all processes named "node"
pkill -f "node server.js"          # kill by command match

# Common signals
# SIGTERM (15) - graceful shutdown, app can clean up
# SIGKILL (9)  - immediate, uncatchable, no cleanup
# SIGHUP (1)   - hangup, often used to trigger config reload
# SIGINT (2)   - interrupt (Ctrl+C)
```

## Foreground / Background Jobs (Module 06)

```bash
command &              # run in background
jobs                     # list background jobs
fg %1                      # bring job 1 to foreground
bg %1                        # resume job 1 in background
disown %1                      # detach job from shell (survives shell exit)

nohup command &        # run command immune to hangup, output to nohup.out
```

## System Resource Monitoring (Module 10)

```bash
free -h                  # memory usage (human-readable)
vmstat 1                   # virtual memory stats, refresh every 1s
iostat 1                     # I/O stats (may need sysstat package)
uptime                          # load averages (1/5/15 min)

df -h                  # disk space by filesystem
du -sh /path/*            # disk usage per item, sorted
```

## systemd / systemctl (Module 11)

```bash
sudo systemctl start myapp        # start a service
sudo systemctl stop myapp           # stop a service
sudo systemctl restart myapp          # full stop + start
sudo systemctl reload myapp             # reload config without restart (if supported)
sudo systemctl enable myapp               # start automatically on boot
sudo systemctl disable myapp                # don't start on boot
sudo systemctl status myapp                   # check status

systemctl list-units --type=service        # list all services
systemctl is-active myapp                     # check if running
systemctl is-enabled myapp                      # check if enabled at boot

sudo systemctl daemon-reload      # reload unit files after editing
```

## Writing a systemd Unit (Module 11)

```ini
# /etc/systemd/system/myapp.service
[Unit]
Description=My Node.js App
After=network.target

[Service]
Type=simple
User=deploy
WorkingDirectory=/home/deploy/app
ExecStart=/usr/bin/node server.js
Restart=on-failure
Environment=NODE_ENV=production

[Install]
WantedBy=multi-user.target
```

## journalctl - Logs (Module 11)

```bash
journalctl -u myapp              # logs for a specific service
journalctl -u myapp -f             # follow logs live
journalctl -u myapp --since today    # logs since today
journalctl -u myapp -n 100             # last 100 lines
journalctl -p err                        # only error-level and above
journalctl --disk-usage                    # how much disk journal logs use
sudo journalctl --vacuum-time=7d             # delete logs older than 7 days
sudo journalctl --vacuum-size=500M             # cap journal size
```

## PM2 (Node.js Process Manager) (Module 18-20)

```bash
pm2 start server.js --name myapp     # start and name a process
pm2 start server.js -i max             # cluster mode, one per CPU core
pm2 list                                 # list managed processes
pm2 logs myapp                             # view logs
pm2 restart myapp                            # restart
pm2 reload myapp                               # zero-downtime reload (cluster mode)
pm2 stop myapp                                   # stop
pm2 delete myapp                                   # remove from PM2

pm2 startup                  # generate systemd integration command
pm2 save                       # save current process list (restored on reboot)

pm2 start server.js --max-memory-restart 300M   # auto-restart on memory leak
```

## cron (Module 11, 20)

```bash
crontab -e                 # edit current user's crontab
crontab -l                   # list current user's crontab
sudo crontab -e -u user        # edit another user's crontab

# Format: minute hour day-of-month month day-of-week command
# */15 9-17 * * 1-5  -> every 15 min, 9am-5pm, Mon-Fri
0 2 * * *  /home/deploy/scripts/backup.sh   # daily at 2 AM
```
