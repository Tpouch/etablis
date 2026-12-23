# Production runbook

How Établi runs on the VPS, and how to deploy, monitor and back it up. No secret belongs in this
file: secrets live in the stack's env file on the server only.

## What runs

`infra/docker-compose.prod.yml` holds four services:

| Service    | Image                                     | Reachable from                             |
| ---------- | ----------------------------------------- | ------------------------------------------ |
| `web`      | `ghcr.io/tpouch/etablis-web:<tag>`        | Nginx Proxy Manager (host port `WEB_PORT`) |
| `api`      | `ghcr.io/tpouch/etablis-api:<tag>`        | `web` only, through its `/api` rewrite     |
| `postgres` | `postgres:17`                             | `api` only                                 |
| `mailpit`  | `axllent/mailpit` (SMTP and UI, internal) | `api` only                                 |

- Only `web` publishes a port, which the host's firewall keeps for Nginx Proxy Manager
  (section 5).
- Checks from the server run inside the containers, with `docker compose exec` (section 4).
- The `api` container applies pending migrations, creates the template businesses if they are
  missing (section 6), then starts. Uploaded files live in the `storage`
  volume, the database in `pgdata`, the demo mailbox in `mailpit`.
- `web` and `api` run on a read-only root filesystem. They write only to `/tmp` and, for `web`,
  Next's caches (tmpfs, emptied when the container restarts), and for `api` the `storage` volume.
- `.github/workflows/docker-publish.yml` publishes both images after `ci` passes on `main`, tagged
  with the commit sha and `latest`. The web image is built with `API_INTERNAL_URL=http://api:4000`:
  `next build` freezes that target, so the API service must keep the name `api`.

## 1. DNS (Cloudflare)

Create two `A` records pointing at the server, both **DNS only** (grey cloud):

| Name       | Content         |
| ---------- | --------------- |
| `etabli`   | the server's IP |
| `*.etabli` | the server's IP |

DNS only because Cloudflare's universal certificate does not cover a second-level wildcard
(`*.etabli.devgoblin.fr`), and because Nginx Proxy Manager must see the visitor's address as the
connection's address (see section 5).

## 2. Wildcard certificate (Nginx Proxy Manager)

1. In Cloudflare, create an API token limited to **Zone, DNS, Edit** on the `devgoblin.fr` zone.
2. In Nginx Proxy Manager, **SSL Certificates, Add Let's Encrypt certificate**:
   - domains `etabli.devgoblin.fr` and `*.etabli.devgoblin.fr`;
   - **Use a DNS Challenge**, provider Cloudflare, with the token from step 1.

The token stays in Nginx Proxy Manager. Renewal is automatic.

## 3. The env file

Start from `infra/.env.prod.example` and fill it on the server (Coolify or Portainer environment
variables, never a committed file):

- `POSTGRES_PASSWORD`, `BETTER_AUTH_SECRET`, `REVALIDATE_SECRET`: one `openssl rand -hex 32` each.
  The API refuses to start with a placeholder or a secret shorter than 32 characters.
- `INTERNAL_SUBNET`: a private range that no other Docker network on the host uses (check with
  `docker network inspect $(docker network ls -q) --format '{{.Name}} {{range .IPAM.Config}}{{.Subnet}}{{end}}'`).
  The stack creates this network with `internal: true`: the API, Postgres and Mailpit have no
  route to the outside.
- `WEB_PORT`: the host port `web` publishes, `3100` unless something else on the host uses it.
- `IMAGE_TAG`: `latest`, or the full 40-character commit sha of a published image, to pin a
  version (and to roll back).

The compose file sets the API's `TRUST_PROXY` to `INTERNAL_SUBNET` and nothing wider: the API
takes the visitor's address from `X-Forwarded-For` only when the request comes from `web`, and the
per-IP rate limits depend on it (section 5 explains the whole chain). Every required value must be
set: Compose refuses to start the stack while one is empty.

## 4. Deploy the stack

The images are pulled from GHCR. New GHCR packages are private: either make `etablis-web` and
`etablis-api` public (package settings, the repository is public anyway), or give the server a
registry login with a token limited to `read:packages`.

- **Coolify**: new resource, **Docker Compose**, from this repository, compose file
  `infra/docker-compose.prod.yml`. Put the env file's values in the resource's environment
  variables. Coolify must not add its own proxy labels or domains to `web`: Nginx Proxy Manager is
  the proxy.
- **Portainer**: **Stacks, Add stack, Repository**, compose path `infra/docker-compose.prod.yml`.
  Put the values in the stack's environment variables.

Both use their own Compose project name. Find it with `docker compose ls`; the commands below call
it `<project>`.

Check from the server once the stack is healthy, after every deploy:

```sh
docker compose -p <project> exec web wget -qO- http://127.0.0.1:3000/api/health  # {"status":"ok"}
docker inspect -f '{{.Name}}: {{range $net, $_ := .NetworkSettings.Networks}}{{$net}} {{end}}' \
  $(docker compose -p <project> ps -q api web)
```

- The first goes through `web`'s `/api` rewrite to the API.
- The second must show `api` on `<project>_internal` only, and `web` on `<project>_internal` and
  `etabli-edge` only (`{{json .NetworkSettings.Networks}}` gives the details). The case to watch
  is Coolify, which can attach every container of a resource to its own per-resource network and
  to its proxy's: the API would then be reachable without going through `web`, and `web` from
  containers other than Nginx Proxy Manager. Detach those networks, or deploy with Portainer.

## 5. Proxy host (Nginx Proxy Manager)

Nginx Proxy Manager runs on another machine (`192.168.1.40`), so `web` publishes a port on the
Docker host: `WEB_PORT`, `3100` by default. Next's `/api` rewrite forwards `X-Forwarded-For` as it
receives it, so anything that can reach this port could pick the address the API rate-limits: the
host's firewall must keep it for Nginx Proxy Manager.

A rule in `ufw` has no effect on a port published by Docker: it goes in the `DOCKER-USER` chain. As
root on the Docker host, save this as `/etc/systemd/system/etabli-firewall.service`, so that the
rule comes back after a reboot:

```ini
[Unit]
Description=Keep the Etabli web port for Nginx Proxy Manager
After=docker.service
Requires=docker.service
PartOf=docker.service

[Service]
Type=oneshot
RemainAfterExit=yes
Environment="RULE=-p tcp -m conntrack --ctstate DNAT --ctorigdstport 3100 --ctdir ORIGINAL ! -s 192.168.1.40 -j DROP"
ExecStart=/bin/sh -c 'iptables -C DOCKER-USER $RULE 2>/dev/null || iptables -I DOCKER-USER $RULE'
ExecStop=/bin/sh -c 'iptables -D DOCKER-USER $RULE'

[Install]
WantedBy=multi-user.target
```

```sh
systemctl daemon-reload
systemctl enable --now etabli-firewall
iptables -S DOCKER-USER   # shows the DROP rule
```

Do it before the first deploy. Change `3100` in the rule if you change `WEB_PORT`.

One proxy host serves both the product and every showcase site:

- **Details**: domain names `etabli.devgoblin.fr` and `*.etabli.devgoblin.fr`, scheme `http`,
  forward hostname the Docker host's address, port `3100` (`WEB_PORT`). Leave
  **Cache Assets** off (Next sets its own cache headers). **Block Common Exploits** can stay on.
- **SSL**: the wildcard certificate, **Force SSL**, **HTTP/2 Support**, **HSTS Enabled** and
  **HSTS Subdomains**.
- **Advanced**: replace the default location, because Nginx Proxy Manager's default _appends_ the
  client's `X-Forwarded-For` header to its own. A visitor could then send any address and dodge the
  per-IP rate limits. This location _overwrites_ it with the connection's address:

  ```nginx
  # The largest body web passes on whole: a quote request with five 8 MiB photos (the
  # proxyClientMaxBodySize of apps/web/next.config.ts). Nginx Proxy Manager allows 2000m.
  client_max_body_size 42m;

  location / {
    proxy_set_header Host               $host;
    proxy_set_header X-Forwarded-Scheme $scheme;
    proxy_set_header X-Forwarded-Proto  $scheme;
    # Overwrite, never append: only the address of the connection is trusted.
    proxy_set_header X-Forwarded-For    $remote_addr;
    proxy_set_header X-Real-IP          $remote_addr;
    proxy_pass       $forward_scheme://$server:$port$request_uri;
  }

  # The web server's internal routes (on-demand revalidation): only the API calls them, directly
  # on `WEB_INTERNAL_URL` over the internal network, never through this proxy.
  location /internal/ {
    return 404;
  }
  ```

  `web` refuses `/internal/*` on the public hosts too (`apps/web/proxy.ts`); this block keeps it
  off the internet even if that check changes.

The visitor's address reaches the API's rate limits through three links, and each one is needed:

1. Nginx Proxy Manager overwrites `X-Forwarded-For` with the address of the connection.
2. Only Nginx Proxy Manager can reach `web`: the firewall rule drops every other address on the
   port `web` publishes.
3. `web` passes the header on unchanged: the `/api` rewrite forwards it as it is, and the web
   server's own calls relay the visitor's `X-Forwarded-For` (read with `next/headers`). The API
   trusts it only from the internal network, where `web` is its one hop (section 3).

Check the result:

```sh
curl -sI https://etabli.devgoblin.fr | grep -i strict-transport-security
curl -s -o /dev/null -w '%{http_code}\n' -X POST https://etabli.devgoblin.fr/internal/revalidate
docker exec <npm container> grep -n 'X-Forwarded-For' /data/nginx/proxy_host/<id>.conf
curl -m 5 http://<docker host>:3100/api/health   # from a machine other than 192.168.1.40
```

The second command must print `404`. The third must show only the `$remote_addr` line, never
`$proxy_add_x_forwarded_for`. The fourth must time out.

## 6. The template businesses

The api image ships the seed of the two template businesses (`menuiserie-lambert`,
`morel-paysage`), which demo instances copy. The `api` container creates the missing ones each time
it starts, so the first deploy needs no command. Those already there are left as they are.

To repair them, or to apply a new version of their content, reset them:

```sh
docker compose -p <project> exec api node dist/seed/run.js
```

This puts back their original content (rows and photos) and touches no other business.

## 7. Monitoring (Uptime Kuma)

Add these HTTP monitors to the public status page:

| Monitor          | URL                                              | Check                   |
| ---------------- | ------------------------------------------------ | ----------------------- |
| API              | `https://etabli.devgoblin.fr/api/health`         | keyword `"status":"ok"` |
| Product site     | `https://etabli.devgoblin.fr/`                   | status 200              |
| Showcase website | `https://menuiserie-lambert.etabli.devgoblin.fr` | status 200              |

Turn on the certificate expiry notification on one of them. The showcase monitor passes once the
template businesses exist (section 6).

## 8. Backups

A nightly script dumps the database and archives the uploaded files, keeps 14 days on the server
and copies each night's files off the server. Save it as `/usr/local/bin/etabli-backup`
(`chmod 700`), with `PROJECT` set to the stack's project name and `REMOTE` to an
[rclone](https://rclone.org) remote (object storage or another server) configured for root:

```sh
#!/bin/sh
set -eu
PROJECT=etabli-prod           # docker compose ls
REMOTE=offsite:etabli-backups # rclone remote and path
DIR=/var/backups/etabli
KEEP_DAYS=14
STAMP=$(date +%F)

mkdir -p "$DIR"
# Database, custom format (restored with pg_restore).
docker compose -p "$PROJECT" exec -T postgres \
  pg_dump -U etabli -d etabli --format=custom > "$DIR/etabli-$STAMP.dump"
# Uploaded files.
docker run --rm -v "${PROJECT}_storage:/data/storage:ro" -v "$DIR:/backup" alpine \
  tar czf "/backup/storage-$STAMP.tar.gz" -C /data storage

# Retention on the server; set the remote's own retention (bucket lifecycle) to match.
find "$DIR" -type f -mtime +"$KEEP_DAYS" -delete
rclone copy "$DIR" "$REMOTE" --max-age 24h
```

Run it every night with `/etc/cron.d/etabli-backup`:

```cron
30 3 * * * root /usr/local/bin/etabli-backup >> /var/log/etabli-backup.log 2>&1
```

Restore with `web` and `api` stopped, so nothing writes while the data comes back:

```sh
docker compose -p <project> stop web api
docker compose -p <project> exec -T postgres pg_restore -U etabli -d etabli --clean --if-exists < etabli-<date>.dump
docker run --rm -v <project>_storage:/data/storage -v "$PWD":/backup alpine \
  tar xzf /backup/storage-<date>.tar.gz -C /data
docker compose -p <project> start api web
```

## 9. Updates and rollback

Each merge to `main` publishes new `latest` images. Redeploy the stack (Coolify or Portainer pulls
the images again); the API applies new migrations when it starts. Migrations only go forward: to
roll back across a migration, restore the backup taken before the update, then set `IMAGE_TAG` to
the full 40-character sha of the previous commit.

Base images (`node:24-alpine` in both Dockerfiles, `postgres` and `mailpit` in the compose file) are
pinned by digest, with their tag in a comment, so a rebuild never picks up an image nobody
reviewed. To take a new one, read the digest of its tag and replace it, in its own pull request:

```sh
docker buildx imagetools inspect node:24-alpine --format '{{json .Manifest.Digest}}'
```
