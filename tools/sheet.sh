#!/usr/bin/env bash
# Puts screenshots side by side into one contact sheet (ffmpeg).
# Usage: bash tools/sheet.sh out.png cellWidth file1.png file2.png ...
out=$1; w=$2; shift 2
args=(); f=""; i=0; s=""
for p in "$@"; do args+=(-i "$p"); f+="[$i:v]scale=$w:-1,pad=$((w+6)):ih:0:0:0x333333[v$i];"; s+="[v$i]"; i=$((i+1)); done
ffmpeg -loglevel error -y "${args[@]}" -filter_complex "${f}${s}hstack=inputs=$i" -frames:v 1 "$out"
