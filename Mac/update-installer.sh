#!/bin/bash
# Arguments are passed separately by the updater, never interpolated into code.
set -eu
parent_pid="$1"
target="$2"
staged="$3"
backup="$4"
status="$5"
ack="$6"
for ((i=0;i<60;i++)); do
  if ! kill -0 "$parent_pid" 2>/dev/null; then break; fi
  sleep 1
done
if kill -0 "$parent_pid" 2>/dev/null; then
  echo 'Programmet ble ikke avsluttet. Ingen filer er erstattet.' > "$status"
  exit 1
fi
if ! /bin/mv "$target" "$backup"; then
  echo 'Kunne ikke flytte den gamle appen. Ingen oppdatering er installert.' > "$status"
  exit 1
fi
if ! /bin/mv "$staged" "$target"; then
  /bin/mv "$backup" "$target"
  echo 'Installasjonen mislyktes. Forrige versjon er gjenopprettet.' > "$status"
  /usr/bin/open "$target"
  exit 1
fi
echo 'Oppdateringen er installert. Starter Hybelstrøm …' > "$status"
if /usr/bin/open "$target"; then
  for ((i=0;i<45;i++)); do
    if [[ -f "$ack" ]]; then
      echo 'Oppdateringen er installert og Hybelstrøm er startet.' > "$status"
      exit 0
    fi
    sleep 1
  done
fi
# Preserve both bundles on failure; do not overwrite the user's data.
if /bin/mv "$target" "$staged" && /bin/mv "$backup" "$target"; then
  echo 'Den nye versjonen startet ikke. Forrige versjon er gjenopprettet.' > "$status"
  /usr/bin/open "$target"
fi
exit 1
