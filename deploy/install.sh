#!/bin/bash
# Run as root on the server, from the unpacked folder. Installs or updates only our own files; does not touch nginx.
set -euo pipefail
here=$(cd "$(dirname "$0")/.." && pwd)     # the unpacked folder: app, server, deploy
NODE=${NODE:-v24}
for f in app/index.html server/server.js deploy/bowl.service; do [ -f "$here/$f" ] || { echo "No $f in $here, stopping."; exit 1; }; done
if [ ! -f /opt/bowl/.pass-the-bowl ]; then          # first time: refuse to land on somebody else's place
  if ss -ltnH 'sport = :8130' | grep -q .; then echo "Port 8130 is taken, stopping."; exit 1; fi
  if [ -e /opt/bowl ]; then echo "/opt/bowl already exists, stopping."; exit 1; fi
  if id bowl >/dev/null 2>&1; then echo "User bowl already exists, stopping."; exit 1; fi
fi
[ "$(df --output=avail -m /opt | tail -1)" -gt 1000 ] || { echo "Less than 1 GB free, stopping."; exit 1; }
id bowl >/dev/null 2>&1 || useradd --system --no-create-home --home-dir /opt/bowl --shell /usr/sbin/nologin bowl
mkdir -p /opt/bowl && touch /opt/bowl/.pass-the-bowl            # marks the folder as ours for the next update
if [ ! -x /opt/bowl/node/bin/node ]; then                      # own copy of Node: the system one is left alone
  case $(uname -m) in x86_64) arch=x64;; aarch64) arch=arm64;; *) echo "Unknown processor"; exit 1;; esac
  t=$(mktemp -d); url=https://nodejs.org/dist/latest-$NODE.x
  curl -fsS "$url/SHASUMS256.txt" -o "$t/sums"
  f=$(awk '{print $2}' "$t/sums" | grep -E "^node-v[0-9.]+-linux-$arch\.tar\.gz$")
  curl -fsS "$url/$f" -o "$t/$f"
  (cd "$t" && grep " $f\$" sums | sha256sum -c -)
  mkdir -p /opt/bowl/node && tar -xzf "$t/$f" -C /opt/bowl/node --strip-components=1 --no-same-owner
  rm -rf "$t"
fi
/opt/bowl/node/bin/node --test --test-reporter=tap "$here"/app/test/*.test.js "$here"/server/test/*.test.js > /opt/bowl/tests.log || { grep -E '^not ok|^# (pass|fail) ' /opt/bowl/tests.log; echo "Tests failed, stopping."; exit 1; }
grep -E '^# (pass|fail) ' /opt/bowl/tests.log
grep -qE '^# pass [1-9]' /opt/bowl/tests.log || { echo "No tests were run, stopping."; exit 1; }
rm -rf /opt/bowl/site.new && mkdir /opt/bowl/site.new
cp -r "$here/app" "$here/server" /opt/bowl/site.new/
rm -rf /opt/bowl/site.new/{app,server}/test
chown -R root:root /opt/bowl && chmod -R u=rwX,go=rX /opt/bowl
rm -rf /opt/bowl/site.old; [ ! -d /opt/bowl/site ] || mv /opt/bowl/site /opt/bowl/site.old   # kept for a quick way back
mv /opt/bowl/site.new /opt/bowl/site
install -m 644 "$here/deploy/bowl.service" /etc/systemd/system/bowl.service
install -m 755 "$here/deploy/bowl-backup" /etc/cron.daily/bowl-backup
systemctl daemon-reload && systemctl enable --quiet bowl && systemctl restart bowl
for i in 1 2 3 4 5 6 7 8 9 10; do curl -fsS http://127.0.0.1:8130/api/health && echo " Pass the Bowl is running" && exit 0; sleep 1; done
echo "It did not start:"; journalctl -u bowl -n 20 --no-pager; exit 1
