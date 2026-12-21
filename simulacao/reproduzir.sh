#!/usr/bin/env bash
# Executar com bash simulacao/reproduzir.sh
set -euo pipefail
cd "$(dirname "$0")/.."
py="${PYTHON:-python3}"
export OMP_NUM_THREADS="${OMP_NUM_THREADS:-5}"
pasta=$(mktemp -d)
trap 'rm -f "$pasta/mangalele" "$pasta/matriz" "$pasta/medidas.csv"; rmdir "$pasta"' EXIT
mkdir -p resultados
g++ -Wall -Wextra -O3 -std=c++17 -fopenmp simulacao/mangalele.cpp -o "$pasta/mangalele"
"$pasta/mangalele" test
"$py" simulacao/experimentos.py > "$pasta/matriz"
"$pasta/mangalele" < "$pasta/matriz" > "$pasta/medidas.csv"
"$py" simulacao/apurar.py "$pasta/medidas.csv"
