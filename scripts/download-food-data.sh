#!/bin/bash
# Downloads the official food data into data/raw. Safe to run again.
# Run from the plate folder: bash scripts/download-food-data.sh
cd "$(dirname "$0")/.." || exit 1
mkdir -p data/raw
failed=0

get() { # name, url
  local file="data/raw/$1"
  if [ -s "$file" ]; then echo "Already have $1"; return; fi
  echo "Downloading $1"
  curl -fL --retry 2 --progress-bar -o "$file.part" "$2"
  # A blocked download can come back as a web page, so check the file type.
  case "$(head -c 4 "$file.part" 2>/dev/null)" in
    PK*|%PDF) mv "$file.part" "$file" ;;
    *) rm -f "$file.part"; failed=1
       echo "FAILED: open this in your browser and save it as $file"
       echo "  $2" ;;
  esac
}

FAO=https://www.fao.org/fileadmin
USDA=https://fdc.nal.usda.gov/fdc-datasets
get wafct_2019.xlsx "$FAO/user_upload/faoweb/2020/WAFCT_2019.xlsx"
get fao_density_v2.xlsx "$FAO/templates/food_composition/documents/density_DB_v2_0_final-1__1_.xlsx"
get fao_density_v2.pdf "$FAO/templates/food_composition/documents/density_DB_v2_0_01.pdf"
get usda_fndds_2024-10-31.zip "$USDA/FoodData_Central_survey_food_json_2024-10-31.zip"
get usda_sr_legacy_2018-04.zip "$USDA/FoodData_Central_sr_legacy_food_json_2018-04.zip"
get usda_foundation_2026-10-29.zip "$USDA/FoodData_Central_foundation_food_json_2026-10-29.zip"

if [ "$failed" = 1 ]; then echo "Some files are missing. See above."; exit 1; fi
echo "All 6 files are in data/raw."
