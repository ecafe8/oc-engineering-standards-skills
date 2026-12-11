#!/usr/bin/env bash
# 术语表检查:front matter、锚点唯一、代码标识来源、相对链接、已弃用术语残留。
# 用法(在仓库根目录运行): check-glossary.sh [术语表目录] [扫描根目录...]
set -u

GLOSSARY="${1:-docs/glossary}"
shift 2>/dev/null || true
if [ "$#" -gt 0 ]; then ROOTS=("$@"); else ROOTS=(docs); fi

fail=0
err() { echo "ERROR: $*"; fail=1; }

[ -d "$GLOSSARY" ] || { echo "术语表目录不存在: $GLOSSARY"; exit 1; }
[ -f "$GLOSSARY/README.md" ] || err "缺少 $GLOSSARY/README.md"

# 1. front matter
for f in "$GLOSSARY"/*.md; do
  head -1 "$f" | grep -q '^---$' || { err "$f: 缺少 front matter"; continue; }
  fm=$(awk 'NR>1 && /^---$/{exit} NR>1{print}' "$f")
  echo "$fm" | grep -q '^kind:' || err "$f: front matter 缺少 kind"
  echo "$fm" | grep -q '^updated:' || err "$f: front matter 缺少 updated"
done

# 2. 锚点唯一
dups=$(grep -oh '<a id="[^"]*"></a>' "$GLOSSARY"/*.md | sort | uniq -d)
[ -z "$dups" ] || err "锚点 id 重复: $(echo "$dups" | tr '\n' ' ')"

# 3. 代码标识的来源
if [ -f "$GLOSSARY/identifiers.md" ]; then
  while IFS=$'\t' read -r ident src; do
    [ -n "$ident" ] || continue
    if [ ! -e "$src" ]; then
      err "identifiers.md: 来源不存在 $src(标识 $ident)"
    elif ! grep -rqF -- "$ident" "$src"; then
      err "identifiers.md: $src 中找不到标识 $ident"
    fi
  done < <(awk -F'|' '
    /^\|/ && !/规划中/ {
      id=$2; src=$4
      gsub(/^[ ]+|[ ]+$/, "", id); gsub(/^[ ]+|[ ]+$/, "", src)
      if (id !~ /^`/ || src !~ /^`/) next
      gsub(/`/, "", id); gsub(/`/, "", src)
      if (id ~ /^</ || src ~ /^</) next
      print id "\t" src
    }' "$GLOSSARY/identifiers.md")
fi

# 4. 相对链接
for f in "$GLOSSARY"/*.md; do
  dir=$(dirname "$f")
  while IFS= read -r link; do
    target="${link%%#*}"
    [ -n "$target" ] || continue
    case "$target" in http*|mailto:*|\<*) continue ;; esac
    [ -e "$dir/$target" ] || err "$f: 链接不可达 $link"
  done < <(grep -o '](\([^)]*\))' "$f" | sed 's/^](//; s/)$//')
done

# 5. 已弃用术语残留
while IFS= read -r term; do
  [ -n "$term" ] || continue
  hits=$(grep -rnF --include='*.md' --include='*.ts' --include='*.tsx' --include='*.json' \
    --exclude-dir=archive --exclude-dir=node_modules --exclude-dir=.git \
    -- "$term" "${ROOTS[@]}" 2>/dev/null | grep -v "^$GLOSSARY/")
  [ -z "$hits" ] || err "已弃用术语 \"$term\" 仍在使用:"$'\n'"$hits"
done < <(awk -F'|' '
  /^## 已弃用术语/ {f=1; next}
  /^## / {f=0}
  f && /^\|/ {
    t=$2; gsub(/^[ ]+|[ ]+$/, "", t); gsub(/`/, "", t)
    if (t == "" || t == "旧称" || t ~ /^[-: ]+$/ || t ~ /^</ || t == "—") next
    print t
  }' "$GLOSSARY/README.md" 2>/dev/null)

[ "$fail" -eq 0 ] && echo "glossary check ok"
exit "$fail"
