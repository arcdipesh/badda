#!/bin/sh
# Builds the web app, puts it in the iPhone app and makes the Xcode project. Needs a Mac with Xcode and `brew install xcodegen`.
set -e
cd "$(dirname "$0")"
pnpm --dir ../.. build
rm -rf site && cp -R ../web/dist site
# iPhones open HEIC photos by themselves. The offline worker and the site's own files have no job here.
rm -rf site/heic site/_headers site/sw.js site/workbox-*.js site/open-with.js site/manifest.webmanifest
export BADDA_VERSION=$(node -p "require('../../package.json').version")
export BADDA_BUILD=${BADDA_BUILD:-1}
xcodegen generate
