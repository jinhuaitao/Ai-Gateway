#!/usr/bin/env bash
# 交叉编译发布包：Linux / macOS / Windows
# 用法：./scripts/build-release.sh [版本号]
set -euo pipefail

cd "$(dirname "$0")/.."

VERSION="${1:-$(git describe --tags --always --dirty 2>/dev/null || echo dev)}"
VERSION="${VERSION#v}"
DIST="dist"
LDFLAGS="-s -w -X main.version=${VERSION}"

# 纯 Go 的 sqlite 驱动，关掉 CGO 才能交叉编译
export CGO_ENABLED=0

rm -rf "$DIST"
mkdir -p "$DIST"

targets=(
  "linux   amd64"
  "linux   arm64"
  "linux   arm  6"
  "darwin  amd64"
  "darwin  arm64"
  "windows amd64"
)

echo "构建版本: ${VERSION}"
echo

for t in "${targets[@]}"; do
  set -- $t
  GOOS="$1"; GOARCH="$2"; GOARM="${3:-}"
  name="ai-gateway_${VERSION}_${GOOS}_${GOARCH}${GOARM:+v$GOARM}"
  out="$DIST/$name/ai-gateway"
  [ "$GOOS" = "windows" ] && out="$out.exe"

  mkdir -p "$(dirname "$out")"
  GOOS="$GOOS" GOARCH="$GOARCH" GOARM="$GOARM" \
    go build -trimpath -ldflags "$LDFLAGS" -o "$out" .

  # 每个包附上说明，解压即用
  cp README.md LICENSE "$DIST/$name/" 2>/dev/null || true

  ( cd "$DIST/$name" && tar -czf "../${name}.tar.gz" . )
  rm -rf "$DIST/$name"
  printf "  %-42s %s\n" "${name}.tar.gz" "$(du -h "$DIST/${name}.tar.gz" | cut -f1)"
done

echo
echo "生成校验和..."
( cd "$DIST" && shasum -a 256 ./*.tar.gz > checksums.txt 2>/dev/null || sha256sum ./*.tar.gz > checksums.txt )

echo
ls -lh "$DIST"
echo
echo "完成：$DIST/"
