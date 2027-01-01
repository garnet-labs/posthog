set -euo pipefail
test -f ready
: > observations.jsonl
timeout 40s env -i PATH="$PATH" HOME="$PWD" NODE_EXTRA_CA_CERTS="$PWD/local.crt" node --experimental-strip-types storage.mjs
echo 'Operation completed'
