#!/usr/bin/env bash
# Scarica il motore alla versione fissata, ammette i .xlsm, lo costruisce e prepara il sito in dist/.
# Uso: bash motore/costruisci.sh   Servono git, Node 22 o successivo e circa 2 GB liberi.
set -euo pipefail
cd "$(dirname "$0")/.."

BASE=https://github.com/ranuts/document
COMMIT=f9ffc10acf56a67a981e6f3ba7c0b528734747bd

# 1. Sorgente alla versione fissata, riportato ogni volta allo stato originale.
git init -q .motore
git -C .motore fetch -q --depth 1 "$BASE" "$COMMIT"
git -C .motore checkout -qf FETCH_HEAD
git -C .motore clean -qfd

# 2. Le uniche modifiche alla base: .xlsm e .docm fra i formati ammessi. Se il testo atteso non c'è, ci si ferma.
for f in packages/shared/src/document-utils.ts public/sdkjs/common/wasm/x2t/x2t_helper.js; do
  sed -i "s/^\( *\)xlsx: 'cell',$/&\n\1xlsm: 'cell',/; s/^\( *\)docx: 'word',$/&\n\1docm: 'word',/" ".motore/$f"
  [ "$(grep -cE "^ *(xlsm: 'cell'|docm: 'word'),$" ".motore/$f")" = 2 ] || { echo "Modifica dei formati non riuscita: $f" >&2; exit 1; }
done

# 3. Costruzione. pnpm alla versione dichiarata dal motore.
pnpm=$(node -p "require('./.motore/package.json').packageManager")
(
  cd .motore
  npx -y "$pnpm" install --frozen-lockfile --config.engine-strict=false
  npx -y -p "$pnpm" sh ./bin/build.sh
)

# 4. Il sito: motore costruito, pagina di abaco, file di prova.
rm -rf dist
mv .motore/dist dist
node motore/prepara.mjs
