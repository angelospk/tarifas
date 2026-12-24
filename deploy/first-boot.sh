#!/bin/bash
# What the droplet does when it is switched on for the first time (its "user data"). From then on it looks after itself:
# every minute it asks GitHub for the newest commit of the branch named in /srv/branch, and runs deploy/up.sh from it.
exec > /var/log/first-boot.log 2>&1
set -x
mkdir -p /srv/hello /root/.ssh
say() { echo "$(date -u +%H:%M:%S) $*" >> /srv/hello/index.html; }
say started

# The droplet's own key for reading the repository. The public half is shown at http://<address>/repo.pub until the game takes over port 80.
[ -f /root/.ssh/repo ] || ssh-keygen -q -t ed25519 -N '' -C tarifas-droplet -f /root/.ssh/repo
cp /root/.ssh/repo.pub /srv/hello/
echo 'github.com ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIOMqqnkVzrm0SdG6UOoqKLsabgH5C9okWi0dh2l9GKJl' >> /root/.ssh/known_hosts
cat > /etc/systemd/system/hello.service <<'U'
[Unit]
Description=A sign of life on port 80, until deploy/up.sh stops it
[Service]
ExecStart=/usr/bin/python3 -m http.server 80 --directory /srv/hello
DynamicUser=yes
AmbientCapabilities=CAP_NET_BIND_SERVICE
[Install]
WantedBy=multi-user.target
U
systemctl daemon-reload
systemctl enable --now hello

printf 'PasswordAuthentication no\nPermitRootLogin prohibit-password\n' > /etc/ssh/sshd_config.d/10-keys-only.conf
systemctl reload ssh

# building the page takes more memory than running it
fallocate -l 4G /swap && chmod 600 /swap && mkswap /swap && swapon /swap && echo '/swap none swap sw 0 0' >> /etc/fstab
say swap

export DEBIAN_FRONTEND=noninteractive
for _ in 1 2 3 4 5; do apt-get -o DPkg::Lock::Timeout=300 update && apt-get -o DPkg::Lock::Timeout=300 install -y docker.io docker-compose-v2 docker-buildx git unattended-upgrades && break; sleep 15; done
systemctl enable --now docker
say "$(docker --version), compose $(docker compose version --short)"

echo main > /srv/branch
cat > /usr/local/bin/follow <<'F'
#!/bin/bash
# Puts the newest commit of the branch in $AT/branch online. One that failed is not tried again: delete $AT/tried for that.
AT=${AT:-/srv} REPO=${REPO:-git@github.com:christosporios/tarifas.git}
export GIT_SSH_COMMAND='ssh -i /root/.ssh/repo -o IdentitiesOnly=yes'
exec 9> "$AT/.lock"
flock -n 9 || exit 0
cd "$AT" || exit 1
branch=$(cat branch)
[ -d game/.git ] || git clone -q --depth 1 --branch "$branch" "$REPO" game || exit 1
cd game || exit 1
git fetch -q --depth 1 origin "$branch" || exit 1
new=$(git rev-parse FETCH_HEAD)
[ "$new" = "$(cat ../tried 2>/dev/null)" ] && exit 0
git checkout -q -f --detach "$new" || exit 1
[ -x deploy/up.sh ] || exit 0
echo "$new" > ../tried
deploy/up.sh && echo "$new" > ../online
F
chmod +x /usr/local/bin/follow
cat > /etc/systemd/system/follow.service <<'U'
[Unit]
Description=The newest commit, online
After=network-online.target docker.service
[Service]
Type=oneshot
ExecStart=/usr/local/bin/follow
U
cat > /etc/systemd/system/follow.timer <<'U'
[Unit]
Description=Look for a new commit every minute
[Timer]
OnBootSec=1min
OnUnitInactiveSec=1min
[Install]
WantedBy=timers.target
U
systemctl daemon-reload
systemctl enable --now follow.timer
say ready
