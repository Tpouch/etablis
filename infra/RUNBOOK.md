# Production runbook

How Établi runs on the VPS, and how to deploy, monitor and back it up. No secret belongs in this
file: secrets live in the stack's env file on the server only.

## What runs

`infra/docker-compose.prod.yml` holds four services:

| Service    | Image                                     | Reachable from                               |
| ---------- | ----------------------------------------- | -------------------------------------------- |
| `web`      | `ghcr.io/tpouch/etablis-web:<tag>`        | Nginx Proxy Manager (proxy network, `:3000`) |
| `api`      | `ghcr.io/tpouch/etablis-api:<tag>`        | `web` only, through its `/api` rewrite       |
| `postgres` | `postgres:17`                             | `api` only                                   |
| `mailpit`  | `axllent/mailpit` (SMTP and UI, internal) | `api` only                                   |

- Only `web` is published, on `127.0.0.1:3000` (loopback, for checks from the server) and on the
  proxy network shared with Nginx Proxy Manager. Nothing else listens outside Docker.
- The `api` container applies pending migrations, then starts. Uploaded files live in the `storage`
  volume, the database in `pgdata`, the demo mailbox in `mailpit`.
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
- `PROXY_NETWORK` and `PROXY_IP`: the Docker network Nginx Proxy Manager is attached to, and the
  static address it has on it (section 5 sets both up).
- `INTERNAL_SUBNET`: a private range that no other Docker network on the host uses (check with
  `docker network inspect $(docker network ls -q) --format '{{.Name}} {{range .IPAM.Config}}{{.Subnet}}{{end}}'`).
  The stack creates this network with `internal: true`: the API, Postgres and Mailpit have no
  route to the outside.
- `IMAGE_TAG`: `latest`, or the full 40-character commit sha of a published image, to pin a
  version (and to roll back).

The compose file builds the API's `TRUST_PROXY` from `INTERNAL_SUBNET` and `PROXY_IP`, and
nothing wider: the API takes the visitor's address from `X-Forwarded-For` only through these two
hops (Nginx Proxy Manager, then `web`), and the per-IP rate limits depend on it. Every required
value must be set: Compose refuses to start the stack while one is empty.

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

Check from the server once the stack is healthy:

```sh
curl -s http://127.0.0.1:3000/api/health   # {"status":"ok"}
```

## 5. Proxy host (Nginx Proxy Manager)

Nginx Proxy Manager needs a static address on the proxy network, because the API trusts that one
address and not the whole network. Create the network with an explicit subnet, once:

```sh
docker network create --subnet 172.30.43.0/24 proxy
```

Then attach Nginx Proxy Manager to it with a fixed address, in its own stack:

```yaml
services:
  app:
    networks:
      proxy:
        ipv4_address: 172.30.43.2
networks:
  proxy:
    external: true
```

In this example, `PROXY_NETWORK=proxy` and `PROXY_IP=172.30.43.2`.

One proxy host serves both the product and every showcase site:

- **Details**: domain names `etabli.devgoblin.fr` and `*.etabli.devgoblin.fr`, scheme `http`,
  forward hostname `web`, port `3000`. Leave **Cache Assets** off (Next sets its own cache headers).
  **Block Common Exploits** can stay on.
- **SSL**: the wildcard certificate, **Force SSL**, **HTTP/2 Support**, **HSTS Enabled** and
  **HSTS Subdomains**.
- **Advanced**: replace the default location, because Nginx Proxy Manager's default _appends_ the
  client's `X-Forwarded-For` header to its own. A visitor could then send any address and dodge the
  per-IP rate limits. This location _overwrites_ it with the connection's address:

  ```nginx
  location / {
    proxy_set_header Host               $host;
    proxy_set_header X-Forwarded-Scheme $scheme;
    proxy_set_header X-Forwarded-Proto  $scheme;
    # Overwrite, never append: only the address of the connection is trusted.
    proxy_set_header X-Forwarded-For    $remote_addr;
    proxy_set_header X-Real-IP          $remote_addr;
    proxy_pass       $forward_scheme://$server:$port$request_uri;
  }
  ```

Both halves are needed: this overwrite, and an API that trusts only `PROXY_IP` and the internal
network (section 3). Check the result:

```sh
curl -sI https://etabli.devgoblin.fr | grep -i strict-transport-security
docker exec <npm container> grep -n 'X-Forwarded-For' /data/nginx/proxy_host/<id>.conf
```

The second command must show only the `$remote_addr` line, never `$proxy_add_x_forwarded_for`.

## 6. First seed (pending)

**Pending:** the api image does not ship the seed of the template businesses
(`menuiserie-lambert`, `morel-paysage`) yet. It is added to the image, with its command here, once
the seed task is merged. Until then the production database starts empty.

## 7. Monitoring (Uptime Kuma)

Add these HTTP monitors to the public status page:

| Monitor      | URL                                      | Check                   |
| ------------ | ---------------------------------------- | ----------------------- |
| API          | `https://etabli.devgoblin.fr/api/health` | keyword `"status":"ok"` |
| Product site | `https://etabli.devgoblin.fr/`           | status 200              |

Turn on the certificate expiry notification on one of them.

**Pending, with the seed (section 6):** a third monitor on a showcase website,
`https://menuiserie-lambert.etabli.devgoblin.fr`, status 200. It can only pass once the template
businesses exist.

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
