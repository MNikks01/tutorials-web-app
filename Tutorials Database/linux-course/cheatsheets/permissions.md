# Cheatsheet: Permissions, Ownership & Security

## Reading Permissions (Module 04)

```bash
ls -l file
# -rwxr-xr-x 1 owner group  size date file
#  |||||||||
#  ||||||||+- other: execute
#  |||||||+-- other: write
#  ||||||+--- other: read
#  |||||+---- group: execute
#  ||||+----- group: write
#  |||+------ group: read
#  ||+------- owner: execute
#  |+-------- owner: write
#  +--------- owner: read
```

## Changing Permissions (Module 04)

```bash
chmod 755 file              # rwxr-xr-x (common for executables/dirs)
chmod 644 file                # rw-r--r-- (common for data files)
chmod 600 file                  # rw------- (private files, e.g. SSH keys, .env)
chmod +x script.sh                # add execute permission
chmod -R 755 dir/                   # recursive

chmod u+x file               # add execute for owner (user)
chmod g-w file                 # remove write for group
chmod o=r file                   # set "other" to read-only
chmod a+r file                     # add read for all (owner/group/other)

# Octal reference:
# 4 = read, 2 = write, 1 = execute
# 7=rwx 6=rw- 5=r-x 4=r-- 3=-wx 2=-w- 1=--x 0=---
```

## Ownership (Module 04-05)

```bash
chown user file                    # change owner
chown user:group file                # change owner and group
chown -R user:group dir/               # recursive
chgrp group file                         # change group only

# Special bits
chmod u+s file       # setuid - run as owner's UID
chmod g+s dir         # setgid - new files inherit dir's group
chmod +t dir            # sticky bit - only owner can delete own files (e.g. /tmp)
```

## Users & Groups (Module 05)

```bash
whoami                    # current user
id                          # current UID/GID and groups
id username                  # info for a specific user
groups username                # groups a user belongs to

sudo adduser username         # create user (interactive)
sudo useradd -m -s /bin/bash username  # create user with home dir and shell
sudo usermod -aG groupname username      # add user to group (append, important!)
sudo deluser username                      # delete user
sudo passwd username                         # set/change password

sudo groupadd groupname        # create group
sudo gpasswd -d username groupname  # remove user from group

cat /etc/passwd               # user account list
cat /etc/group                  # group list
cat /etc/shadow                   # password hashes (root only)
```

## sudo (Module 05)

```bash
sudo command                  # run command as root
sudo -u username command        # run command as specific user
sudo -i                            # interactive root shell
sudo -l                              # list allowed sudo commands for current user

sudo visudo                  # safely edit /etc/sudoers
# Example /etc/sudoers entry:
# username ALL=(ALL) NOPASSWD: /usr/bin/systemctl restart myapp
```

## Linux Capabilities (Module 13)

```bash
getcap /usr/bin/program          # show capabilities on a binary
sudo setcap cap_net_bind_service=+ep /usr/bin/node   # allow binding to ports <1024 without root

# Common capabilities:
# CAP_NET_BIND_SERVICE - bind to privileged ports (<1024)
# CAP_SYS_ADMIN        - broad admin operations (avoid granting)
# CAP_CHOWN            - change file ownership
# CAP_DAC_OVERRIDE     - bypass file permission checks
```

## ACLs (Advanced)

```bash
getfacl file                  # view ACLs
setfacl -m u:username:rw file   # grant user rw access via ACL
setfacl -m g:groupname:r file     # grant group read access via ACL
setfacl -x u:username file          # remove a user's ACL entry
```

## SELinux / AppArmor (Module 13)

```bash
# SELinux
getenforce                  # check mode (Enforcing/Permissive/Disabled)
sudo setenforce 0             # set to Permissive (temporary)
ls -Z file                      # view SELinux context
sudo restorecon -Rv /path         # restore default SELinux context

# AppArmor
sudo aa-status               # show loaded profiles and modes
sudo aa-enforce /path/to/profile  # set profile to enforce mode
sudo aa-complain /path/to/profile   # set profile to complain (log-only) mode
```
