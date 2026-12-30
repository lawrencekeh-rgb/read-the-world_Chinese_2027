#!/bin/sh
# Rebuilds src/assets/huang.woff2: Latin letters plus the few characters in the logo, tabs and island.
# Needs: pip install fonttools brotli, and ZCOOLQingKeHuangYou-Regular.ttf from github.com/google/fonts as $1.
python3 -m fontTools.subset "$1" --text=读世界今天阅生词进步写作口语听力玩古拍球探未挑战 --unicodes=U+20-7E --flavor=woff2 --output-file=src/assets/huang.woff2
