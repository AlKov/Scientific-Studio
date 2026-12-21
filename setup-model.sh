#!/bin/sh
set -eu
mkdir -p model
for name in config.json model.bin tokenizer.json vocabulary.txt; do
  curl --fail --location --retry 3 "https://huggingface.co/Systran/faster-whisper-tiny/resolve/main/$name" -o "model/$name.part"
  mv "model/$name.part" "model/$name"
done
shasum -a 256 -c model.sha256
