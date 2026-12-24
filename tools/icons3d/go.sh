#!/bin/bash
# go.sh <klasör> <modüller> <kimlikler ya da -> [boyut] [örnek]: iki koldan çeker
PY=${PY:-python}; O=$1; M=$2; L=$3; S=${4:-256}; N=${5:-48}; cd "$(dirname "$0")"
A=(--out "$O" --mods "$M" --size "$S" --samples "$N" --threads 2); [ "$L" != "-" ] && A+=(--only "$L") || A+=(--skip)
for k in 0 1; do $PY render.py "${A[@]}" --part $k/2 2>&1 | grep -E "§|Error|error|line [0-9]+" | grep -v CUEW & done; wait
