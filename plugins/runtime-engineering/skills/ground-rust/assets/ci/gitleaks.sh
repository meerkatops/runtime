#!/bin/sh
# The secret scan: gitleaks' built-in rules at the installed version; no repo config or ignore file is read.
#   ci/gitleaks.sh         the working tree
#   ci/gitleaks.sh <revs>  the commits <revs> names: HEAD for history, <base>..<head> for a range
# Exit 0 clean (an empty range is clean); 1 a secret found, rule and file only; 2 the scan could not run.
set -u
cd "$(dirname "$0")/.." || exit 2
command -v gitleaks >/dev/null 2>&1 || { echo "gitleaks: not on PATH; brew install gitleaks" >&2; exit 2; }
# Built-in rules only: a config from the env or the scanned tree would let a repo weaken its own scan.
unset GITLEAKS_CONFIG GITLEAKS_CONFIG_TOML
for f in .gitleaks.toml .gitleaksignore; do
  if [ -e "$f" ] || git ls-files --error-unmatch "$f" >/dev/null 2>&1; then
    echo "gitleaks: $f in the tree would change the scan; remove it" >&2; exit 2
  fi
done
work=$(mktemp -d "${TMPDIR:-/tmp}/gitleaks.XXXXXX")
trap 'rm -rf "$work"' EXIT
set -- "${1:-}"
own="--no-banner --redact --log-level error --ignore-gitleaks-allow"
if [ -z "$1" ]; then
  # gitleaks dir reads no .gitignore, so it would scan target/'s build output: scan a copy of git's file list instead.
  # Each stage is checked on its own, so a failed list or copy exits 2 and never reads as a clean scan.
  mkdir "$work/tree" || exit 2
  # Only a checkout whose top level is this folder counts: a tree inside another repo would list that repo's files.
  unset GIT_DIR GIT_WORK_TREE GIT_INDEX_FILE GIT_COMMON_DIR
  if [ "$(git rev-parse --show-toplevel 2>/dev/null)" = "$(pwd -P)" ]; then
    git ls-files -z -co --exclude-standard >"$work/all" 2>"$work/copy-err" || { cat "$work/copy-err" >&2; exit 2; }
  else
    # No .git: scan everything but target/ and .git, so a .gitignore never narrows the scan.
    set -- -path ./target -o -path ./.git
    find . \( "$@" \) -prune -o -type f -print0 >"$work/all" 2>"$work/copy-err" || { cat "$work/copy-err" >&2; exit 2; }
    set -- ""
  fi
  xargs -0 sh -c 'for f do if [ -f "$f" ]; then printf "%s\0" "$f"; fi; done' sh <"$work/all" >"$work/files" 2>>"$work/copy-err" || {
    cat "$work/copy-err" >&2; exit 2; }
  tar --null -T "$work/files" -cf "$work/tree.tar" 2>>"$work/copy-err" || { cat "$work/copy-err" >&2; exit 2; }
  tar -xf "$work/tree.tar" -C "$work/tree" 2>>"$work/copy-err" || { cat "$work/copy-err" >&2; exit 2; }
  if [ -s "$work/copy-err" ]; then cat "$work/copy-err" >&2; echo "gitleaks: copying the tree logged an error" >&2; exit 2; fi
  if [ -s "$work/all" ] && [ -z "$(ls -A "$work/tree")" ]; then echo "gitleaks: git lists files but none were copied" >&2; exit 2; fi
  if [ ! -s "$work/all" ] && [ -n "$(find . \( -path ./target -o -path ./.git \) -prune -o -type f -print | head -1)" ]; then
    echo "gitleaks: no file listed, but the tree holds files" >&2; exit 2
  fi
  # shellcheck disable=SC2086 # one word per option
  (cd "$work/tree" && gitleaks dir $own --gitleaks-ignore-path "$work/none" --report-format json \
    --report-path "$work/report.json" .) 2>"$work/err"
  code=$?
else
  # gitleaks splits its log options at spaces, so a revision holding one, or an option, is refused.
  case "$1" in -* | *[[:space:]]*) echo "gitleaks: $1 is not a revision or range" >&2; exit 2 ;; esac
  if ! count=$(git rev-list --count "$1" 2>"$work/err"); then
    cat "$work/err" >&2
    exit 2
  fi
  if [ "$count" -eq 0 ]; then
    echo "gitleaks: $1 holds no commit, so it is clean"
    exit 0
  fi
  # shellcheck disable=SC2086 # one word per option
  gitleaks git $own --gitleaks-ignore-path "$work/none" --report-format json --report-path "$work/report.json" \
    --log-opts="--text --no-textconv --no-ext-diff --diff-merges=separate $1" . 2>"$work/err"
  code=$?
fi
if [ -s "$work/err" ]; then
  cat "$work/err" >&2
  echo "gitleaks: the scanner logged an error, so the scan is not clean" >&2
  exit 2
fi
case $code in
  0) echo "gitleaks: clean" ;;
  1)
    grep -oE '"(RuleID|File)": *"[^"]*"' "$work/report.json" | sed 's/^"[A-Za-z]*": *//' | paste -d' ' - - |
      sed 's/^/gitleaks: found /'
    exit 1
    ;;
  *) echo "gitleaks: exited $code without a verdict" >&2; exit 2 ;;
esac
