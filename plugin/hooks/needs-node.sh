#!/bin/sh
# Session start: says so when Node.js is missing or older than 22. Every script of the plugin needs it, the setup that
# installs it included, so this check is plain sh and uses only what every system has. Silent when all is well.
v=$(node --version 2>/dev/null)
v=${v#v}
major=${v%%.*}
case $major in ''|*[!0-9]*) major=0 ;; esac
[ "$major" -ge 22 ] && exit 0

case $(uname -s) in
  Darwin) how='with Homebrew, `brew install node`; without it, the founder runs the installer from https://nodejs.org (the LTS version)' ;;
  Linux) how='with nvm (https://github.com/nvm-sh/nvm), `nvm install 22`; or their system'"'"'s own way, from https://nodejs.org' ;;
  *) how='`winget install --id OpenJS.NodeJS.LTS -e --source winget --accept-source-agreements`; with no winget, the founder runs the installer from https://nodejs.org (the LTS version)' ;;
esac
[ "$major" -gt 0 ] && found="too old here (version $v; it needs 22 or newer)" || found='not on this computer'
echo "Full Stack Founder: Node.js is $found, and every script of this plugin needs it: nothing in it works until then, its checks for passwords and keys included. When the founder says hi or asks for anything from this plugin, do this first. Say in plain words: \"One free tool is missing: Node.js. It runs everything I do here. Shall I install it? It takes a few minutes.\" Only on their yes, install it: $how. Then ask them to close Claude Code and open it again, and say hi: a running session doesn't see the new tool. Don't run the plugin's scripts or any other setup before that."
