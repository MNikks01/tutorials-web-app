# Cheatsheet: SSH & Remote Access

## Basic Connection (Module 12)

```bash
ssh user@host                       # connect
ssh -i ~/.ssh/key.pem user@host       # connect with specific key
ssh -p 2222 user@host                   # connect on non-default port
ssh -v user@host                          # verbose (debugging connection issues)
```

## Key Management (Module 12)

```bash
ssh-keygen -t ed25519 -C "comment"        # generate a new key pair (recommended type)
ssh-keygen -t rsa -b 4096 -C "comment"      # generate RSA key (4096-bit)

ssh-copy-id user@host                          # copy your public key to a server's authorized_keys
ssh-copy-id -i ~/.ssh/key.pub user@host          # copy a specific key

cat ~/.ssh/id_ed25519.pub                          # view your public key
ssh-keygen -lf ~/.ssh/id_ed25519.pub                 # show key fingerprint

chmod 600 ~/.ssh/id_ed25519        # private key MUST be 600
chmod 644 ~/.ssh/id_ed25519.pub      # public key can be 644
chmod 700 ~/.ssh                       # .ssh directory must be 700
chmod 600 ~/.ssh/authorized_keys         # authorized_keys must be 600
```

## SSH Config File (~/.ssh/config) (Module 12)

```
Host myserver
    HostName 203.0.113.5
    User deploy
    Port 22
    IdentityFile ~/.ssh/mykey
    StrictHostKeyChecking accept-new

Host bastion
    HostName bastion.example.com
    User jump-user
    IdentityFile ~/.ssh/bastion-key

Host internal-server
    HostName 10.0.1.5
    User deploy
    ProxyJump bastion
```

```bash
# With the config above:
ssh myserver               # connects using all the configured options
ssh internal-server          # connects via bastion as a jump host
```

## File Transfer (Module 12)

```bash
scp file.txt user@host:/path/          # copy file to remote
scp user@host:/path/file.txt .           # copy file from remote
scp -r dir/ user@host:/path/               # copy directory recursively
scp -i key.pem file.txt user@host:/path/     # with specific key

rsync -avz dir/ user@host:/path/           # sync directory (efficient, incremental)
rsync -avz --delete dir/ user@host:/path/    # sync and delete extra files on destination
rsync -avzP file user@host:/path/              # with progress display
```

## SSH Tunneling (Module 12, Module 20)

```bash
# Local port forwarding - access a remote service via a local port
ssh -L 8080:localhost:80 user@host
# Now localhost:8080 on YOUR machine reaches port 80 on the REMOTE host

# Remote port forwarding - expose a local service to the remote host
ssh -R 9000:localhost:3000 user@host
# Now port 9000 on the REMOTE host reaches port 3000 on YOUR machine

# Dynamic port forwarding (SOCKS proxy)
ssh -D 1080 user@host
```

## Server-Side Hardening (Module 13)

```bash
# /etc/ssh/sshd_config key settings
PermitRootLogin no
PasswordAuthentication no
PubkeyAuthentication yes
AllowUsers deploy admin
Port 2222               # optional: change from default 22

# After editing:
sudo sshd -t              # test config syntax
sudo systemctl restart sshd
```

## Restricted Deploy Keys (Module 12, 19)

```
# In authorized_keys, prefix a key to restrict what it can do:
command="/home/deploy/scripts/deploy.sh",no-port-forwarding,no-X11-forwarding,no-agent-forwarding ssh-ed25519 AAAA...
```

## Troubleshooting

```bash
ssh -v user@host                  # verbose output - shows where connection fails
sudo tail -f /var/log/auth.log      # server-side: see incoming connection attempts
ssh-add -l                            # list keys loaded in ssh-agent
eval $(ssh-agent) && ssh-add ~/.ssh/key  # start agent and add key
```
