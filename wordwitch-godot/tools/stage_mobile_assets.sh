#!/bin/sh
set -eu

SCRIPT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
PROJECT_DIR=$(CDPATH= cd -- "$SCRIPT_DIR/.." && pwd)
REPO_DIR=$(CDPATH= cd -- "$PROJECT_DIR/.." && pwd)
SOURCE_DICT="$REPO_DIR/public/assets/dict.bin"
TARGET_DIR="$PROJECT_DIR/assets"
TARGET_DICT="$TARGET_DIR/dict.bin"

if [ ! -f "$SOURCE_DICT" ]; then
  echo "Missing source dictionary: $SOURCE_DICT" >&2
  exit 1
fi

mkdir -p "$TARGET_DIR"
cp "$SOURCE_DICT" "$TARGET_DICT"

SOURCE_SIZE=$(wc -c < "$SOURCE_DICT" | tr -d ' ')
TARGET_SIZE=$(wc -c < "$TARGET_DICT" | tr -d ' ')
if [ "$SOURCE_SIZE" != "$TARGET_SIZE" ]; then
  echo "Dictionary staging failed: size mismatch." >&2
  exit 1
fi

echo "Staged mobile dictionary: $TARGET_DICT ($TARGET_SIZE bytes)"
