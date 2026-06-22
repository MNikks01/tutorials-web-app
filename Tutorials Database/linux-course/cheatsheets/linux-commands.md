# Cheatsheet: Linux Commands

## Navigation & File Operations (Module 02-03)

```bash
pwd                          # print working directory
ls -lah                       # list all files, human-readable sizes, long format
cd /path/to/dir                # change directory
cd -                            # go to previous directory
cd ~ or cd                      # go to home directory

cp file1 file2                  # copy file
cp -r dir1 dir2                  # copy directory recursively
mv old new                       # move/rename
rm file                           # remove file
rm -rf dir                        # remove directory recursively (DANGEROUS)
mkdir -p a/b/c                     # create nested directories
rmdir dir                          # remove empty directory

find /path -name "*.log"            # find by name
find /path -type f -mtime -7         # files modified in last 7 days
find /path -type f -size +100M        # files larger than 100MB
find /path -name "*.tmp" -delete       # find and delete

touch file.txt                          # create empty file / update timestamp
ln -s target linkname                    # create symbolic link
ln target linkname                        # create hard link
```

## Viewing & Editing Files (Module 03)

```bash
cat file                  # print whole file
less file                  # paginated view (q to quit)
head -n 20 file            # first 20 lines
tail -n 20 file              # last 20 lines
tail -f file                  # follow (live updates)
tail -f file | grep ERROR       # follow and filter

grep "pattern" file               # search for pattern
grep -r "pattern" /dir              # recursive search
grep -i "pattern" file               # case-insensitive
grep -v "pattern" file                 # invert match (exclude)
grep -c "pattern" file                  # count matches
grep -n "pattern" file                   # show line numbers

sed 's/old/new/g' file                    # replace text (stream editor)
sed -i 's/old/new/g' file                  # in-place replace
awk '{print $1}' file                       # print first column
awk -F: '{print $1}' /etc/passwd             # custom field separator

wc -l file                  # count lines
sort file                     # sort lines
sort -u file                    # sort and remove duplicates
uniq -c                          # count occurrences (use after sort)
```

## Disk & Filesystem (Module 14)

```bash
df -h                       # disk space usage by filesystem
du -sh /path                  # total size of a directory
du -sh /path/* | sort -rh        # size of each item, sorted largest first
lsblk                              # list block devices
mount                                # show mounted filesystems
findmnt                               # tree view of mounts
```

## System Info (Module 02, 04)

```bash
uname -a                  # kernel/system info
hostnamectl                 # hostname and OS info
lsb_release -a                # distro version
uptime                          # uptime and load average
date                              # current date/time
free -h                            # memory usage
nproc                                # number of CPU cores
lscpu                                  # CPU details
```

## Archives & Compression

```bash
tar -czf archive.tar.gz dir/       # create gzipped tarball
tar -xzf archive.tar.gz             # extract gzipped tarball
tar -tzf archive.tar.gz              # list contents without extracting
zip -r archive.zip dir/                # create zip
unzip archive.zip                       # extract zip
```

## Environment & Shell (Module 09)

```bash
echo $VAR                  # print variable
export VAR=value             # set environment variable (current session)
env                            # list all environment variables
which command                    # find path to executable
type command                       # show how a command would be interpreted
alias ll='ls -lah'                   # create an alias
history                                # command history
!!                                      # repeat last command
```
