#!/bin/sh
set -e

bun /opt/prisma/node_modules/prisma/build/index.js migrate deploy

exec "$@"
