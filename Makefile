BINARY  := gw
VERSION ?= $(shell git describe --tags --always --dirty 2>/dev/null || echo 1.0.0)
LDFLAGS := -s -w -X main.version=$(VERSION)

.PHONY: build run test release docker mock clean

build:
	CGO_ENABLED=0 go build -trimpath -ldflags "$(LDFLAGS)" -o $(BINARY) .

run: build
	./$(BINARY)

# 交叉编译全平台发布包（输出到 dist/）
release:
	./scripts/build-release.sh $(VERSION)

docker:
	docker build -t ai-gateway:$(VERSION) .

# 本地联调用的模拟上游
mock:
	python3 scripts/mock_upstream.py 19001 ok

clean:
	rm -f $(BINARY)
	rm -rf dist data
