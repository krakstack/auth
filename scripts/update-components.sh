#!/usr/bin/env bash
set -euo pipefail
items=()
for file in src/components/effectcn/*.ts; do
  items+=("@effectcn/$(basename "$file" .ts)")
done
bunx --bun shadcn add -y -o "${items[@]}"
