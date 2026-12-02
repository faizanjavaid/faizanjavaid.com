# faizanjavaid.com

## Production deployment

Every push to `master` deploys the site to production over SSH. A deploy
can also be started manually for `master` from **Actions → Deploy to production**.

Create a protected GitHub environment named `production`, then add these
environment secrets:

| Secret | Value |
| --- | --- |
| `PRODUCTION_SSH_HOST` | Production server hostname or IP address |
| `PRODUCTION_SSH_PORT` | SSH port; optional, defaults to `22` |
| `PRODUCTION_SSH_USER` | A dedicated, unprivileged deployment user |
| `PRODUCTION_SSH_PRIVATE_KEY` | The deployment user's private SSH key |
| `PRODUCTION_SSH_KNOWN_HOSTS` | The server's verified `known_hosts` entry |
| `PRODUCTION_DEPLOY_PATH` | Absolute web root, for example `/var/www/faizanjavaid.com` |

The matching public key must be in the deployment user's
`~/.ssh/authorized_keys`. The user must be able to write to the deployment path,
and `rsync` 3.x must be installed on the production server.

Generate the known-hosts value from a trusted machine and verify its fingerprint
with the hosting provider before saving it:

```sh
ssh-keyscan -p 22 your-production-host.example.com
```

The workflow uploads the HTML page, public assets, favicon, robots.txt,
sitemap.xml, and PHP contact endpoint. The site requires no build step.
Files already on the server remain unless the deployment overwrites them
with a matching site file.

Set the web server's document root to the deployment directory and enable PHP
for `contact.php`. The contact form requires working PHP sessions and an
outbound mail transport for PHP's `mail()`. After the first deploy, load the
site and submit the contact form to verify delivery.
