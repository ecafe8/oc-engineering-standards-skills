#!/usr/bin/env bash
# 管理只读参考仓库：add / sync / list / remove / verify / migrate。
# 仅依赖 bash 与 git；所有路径相对项目根目录，项目根由 git 推断（否则取当前目录）。
set -eo pipefail

CONF_NAME=.references.conf
NAME_RE='^[A-Za-z0-9_][A-Za-z0-9._-]*(/[A-Za-z0-9_][A-Za-z0-9._-]*)*$'

fail() {
  printf '%s\n' "$*" >&2
  exit 1
}

usage() {
  cat <<'EOF'
用法：sync-reference.sh [--dir 目录] <命令> [参数]

命令：
  add <url> [--name 名称] [--branch 分支] [--ref tag|sha]   克隆并登记
  sync [名称]                                               同步全部或指定仓库
  list                                                      列出已登记仓库
  remove <名称>                                             删除仓库及其登记
  verify [名称]                                             检查只读状态
  migrate [--dry-run]                                       把 submodule 迁移为清单登记

目录默认 references，可用 --dir 或环境变量 REFERENCES_DIR 覆盖（须为项目内相对路径）。
清单文件：<目录>/.references.conf，每行「名称 URL [分支|-] [ref|-]」。
EOF
}

DIR=${REFERENCES_DIR:-references}
while (( $# )); do
  case $1 in
    --dir) [[ $# -ge 2 ]] || fail "--dir 需要参数"; DIR=$2; shift 2 ;;
    --dir=*) DIR=${1#--dir=}; shift ;;
    *) break ;;
  esac
done
while [[ $DIR == */ ]]; do DIR=${DIR%/}; done
DIR=${DIR#./}
case "/$DIR/" in
  // | /../* | */../* | /./* | */./* | /*//*) fail "无效目录：$DIR" ;;
esac
[[ -n $DIR && $DIR != /* ]] || fail "目录必须是项目内的相对路径：$DIR"

ROOT=$(git rev-parse --show-toplevel 2>/dev/null || pwd -P)
cd "$ROOT"
CONF="$DIR/$CONF_NAME"

check_name() {
  [[ $1 =~ $NAME_RE ]] ||
    fail "无效名称：$1（仅允许字母、数字、._-，可用 / 分层，每段不得以 . 或 - 开头）"
}

check_url() {
  case "$1" in
    -* | '' | *[[:space:]]*) fail "无效 URL：$1" ;;
  esac
}

check_no_symlink() {
  local p=$1
  while :; do
    [[ ! -L $p ]] || fail "路径包含符号链接：$p"
    [[ $p == */* ]] || break
    p=${p%/*}
  done
}

lock_tree() {
  find "$1" -name .git -prune -o \( -type f -o -type d \) -exec chmod a-w {} +
}

unlock_tree() {
  find "$1" -name .git -prune -o \( -type f -o -type d \) -exec chmod u+w {} +
}

# 保证 <目录> 及 dest 的上层目录可写，便于新建或删除检出。
unlock_parents() {
  local p=${1%/*}
  while [[ $p != . && -d $p ]]; do
    [[ -w $p ]] || chmod u+w "$p"
    [[ $p == */* ]] || break
    p=${p%/*}
  done
}

entries() {
  [[ -f $CONF ]] || return 0
  grep -v '^[[:space:]]*\(#\|$\)' "$CONF" || true
}

# 按名称或末段名称匹配清单条目，打印匹配行。
find_entries() {
  local key=$1 name url branch ref
  while read -r name url branch ref _; do
    if [[ -z $key || $key == "$name" || $key == "${name##*/}" ]]; then
      printf '%s %s %s %s\n' "$name" "$url" "${branch:--}" "${ref:--}"
    fi
  done < <(entries)
}

ensure_ignore() {
  git rev-parse --git-dir >/dev/null 2>&1 || return 0
  grep -qxF "/$DIR/*" .gitignore 2>/dev/null && return 0
  {
    [[ ! -s .gitignore ]] || printf '\n'
    printf '%s\n' "# reference-repos：只读参考仓库，仅清单入库" \
      "/$DIR/*" "!/$DIR/$CONF_NAME"
  } >> .gitignore
  printf '已更新 .gitignore（忽略 /%s/*，保留清单）\n' "$DIR"
}

append_entry() {
  local name=$1 url=$2 branch=$3 ref=$4 line
  mkdir -p "$DIR"
  [[ -f $CONF ]] || printf '%s\n' \
    "# 名称 URL [分支|-] [ref|-]；由 reference-repos skill 维护" > "$CONF"
  line="$name $url $branch $ref"
  while [[ $line == *' -' ]]; do line=${line% -}; done
  printf '%s\n' "$line" >> "$CONF"
}

set_readonly_remote() {
  git -C "$1" config remote.origin.pushurl DISABLED
}

sync_one() (
  set -e
  local name=$1 url=$2 branch=$3 ref=$4 dest="$DIR/$1" target
  local depth=()
  [[ $branch != - ]] || branch=
  [[ $ref != - ]] || ref=
  check_name "$name"
  check_url "$url"
  check_no_symlink "$dest"

  trap 'rc=$?; if [[ -d $dest ]]; then lock_tree "$dest" || rc=1; fi; exit "$rc"' EXIT
  trap 'exit 130' INT
  trap 'exit 143' TERM
  trap 'exit 129' HUP

  mkdir -p "$(dirname "$dest")"
  unlock_parents "$dest"

  if [[ -e $dest/.git ]]; then
    unlock_tree "$dest"
    [[ -z $(git -C "$dest" status --porcelain --untracked-files=all) ]] ||
      fail "$dest 有本地改动，请先处理后再同步。"
    [[ $(git -C "$dest" remote get-url origin) == "$url" ]] ||
      fail "$dest 的 origin 与清单不一致，请先核对。"
    if [[ $(git -C "$dest" rev-parse --is-shallow-repository) == true ]]; then
      depth=(--depth 1)
    fi
    target=${ref:-$branch}
    if [[ -z $target ]]; then
      target=$(git -C "$dest" ls-remote --symref origin HEAD |
        sed -n 's#^ref: refs/heads/\(.*\)[[:space:]]HEAD$#\1#p')
      [[ -n $target ]] || fail "无法确定 $dest 的远端默认分支。"
    fi
    git -C "$dest" fetch -q "${depth[@]}" origin "$target"
    git -C "$dest" -c advice.detachedHead=false checkout -q --detach FETCH_HEAD
  else
    if [[ -e $dest ]]; then
      [[ -d $dest && -z $(ls -A "$dest") ]] ||
        fail "目标路径已被占用且没有 Git 检出：$dest"
    fi
    local options=(--depth 1 --single-branch)
    if [[ -n $branch ]]; then options+=(--branch "$branch"); fi
    git clone -q "${options[@]}" -- "$url" "$dest"
    if [[ -n $ref ]]; then
      git -C "$dest" fetch -q --depth 1 origin "$ref"
      git -C "$dest" -c advice.detachedHead=false checkout -q --detach FETCH_HEAD
    fi
  fi
  set_readonly_remote "$dest"
  printf '  -> %s\n' "$(git -C "$dest" rev-parse --short HEAD)"
)

verify_one() {
  local name=$1 url=$2 dest="$DIR/$1" problems=0 writable
  if [[ ! -e $dest/.git ]]; then
    printf '✗ %s 未克隆（运行 sync）\n' "$name"
    return 1
  fi
  writable=$(find "$dest" -name .git -prune -o ! -type l -perm -u+w -print -quit)
  if [[ -n $writable ]]; then
    printf '✗ %s 存在可写文件：%s\n' "$name" "$writable"
    problems=1
  fi
  if [[ -n $(git -C "$dest" status --porcelain --untracked-files=all) ]]; then
    printf '✗ %s 有本地改动\n' "$name"
    problems=1
  fi
  if [[ $(git -C "$dest" config --get remote.origin.pushurl || true) != DISABLED ]]; then
    printf '✗ %s 未禁用 push\n' "$name"
    problems=1
  fi
  if [[ $(git -C "$dest" remote get-url origin) != "$url" ]]; then
    printf '✗ %s 的 origin 与清单不一致\n' "$name"
    problems=1
  fi
  (( problems )) || printf '✓ %s\n' "$name"
  return "$problems"
}

acquire_lock() {
  mkdir -p "$DIR"
  [[ -w $DIR ]] || chmod u+w "$DIR"
  mkdir "$DIR/.sync.lock" 2>/dev/null ||
    fail "无法获取同步锁，请确认没有其他任务（或删除 $DIR/.sync.lock）。"
  trap 'rmdir "$DIR/.sync.lock" 2>/dev/null || true' EXIT
  trap 'exit 130' INT
  trap 'exit 143' TERM
  trap 'exit 129' HUP
}

cmd_add() {
  local url= name= branch=- ref=-
  while (( $# )); do
    case $1 in
      --name) [[ $# -ge 2 ]] || fail "--name 需要参数"; name=$2; shift 2 ;;
      --branch) [[ $# -ge 2 ]] || fail "--branch 需要参数"; branch=$2; shift 2 ;;
      --ref) [[ $# -ge 2 ]] || fail "--ref 需要参数"; ref=$2; shift 2 ;;
      -*) fail "未知选项：$1" ;;
      *) [[ -z $url ]] || fail "只能指定一个 URL"; url=$1; shift ;;
    esac
  done
  [[ -n $url ]] || fail "用法：add <url> [--name 名称] [--branch 分支] [--ref tag|sha]"
  check_url "$url"
  if [[ -z $name ]]; then
    name=${url%/}
    name=${name##*/}
    name=${name##*:}
    name=${name%.git}
  fi
  check_name "$name"
  [[ -z $(find_entries "$name") ]] || fail "已登记：$name"
  acquire_lock
  printf '克隆 %s\n' "$name"
  sync_one "$name" "$url" "$branch" "$ref"
  append_entry "$name" "$url" "$branch" "$ref"
  ensure_ignore
}

cmd_sync() {
  local key=${1-} name url branch ref status=0 found=0
  acquire_lock
  while read -r name url branch ref; do
    found=1
    printf '同步 %s\n' "$name"
    if ! sync_one "$name" "$url" "$branch" "$ref"; then status=1; fi
  done < <(find_entries "$key")
  (( found )) || fail "没有匹配的参考仓库：${key:-（清单为空）}"
  return "$status"
}

cmd_list() {
  local name url branch ref state
  while read -r name url branch ref; do
    state=未克隆
    [[ ! -e $DIR/$name/.git ]] ||
      state=$(git -C "$DIR/$name" rev-parse --short HEAD 2>/dev/null || echo 异常)
    printf '%s\t%s\t分支=%s\tref=%s\t%s\n' "$name" "$url" "$branch" "$ref" "$state"
  done < <(find_entries "")
}

cmd_remove() {
  local key=${1-} line name
  [[ -n $key ]] || fail "用法：remove <名称>"
  line=$(find_entries "$key")
  [[ -n $line ]] || fail "没有匹配的参考仓库：$key"
  [[ $(printf '%s\n' "$line" | wc -l) -eq 1 ]] || fail "多个仓库匹配 $key，请指定完整名称。"
  name=${line%% *}
  check_name "$name"
  check_no_symlink "$DIR/$name"
  acquire_lock
  if [[ -e $DIR/$name ]]; then
    unlock_parents "$DIR/$name"
    unlock_tree "$DIR/$name"
    chmod -R u+w "$DIR/$name/.git" 2>/dev/null || true
    rm -rf "${DIR:?}/$name"
    local p=${name%/*}
    while [[ $name == */* && -d $DIR/$p ]] && rmdir "$DIR/$p" 2>/dev/null; do
      [[ $p == */* ]] || break
      p=${p%/*}
    done
  fi
  awk -v n="$name" '$1 != n' "$CONF" > "$CONF.tmp"
  mv "$CONF.tmp" "$CONF"
  printf '已删除 %s\n' "$name"
}

cmd_verify() {
  local name url branch ref status=0 found=0
  while read -r name url branch ref; do
    found=1
    verify_one "$name" "$url" || status=1
  done < <(find_entries "${1-}")
  (( found )) || fail "没有匹配的参考仓库：${1:-（清单为空）}"
  return "$status"
}

# 把 .gitmodules 中位于 <目录>/ 下的 submodule 迁移为清单登记。
cmd_migrate() {
  local dry=0 key value sm path name url branch dest gitdir count=0
  [[ ${1-} != --dry-run ]] || dry=1
  [[ -f .gitmodules ]] || fail "没有 .gitmodules，无需迁移。"
  git rev-parse --git-dir >/dev/null 2>&1 || fail "迁移需要在 git 仓库内执行。"
  if (( ! dry )); then
    acquire_lock
    git add .gitmodules
  fi

  while read -r key value; do
    sm=${key#submodule.}
    sm=${sm%.path}
    path=$value
    [[ $path == "$DIR"/* ]] || continue
    name=${path#"$DIR"/}
    check_name "$name"
    dest=$path
    url=$(git config -f .gitmodules --get "submodule.$sm.url" || true)
    branch=$(git config -f .gitmodules --get "submodule.$sm.branch" || true)
    [[ -n $url ]] || fail "submodule $sm 缺少 url"
    case "$url" in
      ./* | ../*)
        [[ -e $dest/.git ]] ||
          fail "$sm 使用相对 URL 且没有检出，请改成绝对 URL 后重试。"
        url=$(git -C "$dest" remote get-url origin)
        ;;
    esac
    [[ -n $branch && $branch != . ]] || branch=-
    check_url "$url"
    count=$((count + 1))
    printf '迁移 %s -> %s %s\n' "$path" "$url" "$branch"
    (( dry )) && continue

    if [[ -z $(find_entries "$name") ]]; then
      append_entry "$name" "$url" "$branch" -
    fi
    if [[ -n $(git ls-files --stage -- ":(literal)$path" | grep '^160000 ' || true) ]]; then
      git rm -q --cached -- "$path"
    fi
    if [[ -f $dest/.git ]]; then
      gitdir=$(sed -n 's/^gitdir: //p' "$dest/.git")
      case "$gitdir" in /*) ;; *) gitdir="$dest/$gitdir" ;; esac
      [[ -d $gitdir ]] || fail "找不到 $dest 的 git 目录：$gitdir"
      unlock_parents "$dest"
      unlock_tree "$dest"
      rm -f "$dest/.git"
      mv "$gitdir" "$dest/.git"
      git config --file "$dest/.git/config" --unset core.worktree || true
      set_readonly_remote "$dest"
      lock_tree "$dest"
    elif [[ -d $dest/.git ]]; then
      set_readonly_remote "$dest"
    fi
    git config -f .gitmodules --remove-section "submodule.$sm" 2>/dev/null || true
    git add .gitmodules
    git config --remove-section "submodule.$sm" 2>/dev/null || true
  done < <(git config -f .gitmodules --get-regexp '^submodule\..*\.path$' || true)

  (( count )) || fail "$DIR/ 下没有 submodule，无需迁移。"
  (( dry )) && { printf '（仅预览，未做任何改动）\n'; return 0; }

  if [[ ! -s .gitmodules ]] || ! grep -q '^\[submodule' .gitmodules; then
    git rm -q -f --ignore-unmatch .gitmodules
    rm -f .gitmodules
  fi
  ensure_ignore
  printf '迁移完成。请运行 verify 检查，再提交 %s、.gitignore 与 .gitmodules 的变更。\n' "$CONF"
}

cmd=${1-}
[[ -z $cmd ]] || shift
case "$cmd" in
  add) cmd_add "$@" ;;
  sync) cmd_sync "$@" ;;
  list) cmd_list ;;
  remove) cmd_remove "$@" ;;
  verify) cmd_verify "$@" ;;
  migrate) cmd_migrate "$@" ;;
  -h | --help | help | '') usage ;;
  *) usage >&2; exit 1 ;;
esac
