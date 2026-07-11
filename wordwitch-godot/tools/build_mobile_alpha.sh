#!/bin/sh
set -eu

SCRIPT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
PROJECT_DIR=$(CDPATH= cd -- "$SCRIPT_DIR/.." && pwd)
PLATFORM=${1:-android}

sh "$SCRIPT_DIR/stage_mobile_assets.sh"
godot --headless --path "$PROJECT_DIR" --script res://tests/test_mobile_polish.gd

case "$PLATFORM" in
  android)
    mkdir -p "$PROJECT_DIR/build/android"
    godot --headless --path "$PROJECT_DIR" --export-debug "Android Alpha" "$PROJECT_DIR/build/android/wordwitch-alpha.apk"
    ;;
  ios)
    mkdir -p "$PROJECT_DIR/build/ios"
    godot --headless --path "$PROJECT_DIR" --export-debug "iOS Alpha" "$PROJECT_DIR/build/ios/WordwitchAlpha.ipa"
    ;;
  *)
    echo "Usage: $0 [android|ios]" >&2
    exit 2
    ;;
esac
