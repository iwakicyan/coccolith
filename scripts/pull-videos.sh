#!/bin/zsh
# 毎朝の Bluesky 動画投稿（bluesky-video.yml）で撮った動画を、Actions の Artifact から Mac に取り込む
# launchd（~/Library/LaunchAgents/com.coccolith.pull-videos.plist）から毎日呼ぶ。手で `zsh scripts/pull-videos.sh` でもよい
set -u

REPO=iwakicyan/coccolith
DEST=${COCCOLITH_VIDEO_DIR:-$HOME/Movies/coccolith}
GH=/opt/homebrew/bin/gh
DONE=$DEST/.downloaded   # 取り込み済みの run id（1行に1つ）

mkdir -p "$DEST"
touch "$DONE"

# launchd から動くときは gh の「使用中アカウント」が個人側になっていることもあるので、社用のトークンを直接渡す
export GH_TOKEN=$("$GH" auth token --user iwakicyan) || { echo "gh のトークンが取れない"; exit 1; }

"$GH" run list -R "$REPO" --workflow bluesky-video.yml --status success --limit 50 \
  --json databaseId --jq '.[].databaseId' |
while read -r id; do
  grep -qx "$id" "$DONE" && continue
  tmp=$(mktemp -d)
  if "$GH" run download "$id" -R "$REPO" -D "$tmp" 2>/dev/null; then
    # Artifact ごとにサブフォルダができるので、動画（mp4）だけを平らに移す（同名は上書きしない。撮影メモの json は持ってこない）
    find "$tmp" -type f -name "*.mp4" -exec mv -n {} "$DEST/" \;
    echo "$id" >> "$DONE"
    echo "取り込んだ: run $id"
  else
    echo "取り込めなかった（期限切れか Artifact なし）: run $id"
  fi
  rm -rf "$tmp"
done
