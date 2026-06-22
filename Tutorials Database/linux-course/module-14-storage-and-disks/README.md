# Module 14: Storage and Disks

> **Module focus:** Disk partitioning, filesystems, mounting, LVM basics, monitoring disk usage, and how this maps to Docker volumes, Kubernetes persistent storage, and AWS EBS/EFS.

---

## 1. Introduction

This module covers how Linux organizes storage: block devices, partitions, filesystems, and mount points. You'll learn to inspect disks (`lsblk`, `fdisk`, `df`, `du`), mount/unmount filesystems, understand `/etc/fstab`, get an introduction to LVM (Logical Volume Management) for flexible storage, and connect all of this to how Docker volumes, Kubernetes PersistentVolumes, and AWS EBS/EFS work under the hood.

---

## 2. Why This Topic Matters

- **"The disk is full" is one of the most common production incidents** — understanding `df`/`du`, mount points, and what's consuming space is essential (builds on Module 11).
- **Attaching additional storage to a server** (AWS EBS volume, additional disk) requires partitioning, formatting, and mounting — fundamental skills for any backend/DevOps engineer.
- **Docker volumes and bind mounts** are built on the same mount concepts — understanding host filesystem mounting clarifies how container storage persistence works.
- **Kubernetes PersistentVolumes/PersistentVolumeClaims** abstract over exactly this: a pod's volume is ultimately a mount of some underlying storage (EBS, NFS, etc.) into the container's filesystem namespace.
- **Database servers** require careful disk planning — separate volumes for data/logs/backups, monitoring growth, and resizing.

---

## 3. Theory

### 3.1 Storage Hierarchy: Disk → Partition → Filesystem → Mount Point

```mermaid
flowchart TB
    A["Physical/Virtual Disk<br/>(/dev/sda, /dev/nvme0n1)"] --> B["Partition(s)<br/>(/dev/sda1, /dev/sda2)"]
    B --> C["Filesystem<br/>(ext4, xfs, btrfs)<br/>created via mkfs"]
    C --> D["Mount Point<br/>(/, /data, /var/lib/docker)<br/>attached via mount"]
    D --> E["Files and Directories<br/>accessible to applications"]
```

- **Disk**: the raw block device (e.g., `/dev/sda`, or `/dev/nvme0n1` for NVMe SSDs common on AWS).
- **Partition**: a logical division of a disk (e.g., `/dev/sda1`).
- **Filesystem**: the data structure that organizes files on a partition (ext4 is the most common Linux default; XFS is common on RHEL/CentOS; overlay/overlay2 is used by Docker).
- **Mount point**: a directory in the filesystem tree where a partition's filesystem becomes accessible.

### 3.2 LVM (Logical Volume Management)

LVM adds a flexible abstraction layer between physical disks and filesystems:

```mermaid
flowchart LR
    subgraph Physical["Physical Layer"]
        PV1["/dev/sdb<br/>(Physical Volume)"]
        PV2["/dev/sdc<br/>(Physical Volume)"]
    end
    subgraph LVM["LVM Layer"]
        VG["Volume Group<br/>(pool of combined PV space)"]
        LV1["Logical Volume: data<br/>(/dev/vg0/data)"]
        LV2["Logical Volume: logs<br/>(/dev/vg0/logs)"]
    end
    subgraph FS["Filesystem Layer"]
        F1["ext4 on data LV<br/>mounted at /data"]
        F2["ext4 on logs LV<br/>mounted at /var/log"]
    end
    PV1 --> VG
    PV2 --> VG
    VG --> LV1 --> F1
    VG --> LV2 --> F2
```

Benefits: combine multiple physical disks into one logical pool, resize logical volumes (and filesystems) without unmounting in many cases, take snapshots.

### 3.3 Inodes vs Data Blocks (revisited from Module 02)

A filesystem stores two things: **inodes** (metadata: permissions, owner, timestamps, pointers to data blocks) and **data blocks** (actual file content). `df -i` shows inode usage — a filesystem can run out of inodes (too many small files) even with disk space remaining.

---

## 4. Internal Working

### 4.1 Mount Process

```mermaid
sequenceDiagram
    participant Admin
    participant Kernel
    participant VFS as Virtual File System (VFS)
    participant Disk as /dev/sdb1 (ext4)

    Admin->>Kernel: mount /dev/sdb1 /data
    Kernel->>VFS: Register filesystem at mount point /data
    VFS->>Disk: Read superblock (filesystem metadata)
    Disk-->>VFS: Filesystem type, size, inode table location
    VFS-->>Kernel: Mount successful
    Kernel-->>Admin: /data now shows contents of /dev/sdb1

    Note over Admin,Disk: Before mounting, /data was just an empty directory<br/>on the ROOT filesystem. After mounting, accessing<br/>/data transparently redirects to /dev/sdb1.
```

### 4.2 `/etc/fstab` — Persistent Mounts Across Reboots

```mermaid
flowchart TD
    A["System boots"] --> B["systemd reads /etc/fstab"]
    B --> C["For each entry:<br/>device, mount point, fstype,<br/>options, dump, pass"]
    C --> D["Mount each filesystem<br/>at boot automatically"]
    D --> E{"Entry has errors?<br/>(device doesn't exist)"}
    E -->|Yes, and not 'nofail'| F["Boot may DROP to<br/>emergency mode!"]
    E -->|No, or 'nofail' option used| G["Boot continues normally"]
```

**Critical production tip**: always include the `nofail` option for non-root filesystems in `/etc/fstab` — if that disk is ever detached/unavailable, the server can still boot.

### 4.3 Docker OverlayFS (preview of Module 16)

```mermaid
flowchart TB
    subgraph Image["Image Layers (read-only)"]
        L1["Layer 1: base OS"]
        L2["Layer 2: dependencies"]
        L3["Layer 3: app code"]
    end
    Container["Container Layer<br/>(read-write, ephemeral)"]
    L1 --> L2 --> L3 --> Container
    Container -.->|"docker volume / bind mount"| Persistent["Persistent storage<br/>(survives container removal)"]
```

This is WHY Docker volumes exist: the container's writable layer is ephemeral (deleted with the container) — anything that needs to persist (databases, uploads) must be in a mounted volume.

---

## 5. Visual Diagrams

### 5.1 Disk Usage Investigation Flowchart

```mermaid
flowchart TD
    A["df -h shows /var at 95%"] --> B["du -sh /var/* | sort -rh | head"]
    B --> C{"Largest consumer?"}
    C -->|"/var/log"| D["Check journalctl --disk-usage,<br/>configure logrotate (Module 11)"]
    C -->|"/var/lib/docker"| E["docker system df,<br/>docker system prune"]
    C -->|"/var/lib/mysql"| F["Database growth -<br/>plan resize/archive"]
    D & E & F --> G["Resolve and verify<br/>df -h again"]
```

### 5.2 AWS EBS Volume Lifecycle (preview of Module 18)

```mermaid
flowchart LR
    A["Create EBS volume<br/>in AWS Console/CLI"] --> B["Attach to EC2 instance<br/>(appears as /dev/xvdf or /dev/nvme1n1)"]
    B --> C["lsblk - confirm device visible"]
    C --> D["mkfs.ext4 /dev/xvdf<br/>(format, first time only)"]
    D --> E["mkdir /data &&<br/>mount /dev/xvdf /data"]
    E --> F["Add to /etc/fstab<br/>with nofail option"]
```

---

## 6. Detailed Explanations

### 6.1 Viewing Disks and Partitions

```bash
lsblk                    # tree view of block devices and partitions
sudo fdisk -l            # detailed partition info (requires sudo)
df -h                     # disk usage by mounted filesystem (human-readable)
df -i                     # inode usage
mount | column -t        # currently mounted filesystems
cat /etc/fstab           # persistent mount configuration
```

### 6.2 Adding a New Disk (e.g., AWS EBS Volume)

```bash
# 1. Identify the new device
lsblk
# Output shows new device, e.g., /dev/xvdf with no filesystem

# 2. Create a filesystem (ONLY for a brand new, empty volume!)
sudo mkfs.ext4 /dev/xvdf

# 3. Create mount point and mount
sudo mkdir -p /data
sudo mount /dev/xvdf /data

# 4. Get the UUID for fstab (more reliable than device names)
sudo blkid /dev/xvdf

# 5. Add to /etc/fstab for persistence across reboots
echo 'UUID=xxxx-xxxx /data ext4 defaults,nofail 0 2' | sudo tee -a /etc/fstab

# 6. Test fstab entry without rebooting
sudo umount /data
sudo mount -a       # mounts everything in fstab - verifies syntax is correct
df -h /data
```

### 6.3 LVM Quick Reference

```bash
# Create physical volume, volume group, logical volume
sudo pvcreate /dev/sdb /dev/sdc
sudo vgcreate vg_data /dev/sdb /dev/sdc
sudo lvcreate -L 50G -n lv_app vg_data
sudo mkfs.ext4 /dev/vg_data/lv_app
sudo mount /dev/vg_data/lv_app /app

# Extend a logical volume (online, while mounted)
sudo lvextend -L +20G /dev/vg_data/lv_app
sudo resize2fs /dev/vg_data/lv_app   # for ext4 - grow filesystem to fill LV

# View LVM structures
sudo pvs   # physical volumes
sudo vgs   # volume groups
sudo lvs   # logical volumes
```

---

## 7. Command Syntax

```bash
lsblk [-f]
fdisk -l | -lu DEVICE
df [-h|-i|-T] [PATH]
du [-sh|-ah] [PATH]
mount [DEVICE] [MOUNTPOINT]
mount -a
umount [MOUNTPOINT|DEVICE]
mkfs.TYPE DEVICE
blkid [DEVICE]
resize2fs DEVICE
```

---

## 8. Command Breakdown

### `lsblk`

| What it does | Lists block devices (disks, partitions) in a tree structure |
|---|---|
| **Syntax** | `lsblk [OPTIONS]` |
| **Options** | `-f` (show filesystem type and UUID); `-o NAME,SIZE,TYPE,MOUNTPOINT` (custom columns) |
| **Examples** | `lsblk -f` (see filesystem types and mount points); `lsblk -o NAME,SIZE,FSTYPE,MOUNTPOINT` |
| **Production use case** | First command to run after attaching a new EBS volume — confirms the device name (`/dev/xvdf`, `/dev/nvme1n1`) before formatting |

### `df` (disk free)

| What it does | Reports filesystem disk space usage |
|---|---|
| **Syntax** | `df [OPTIONS] [PATH]` |
| **Options** | `-h` (human-readable: GB/MB); `-i` (inode usage instead of blocks); `-T` (show filesystem type) |
| **Examples** | `df -h` (overview of all mounted filesystems); `df -h /var` (just the filesystem containing /var); `df -i` (check for inode exhaustion) |
| **Production use case** | First command in any "disk full" alert investigation |
| **Troubleshooting** | `df -h` shows 100% but `du -sh /` doesn't add up? Check for deleted-but-open files: `lsof +L1` — a process holding a deleted file keeps the space allocated until the process exits/is restarted |

### `du` (disk usage)

| What it does | Reports actual disk space used by files/directories |
|---|---|
| **Syntax** | `du [OPTIONS] [PATH]` |
| **Options** | `-s` (summary, don't recurse into details); `-h` (human-readable); `-a` (include files, not just directories); `--max-depth=N` |
| **Examples** | `du -sh /var/*` (size of each item directly under /var); `du -sh /var/lib/docker/* \| sort -rh \| head -10` (top 10 largest items) |
| **Production use case** | Drilling down to find what's consuming disk space after `df` shows high usage |

### `mount` / `umount`

| What it does | Attach/detach a filesystem to/from the directory tree |
|---|---|
| **Syntax** | `mount [-t TYPE] [-o OPTIONS] DEVICE MOUNTPOINT`; `umount MOUNTPOINT` |
| **Options** | `-a` (mount everything in `/etc/fstab`); `-o remount,rw` (remount with different options) |
| **Examples** | `sudo mount /dev/xvdf /data`; `sudo mount -a` (test fstab); `sudo umount /data` |
| **Production use case** | Attaching a newly created EBS volume; testing `/etc/fstab` changes before reboot |
| **Troubleshooting** | `umount: target is busy` — a process has an open file/cwd on that filesystem; find it with `sudo lsof +D /data` or `sudo fuser -vm /data` |

### `mkfs.ext4` / `mkfs.xfs`

| What it does | Create (format) a filesystem on a block device or partition |
|---|---|
| **Syntax** | `mkfs.TYPE DEVICE` |
| **Examples** | `sudo mkfs.ext4 /dev/xvdf` |
| **Production use case** | Formatting a brand-new EBS volume before first use |
| **Security/Caution** | **DESTROYS ALL DATA** on the target device — always double/triple-check the device name with `lsblk` first; running this on the wrong device (e.g., your root disk) is catastrophic and irreversible |

### `blkid`

| What it does | Display block device attributes (UUID, filesystem type, label) |
|---|---|
| **Syntax** | `blkid [DEVICE]` |
| **Examples** | `sudo blkid /dev/xvdf` → `UUID="abcd-1234" TYPE="ext4"` |
| **Production use case** | Getting the UUID to use in `/etc/fstab` (UUIDs are stable; device names like `/dev/xvdf` can change between boots, especially with multiple attached volumes) |

### `resize2fs`

| What it does | Resize an ext2/3/4 filesystem to match its underlying block device/LV size |
|---|---|
| **Syntax** | `resize2fs DEVICE [SIZE]` |
| **Examples** | `sudo resize2fs /dev/xvdf` (after growing an EBS volume in AWS Console, grow the filesystem to use the new space) |
| **Production use case** | Common AWS workflow: modify EBS volume size in console → grow partition (if needed) → `resize2fs` to extend the filesystem — all without downtime on most modern setups |

---

## 9. Real-World Examples

```bash
# Scenario: Attach and configure a new 100GB EBS volume for /var/lib/docker

# 1. Confirm new device
lsblk
# nvme1n1 shows up, 100G, no FSTYPE

# 2. Format
sudo mkfs.ext4 /dev/nvme1n1

# 3. Stop docker before moving its data directory
sudo systemctl stop docker

# 4. Mount temporarily, copy existing data
sudo mkdir /mnt/newdisk
sudo mount /dev/nvme1n1 /mnt/newdisk
sudo rsync -aHAX /var/lib/docker/ /mnt/newdisk/

# 5. Swap mount points
sudo umount /mnt/newdisk
sudo mount /dev/nvme1n1 /var/lib/docker

# 6. Persist in fstab
echo "UUID=$(sudo blkid -s UUID -o value /dev/nvme1n1) /var/lib/docker ext4 defaults,nofail 0 2" | sudo tee -a /etc/fstab

# 7. Restart docker, verify
sudo systemctl start docker
docker ps
df -h /var/lib/docker
```

---

## 10. Production Use Cases

1. **Database servers**: separate EBS volumes for data, transaction logs, and backups — independent IOPS provisioning and easier snapshot management.
2. **`/var/lib/docker` on its own volume**: prevents container image/layer growth from filling the root filesystem.
3. **Resizing storage without downtime**: AWS allows EBS volume modification (size/type) live; `resize2fs`/`xfs_growfs` extends the filesystem online.
4. **Kubernetes PersistentVolumes**: a pod's PVC ultimately maps to an underlying EBS volume (via the AWS EBS CSI driver) mounted into the node and bind-mounted into the container.
5. **Snapshot-based backups**: LVM snapshots or EBS snapshots provide point-in-time backups without stopping the application.

---

## 11. Common Mistakes

1. **Running `mkfs` on the wrong device** — always verify with `lsblk`/`fdisk -l` first; this is irreversible data loss.
2. **Forgetting `nofail` in `/etc/fstab`** for non-critical mounts — if the device is missing at boot, the system can drop to an emergency shell requiring console access.
3. **Using device names (`/dev/xvdf`) instead of UUIDs in `/etc/fstab`** — device names can change order across reboots/attachments, mounting the wrong filesystem at the wrong path.
4. **Not checking inode usage (`df -i`)** when "disk full" errors occur despite `df -h` showing free space — millions of small files can exhaust inodes.
5. **Deleting a large file that's still held open by a running process** doesn't free space until the process restarts — must restart/reload the process (Module 11).
6. **Forgetting to test `/etc/fstab` changes** with `sudo mount -a` before rebooting — syntax errors only surface at boot, potentially causing boot failures.

---

## 12. Best Practices

- Always use UUIDs (or LABELs) in `/etc/fstab`, obtained via `blkid`.
- Always include `nofail` for non-root filesystem entries.
- Test `/etc/fstab` changes with `sudo mount -a` before rebooting.
- Separate high-growth directories (`/var/log`, `/var/lib/docker`, database data directories) onto dedicated volumes.
- Monitor disk usage proactively (Module 11: alerts at 80%, not 100%).
- Before `mkfs`, ALWAYS run `lsblk` to triple-check the target device.
- For AWS: take EBS snapshots before major storage operations (resize, filesystem changes).

---

## 13. Security Considerations

- **Encrypted volumes**: AWS EBS volumes can be encrypted at rest (AES-256) — should be the default for any volume containing sensitive data (database volumes, backups).
- **Mount options for security**: `noexec` (prevent execution of binaries from a mount, e.g., `/tmp`), `nosuid` (ignore setuid bits), `nodev` (no device files) — useful for mounts that hold user-uploaded content.
- **Permissions on mount points**: ensure mounted filesystems have appropriate ownership/permissions after mounting — a freshly mounted filesystem might default to root-only access, breaking application access.
- **Snapshot data retention**: EBS snapshots/LVM snapshots contain full data copies — apply the same access controls and retention policies as the source data.

---

## 14. Hands-on Labs

### Lab 1 (Beginner): Disk Inspection

**Objective:** Explore disk/partition/filesystem structure on your system.

**Steps:**
```bash
lsblk
lsblk -f
df -h
df -i
mount | column -t | head -20
cat /etc/fstab
```

**Expected Output:** `lsblk` shows your disk(s) and partitions in a tree. `df -h` shows the root filesystem usage. `/etc/fstab` shows at least an entry for the root filesystem (likely by UUID).

**Troubleshooting:** If `lsblk -f` shows no FSTYPE for a partition, it's unformatted — don't run `mkfs` on anything in this lab unless using a deliberately-added scratch disk/loop device.

---

### Lab 2 (Intermediate): Create and Mount a Loop Device (Simulated Disk)

**Objective:** Practice the format-mount-fstab workflow safely using a file-backed loop device (no real disk needed).

**Steps:**
```bash
# Create a 500MB file to act as a "disk"
sudo dd if=/dev/zero of=/mnt/fakedisk.img bs=1M count=500

# Set up as a loop device
sudo losetup -fP /mnt/fakedisk.img
losetup -a    # note the device, e.g., /dev/loop0

# Format it
sudo mkfs.ext4 /dev/loop0

# Mount it
sudo mkdir -p /mnt/data
sudo mount /dev/loop0 /mnt/data

# Verify
df -h /mnt/data
echo "hello" | sudo tee /mnt/data/test.txt
ls -la /mnt/data

# Get UUID and add to fstab (with nofail!)
sudo blkid /dev/loop0
echo "UUID=<paste-uuid> /mnt/data ext4 defaults,nofail 0 2" | sudo tee -a /etc/fstab

# Test fstab without rebooting
sudo umount /mnt/data
sudo mount -a
df -h /mnt/data

# Cleanup
sudo umount /mnt/data
sudo losetup -d /dev/loop0
sudo sed -i '\|/mnt/data|d' /etc/fstab
rm /mnt/fakedisk.img
```

**Expected Output:** `df -h /mnt/data` shows ~500MB filesystem after mounting; `test.txt` is readable; `mount -a` succeeds without errors.

**Troubleshooting:** If `mount -a` fails after editing fstab, check syntax carefully — a bad fstab entry can affect future boots. Always run `mount -a` to test BEFORE rebooting.

---

### Lab 3 (Advanced): LVM Setup with Loop Devices

**Objective:** Create an LVM setup (PV → VG → LV) using loop devices, then extend a logical volume.

**Steps:**
```bash
# Create two file-backed "disks"
sudo dd if=/dev/zero of=/mnt/disk1.img bs=1M count=200
sudo dd if=/dev/zero of=/mnt/disk2.img bs=1M count=200
sudo losetup -fP /mnt/disk1.img   # note device, e.g., /dev/loop1
sudo losetup -fP /mnt/disk2.img   # e.g., /dev/loop2

sudo apt install -y lvm2

# Create physical volumes
sudo pvcreate /dev/loop1 /dev/loop2
sudo pvs

# Create volume group combining both
sudo vgcreate vg_lab /dev/loop1 /dev/loop2
sudo vgs

# Create a logical volume using PART of the VG
sudo lvcreate -L 150M -n lv_app vg_lab
sudo lvs

# Format and mount
sudo mkfs.ext4 /dev/vg_lab/lv_app
sudo mkdir -p /mnt/lvtest
sudo mount /dev/vg_lab/lv_app /mnt/lvtest
df -h /mnt/lvtest

# Extend the logical volume (using remaining VG space)
sudo lvextend -L +100M /dev/vg_lab/lv_app
sudo resize2fs /dev/vg_lab/lv_app
df -h /mnt/lvtest    # should show increased size

# Cleanup
sudo umount /mnt/lvtest
sudo lvremove -f /dev/vg_lab/lv_app
sudo vgremove vg_lab
sudo pvremove /dev/loop1 /dev/loop2
sudo losetup -d /dev/loop1 /dev/loop2
rm /mnt/disk1.img /mnt/disk2.img
```

**Expected Output:** `df -h /mnt/lvtest` shows ~150M initially, then ~250M after `lvextend` + `resize2fs` — demonstrating ONLINE filesystem growth without unmounting.

**Troubleshooting:** If `lvextend` reports "Insufficient free space," check `vgs` for available VG capacity — you can only extend up to what's available in the volume group.

---

## 15. Mini Assignments

1. Write the full sequence of commands to attach a new 50GB EBS volume to `/data`, including getting the UUID and persisting in `/etc/fstab` with `nofail`.
2. Explain why `df -h` might show 100% disk usage on `/var` while `du -sh /var/*` totals don't add up to that amount. What command would you use to investigate?
3. Research: what is `xfs_growfs` and how does it differ from `resize2fs`? When would a system use XFS instead of ext4?
4. Explain how a Kubernetes PersistentVolumeClaim relates to the disk/partition/filesystem/mount concepts from this module.

---

## 16. Quiz Questions

1. **What is the relationship between a disk, a partition, a filesystem, and a mount point?**
   <details><summary>Answer</summary>A disk is the physical/virtual block device (e.g., `/dev/sda`). A partition is a logical division of that disk (e.g., `/dev/sda1`). A filesystem (ext4, xfs) is created ON a partition via `mkfs`, defining how data is organized. A mount point is a directory in the filesystem tree where that partition's filesystem becomes accessible to the OS and applications.</details>

2. **Why should `/etc/fstab` entries use UUIDs instead of device names like `/dev/sdb1`?**
   <details><summary>Answer</summary>Device names can change between reboots, especially when multiple disks are attached/detached (e.g., `/dev/sdb` might become `/dev/sdc` if another disk is added before it). UUIDs are unique identifiers tied to the filesystem itself and remain stable regardless of device naming order, ensuring the correct filesystem is always mounted at the correct path.</details>

3. **What does the `nofail` option in `/etc/fstab` do, and why is it important?**
   <details><summary>Answer</summary>`nofail` tells the boot process to continue even if that filesystem fails to mount (e.g., the device is missing/detached). Without it, a missing non-root filesystem entry can cause the system to drop into emergency mode at boot, requiring console access to fix — a serious problem for remote/cloud servers.</details>

4. **What's the difference between `df -h` and `du -sh`, and when would you use each?**
   <details><summary>Answer</summary>`df -h` reports filesystem-level disk usage (how full each MOUNTED filesystem is) — fast, queries filesystem metadata directly. `du -sh` reports the actual disk space used by specific files/directories — slower (recursively walks the directory tree) but useful for finding WHAT is consuming space. Use `df -h` to see overall usage/identify a full filesystem, then `du -sh /path/* | sort -rh` to drill down into what's using the space.</details>

5. **Why might `df -h` show a filesystem at 100% even immediately after deleting a large file?**
   <details><summary>Answer</summary>If a running process still has the deleted file open (a file descriptor referencing it), the filesystem doesn't actually free the disk blocks until ALL file descriptors referencing that file are closed (typically when the process exits or is restarted). `lsof +L1` or `lsof | grep deleted` can identify such processes.</details>

---

## 17. Interview Questions

1. **Q: A monitoring alert fires: "/var is at 95% disk usage" on a production server running Docker. Walk through your investigation and remediation.**
   **A:** First, `df -h` to confirm and see exact usage, then `df -i` to rule out inode exhaustion as a separate issue. Next, `du -sh /var/* | sort -rh | head` to find the largest consumers under `/var` — common culprits are `/var/lib/docker` (images, containers, volumes, logs) and `/var/log`. If Docker is the issue, `docker system df` shows a breakdown by images/containers/volumes/build cache, and `docker system prune -a --volumes` (with caution — this removes unused resources) can reclaim space. If `/var/log` is the issue, check `journalctl --disk-usage` and review/fix `logrotate` configuration (Module 11) — possibly a service is logging excessively due to a bug (e.g., crash-looping and logging stack traces repeatedly). After remediation, verify with `df -h` again, and set up a monitoring alert at a lower threshold (80%) to catch this earlier next time, plus consider moving `/var/lib/docker` to a dedicated, larger volume.

2. **Q: Your team wants to resize an EBS volume from 100GB to 200GB on a running production EC2 instance without downtime. Walk through the steps.**
   **A:** (1) In the AWS Console/CLI, modify the EBS volume size to 200GB — this can be done while the volume is attached and in use, and doesn't require stopping the instance. (2) On the instance, run `lsblk` to confirm the OS sees the new size (`/dev/nvme1n1` now shows 200G, but the partition/filesystem still shows 100G). (3) If the volume has a partition table, use `growpart` to extend the partition to fill the new space (`sudo growpart /dev/nvme1n1 1`). (4) Extend the filesystem: for ext4, `sudo resize2fs /dev/nvme1n1p1`; for XFS, `sudo xfs_growfs /mount/point` (XFS requires the mount path, not the device, and the filesystem must be mounted). (5) Verify with `df -h` showing the new 200GB size. Throughout, no unmounting or downtime is required — this entire process can be done on a live, in-use filesystem.

3. **Q: Explain how Docker's storage relates to the host filesystem, and why a database running in a container without a volume is risky.**
   **A:** Docker images consist of read-only layers; when a container runs, Docker adds a thin read-write layer on top (using a storage driver like overlay2) — all of this lives under `/var/lib/docker` on the host. Any writes the container makes (including database files, if the database runs without a configured volume) go into this writable container layer. This layer is EPHEMERAL — when the container is removed (`docker rm`), this layer (and all data in it) is permanently deleted. For a database, this means `docker rm` (even accidentally, or as part of `docker-compose down` without `-v` consideration, or a redeploy that removes and recreates the container) destroys all data. The fix is to mount a Docker volume or bind mount at the database's data directory (e.g., `-v pgdata:/var/lib/postgresql/data`) — this maps that directory to persistent storage OUTSIDE the container's writable layer, surviving container removal/recreation.

4. **Q: What is the purpose of `/etc/fstab`, and what's the risk of an incorrect entry?**
   **A:** `/etc/fstab` defines filesystems to be mounted automatically at boot — device (preferably by UUID), mount point, filesystem type, mount options, and dump/fsck order flags. The risk of an incorrect entry (e.g., wrong UUID, missing device, syntax error) is that during boot, `systemd` attempts to mount every fstab entry; if a non-`nofail` entry fails, the boot process can halt and drop to an emergency shell — which on a remote cloud server means the instance becomes inaccessible via SSH and requires console/serial access (e.g., AWS EC2 Serial Console) to fix. Best practice: always test changes with `sudo mount -a` before rebooting, use UUIDs, and add `nofail` for non-root filesystems.

5. **Q: How does a Kubernetes PersistentVolumeClaim (PVC) relate to the storage concepts in this module?**
   **A:** A PVC is an abstraction request for storage by a pod (e.g., "give me 10GB of storage"). The Kubernetes control plane binds this to a PersistentVolume (PV), which is backed by actual storage — on AWS, typically an EBS volume provisioned via the EBS CSI driver. When the pod is scheduled to a node, the kubelet (1) attaches the EBS volume to that EC2 instance (appears as a block device, e.g., `/dev/nvme1n1`), (2) formats it if needed (or it's pre-formatted), (3) mounts it on the host at a kubelet-managed path, and (4) bind-mounts that path into the container's filesystem namespace at the path specified in the pod spec (`volumeMounts`). So underneath the Kubernetes abstraction, it's the exact same disk → format → mount sequence covered in this module — Kubernetes just automates and orchestrates it across nodes.

---

## 18. Advanced Topics

- **Filesystem types in depth**: ext4 vs XFS vs Btrfs vs ZFS — journaling, copy-on-write, snapshots, use cases.
- **`growpart`**: extending partitions to fill expanded block devices (common AWS EBS resize workflow).
- **LVM snapshots**: point-in-time, copy-on-write snapshots for backups without downtime.
- **RAID** (`mdadm`): software RAID levels (0/1/5/10) for redundancy/performance — less common in cloud (where EBS provides durability) but relevant for on-prem/self-managed storage.
- **Network filesystems**: NFS, and how AWS EFS (Elastic File System) provides NFS-backed shared storage mountable by multiple EC2 instances/pods simultaneously (vs EBS, which attaches to one instance at a time).
- **`overlay2` storage driver internals**: how Docker's copy-on-write layering works at the filesystem level.

---

## 19. Summary

- Storage hierarchy: disk → partition → filesystem (`mkfs`) → mount point (`mount`).
- `df -h` for filesystem-level usage, `du -sh` for directory-level breakdown, `df -i` for inode usage.
- `/etc/fstab` persists mounts across reboots — use UUIDs (via `blkid`) and `nofail` for safety.
- LVM provides flexible, resizable storage pooling across multiple disks.
- Docker's writable container layer is ephemeral — volumes/bind mounts provide persistence, directly built on host mount concepts.
- Kubernetes PVs/PVCs and AWS EBS/EFS are higher-level abstractions over this same disk/mount foundation.

**Connects To:**
- **Docker** → volumes, bind mounts, OverlayFS storage driver, `/var/lib/docker` sizing (Module 16).
- **Kubernetes** → PersistentVolumes/PersistentVolumeClaims, CSI drivers (Module 17).
- **AWS** → EBS volumes (attach/format/mount/resize), EFS for shared NFS storage (Module 18).
- **Production Ops** → disk monitoring/alerting, capacity planning, backup/snapshot strategy (Module 20).

**Previous module:** [Module 13 — Linux Security](../module-13-linux-security/README.md) | **Next module:** [Module 15 — Linux for Node.js](../module-15-linux-for-nodejs/README.md)
