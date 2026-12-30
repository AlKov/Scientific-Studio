#!/bin/bash
set -eu
umask 077
trap 'echo "Setup stopped. Check the message above, then run the installer again."; read -r -p "Press Return to close." || true' ERR
cd "$(dirname "$0")"
seed_file="$PWD/DeepSeek.private.json"
if [[ $(uname -s) != Darwin ]] || (( $(sw_vers -productVersion | cut -d. -f1) < 11 )); then
  echo "Requires macOS Big Sur 11 or later."
  exit 1
fi
if [[ $(uname -m) != x86_64 ]]; then
  echo "This build is for Intel Macs."
  exit 1
fi
  arch=x86_64
  wheel=28/e9/813f7eb9fb9694c4024362782c8933e37887b5195e189f80dc40f2da5958/uv-0.8.22-py3-none-macosx_10_12_x86_64.whl
  digest=89944e99b04cc8542cb5931306f1c593f00c9d6f2b652fffc4d84d12b915f911
base="$HOME/Library/Application Support/Scientific Studio"
if [[ -e "$HOME/Applications/Scientific Studio.command" && ! -f "$base/current" ]]; then
  echo "There is already a launcher at ~/Applications/Scientific Studio.command. Please move it before installing."
  exit 1
fi
mkdir -p "$base" "$HOME/Applications"
app=$(mktemp -d "$base/1.3.0-dev.2.XXXXXX")
echo "Installing Scientific Studio for $arch in your user account."
unzip -q Studio.zip -d "$app"
cd "$app"
echo "Downloading the Python installer from PyPI…"
curl -fSL --retry 3 "https://files.pythonhosted.org/packages/$wheel" -o uv.whl
echo "$digest  uv.whl" | shasum -a 256 -c -
unzip -p uv.whl uv-0.8.22.data/scripts/uv > uv
chmod 700 uv
export UV_PYTHON_INSTALL_DIR="$app/python" UV_NO_CONFIG=1
./uv venv --managed-python --python 3.12 env
./uv pip install --python env/bin/python --only-binary :all: -r "$arch.txt"
echo "Installing the speech model…"
sh setup-model.sh
env/bin/python -c 'import server, faster_whisper, imageio_ffmpeg; print(imageio_ffmpeg.get_ffmpeg_version())'
# Only seed an unconfigured personal install; existing settings are never overwritten.
env/bin/python seed_provider.py "$base/Projects/narration-provider.json" "$seed_file"
printf '%s\n' "$app" > "$app/current"
mv "$app/current" "$base/current"
install -m 700 launcher.command "$HOME/Applications/Scientific Studio.command"
echo "Setup finished. Next time, double-click Scientific Studio.command in ~/Applications."
exec /bin/bash "$HOME/Applications/Scientific Studio.command"
