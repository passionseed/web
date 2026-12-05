# The one image CSII staging and PR previews use, for building and for serving.
# The operator installs this file; a PR cannot change it. Production builds on
# Vercel never read it.
#
# sync.py builds it once (tagged with a hash of this file) and then:
# - builds each commit in a container from it, with the slot's work directory
#   (in /dev/shm when the RAM budget allows) mounted at /w; and
# - serves each deployment from it, running `node server.js` from the
#   standalone output copied to ~/passionseed/web-deploy/runtime/.
# Nothing from a build lives in an image layer, so Docker never exports
# node_modules to the spinning disk.
FROM node:22-bookworm-slim
RUN npm install --global --no-fund --no-audit pnpm@10.25.0
ENV NEXT_TELEMETRY_DISABLED=1
