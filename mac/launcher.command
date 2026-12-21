#!/bin/bash
set -eu
umask 077
base="$HOME/Library/Application Support/Scientific Studio"
cd "$(cat "$base/current")"
export STUDIO_HOME="$base/Projects"
export STUDIO_MODEL="$PWD/model"
mkdir -p bin
ln -sf "$(env/bin/python -c 'import imageio_ffmpeg; print(imageio_ffmpeg.get_ffmpeg_exe())')" bin/ffmpeg
export PATH="$PWD/bin:$PATH"
echo "Keep this window open while editing. Save your work and press Control-C here to stop."
exec env/bin/python start.py
