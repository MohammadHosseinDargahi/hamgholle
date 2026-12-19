#!/bin/sh
set -eu
cd "$(dirname "$0")"
if ! node -e "if (+process.versions.node.split('.')[0]<24)process.exit(1)" 2>/dev/null; then
  echo "Downloading a verified portable Node.js 24 into this folder"
  platform=$(uname -s | tr '[:upper:]' '[:lower:]')
  case "$(uname -m)" in x86_64) arch=x64;; arm64|aarch64) arch=arm64;; *) echo 'Use Node.js 24';exit 1;; esac
  package="node-v24.24.0-$platform-$arch"
  case "$package" in
    node-v24.24.0-darwin-arm64) expected=a729e07b7a04780eaf657544ab0a6d6c25a64a06f835cbc4caf50d9fe4126e14;;
    node-v24.24.0-darwin-x64) expected=584e8ea7a28ae61bd74d550c23883026b6febf7c0def35588a0ff62128875272;;
    node-v24.24.0-linux-arm64) expected=b6f6681e3560e4d61ffbcd6686e25640624276f4b6b28015647bbeee0fb9a5a8;;
    node-v24.24.0-linux-x64) expected=dde10a3a9dc4b3a942ecd0aef322dd9ed3ad869eebe7988cfba8101efd6ea937;;
    *) echo 'Use Node.js 24'; exit 1;;
  esac
  mkdir -p tools
  if ! test -x "tools/$package/bin/node"; then
    curl -fSL --retry 2 "https://nodejs.org/dist/v24.24.0/$package.tar.gz" -o tools/node.tar.gz
    if command -v shasum >/dev/null; then actual=$(shasum -a 256 tools/node.tar.gz); else actual=$(sha256sum tools/node.tar.gz); fi
    [ "${actual%% *}" = "$expected" ] || { echo 'Node.js verification failed'; exit 1; }
    tar -xzf tools/node.tar.gz -C tools
  fi
  PATH="$PWD/tools/$package/bin:$PATH"
  export PATH
fi
node launch.mjs
printf "Press Enter to close."
read -r closing
