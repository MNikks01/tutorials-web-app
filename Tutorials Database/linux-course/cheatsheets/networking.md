# Cheatsheet: Networking & Firewall

## Network Inspection (Module 07)

```bash
ip addr show                    # show all network interfaces and IPs
ip a                              # shorthand
ip route                            # show routing table
ip link show                          # show network interfaces (layer 2)

ss -tlnp                       # listening TCP sockets with process info
ss -tunp                         # all TCP/UDP sockets with process info
ss -s                              # socket statistics summary

netstat -tlnp                  # (older alternative to ss)
```

## DNS (Module 07)

```bash
nslookup example.com           # basic DNS lookup
dig example.com                  # detailed DNS lookup
dig +short example.com             # just the IP
dig example.com MX                   # mail records
dig -x 8.8.8.8                         # reverse DNS lookup
host example.com                        # simple lookup

cat /etc/resolv.conf            # configured DNS servers
cat /etc/hosts                    # local hostname overrides
```

## Connectivity Testing (Module 07)

```bash
ping -c 4 example.com           # send 4 ICMP pings
traceroute example.com            # trace network path
mtr example.com                     # combined ping + traceroute (live)

curl -I https://example.com          # HTTP headers only
curl -v https://example.com            # verbose (shows full request/response)
curl -o file.txt https://example.com/file   # download to file
curl -sf http://localhost/health          # silent, fail on HTTP error (good for scripts)

nc -zv host port                  # test if a port is open (TCP)
nc -zuv host port                   # test UDP port
telnet host port                      # test TCP connection (older)

wget https://example.com/file.tar.gz    # download a file
```

## Firewall - ufw (Module 13)

```bash
sudo ufw status verbose         # show current rules
sudo ufw enable                   # enable firewall
sudo ufw disable                    # disable firewall

sudo ufw allow 22/tcp             # allow SSH
sudo ufw allow OpenSSH               # allow SSH (named profile)
sudo ufw allow 80,443/tcp              # allow HTTP and HTTPS
sudo ufw allow 'Nginx Full'              # allow nginx (80+443)
sudo ufw allow from 203.0.113.5            # allow all traffic from specific IP
sudo ufw allow from 203.0.113.5 to any port 22  # allow SSH only from specific IP

sudo ufw delete allow 8080/tcp           # remove a rule
sudo ufw deny 23                           # explicitly deny a port
sudo ufw reset                               # reset all rules (CAUTION)
```

## Firewall - iptables (Module 13)

```bash
sudo iptables -L -n -v          # list rules with packet counts
sudo iptables -L -n --line-numbers   # list with line numbers for deletion

sudo iptables -A INPUT -p tcp --dport 22 -j ACCEPT   # append rule
sudo iptables -D INPUT 3                                # delete rule by line number

sudo iptables-save > rules.v4    # save rules
sudo iptables-restore < rules.v4   # restore rules
```

## fail2ban (Module 13)

```bash
sudo fail2ban-client status              # list active jails
sudo fail2ban-client status sshd           # status of sshd jail (banned IPs)
sudo fail2ban-client set sshd unbanip 1.2.3.4  # manually unban an IP
sudo fail2ban-client reload                       # reload configuration
```

## SSL/TLS (Module 13)

```bash
# Check certificate expiry
echo | openssl s_client -connect example.com:443 -servername example.com 2>/dev/null | openssl x509 -noout -dates

# Test certificate renewal (certbot dry run)
sudo certbot renew --dry-run

# View certificate details
openssl x509 -in cert.pem -text -noout
```
