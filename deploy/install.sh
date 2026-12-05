#!/bin/sh
set -eu
APP=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
if [ "$(id -u)" -ne 0 ]; then
  echo "run: sudo sh deploy/install.sh" >&2
  exit 1
fi
if ! grep -q '^AUTH_SECRET=.' "$APP/.env" 2>/dev/null; then
  echo "AUTH_SECRET is missing in $APP/.env" >&2
  exit 1
fi

apt-get update
apt-get install -y ca-certificates curl python3 python3-venv python3-pip nginx build-essential
if ! command -v node >/dev/null 2>&1 || ! node -e 'process.exit(parseInt(process.versions.node,10)>=20?0:1)'; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y nodejs
fi
NODE=$(command -v node)
if ! id insta >/dev/null 2>&1; then
  useradd --system --home "$APP" --shell /usr/sbin/nologin insta
fi

python3 -m venv "$APP/.venv"
"$APP/.venv/bin/pip" install -U pip poetry
cd "$APP"
"$APP/.venv/bin/poetry" install --only main --no-root
cd "$APP/web"
npm ci
npm run build

sed -e "s|__APP__|$APP|g" -e "s|__NODE__|$NODE|g" "$APP/deploy/instaassistant.service" \
  > /etc/systemd/system/instaassistant.service
mkdir -p /etc/nginx/ssl
if [ ! -f /etc/nginx/ssl/origin.crt ]; then
  openssl req -x509 -nodes -newkey rsa:2048 -days 825 \
    -keyout /etc/nginx/ssl/origin.key -out /etc/nginx/ssl/origin.crt \
    -subj "/CN=origin"
fi
cp "$APP/deploy/nginx.conf" /etc/nginx/sites-available/instaassistant
ln -sfn /etc/nginx/sites-available/instaassistant /etc/nginx/sites-enabled/instaassistant
rm -f /etc/nginx/sites-enabled/default
nginx -t

mkdir -p "$APP/data"
chown -R insta:insta "$APP"
systemctl daemon-reload
systemctl enable --now instaassistant
systemctl reload nginx
systemctl --no-pager --full status instaassistant
