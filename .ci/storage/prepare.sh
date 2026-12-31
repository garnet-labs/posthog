set -euo pipefail
fetch() {
    local path=$1 digest=$2 file
    file=$(basename "$path")
    curl --silent --show-error --fail --retry 2 "https://raw.githubusercontent.com/$GITHUB_REPOSITORY/$revision/$path" -o "$file"
    echo "$digest  $file" | sha256sum --check -
}

    revision=367055cda41b1f8f72e79b3e23e60d2767f8b7fa
    fetch nodejs/src/session-replay/recording-rasterizer/storage.ts 3a322a766e1d172c76dbfb72d998b2a7be57c44fd95714aa16044ab53390595d
    fetch pnpm-lock.yaml 4a2a7a4951ebeaca91ee3f3bdd1d98a16dea12075e0d1775ca3c7f9b4bc7a472
    python3 - <<'PY'
import json
from pathlib import Path
versions = {
    "@aws-sdk/client-s3": "3.975.0",
    "@aws-sdk/credential-provider-node": "3.972.6",
    "@smithy/node-http-handler": "4.4.9",
    "https-proxy-agent": "7.0.6",
}
Path("package.json").write_text(json.dumps({"private": True, "packageManager": "pnpm@10.29.3", "dependencies": versions}))
lock = Path("pnpm-lock.yaml")
original = lock.read_text()
importer = "importers:\n  .:\n    dependencies:\n"
for name, version in versions.items():
    importer += f"      '{name}':\n        specifier: {version}\n        version: {version}\n"
lock.write_text(original.split("\ncatalogs:")[0] + "\n" + importer + "\npackages:\n" + original.split("\npackages:\n", 1)[1])
PY
    corepack pnpm install --frozen-lockfile --ignore-scripts
    echo '192.0.2.2 sts.us-east-1.amazonaws.com sts.amazonaws.com' | sudo tee -a /etc/hosts >/dev/null
    openssl req -x509 -newkey rsa:2048 -nodes -days 1 -subj '/CN=local' -addext 'subjectAltName=IP:192.0.2.2' -keyout local.key -out local.crt 2>/dev/null

sudo ip netns add fixtures
sudo ip link add app0 type veth peer name mail0 netns fixtures
sudo ip addr add 192.0.2.1/29 dev app0
sudo ip link set app0 up
sudo ip -n fixtures link set mail0 up
for address in 2 3 4; do
    sudo ip -n fixtures addr add "192.0.2.$address/29" dev mail0
done
sudo ip netns exec fixtures sudo -u "$(id -un)" python3 services.py "$1" >service.log 2>&1 &
for i in {1..50}; do
    if [[ -f ready ]]; then exit 0; fi
    sleep 0.1
done
cat service.log
exit 1
