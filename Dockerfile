# 构建阶段
FROM golang:1.26-alpine AS builder

WORKDIR /src
# 纯 Go 的 sqlite 驱动，无需 CGO
ENV CGO_ENABLED=0 GOOS=linux

COPY go.mod go.sum ./
RUN go mod download

COPY . .
RUN go build -trimpath -ldflags "-s -w" -o /out/ai-gateway .

# 运行阶段
FROM alpine:3.20

RUN apk add --no-cache ca-certificates tzdata && \
    adduser -D -u 10001 gateway && \
    mkdir -p /data && chown gateway:gateway /data

WORKDIR /app
COPY --from=builder /out/ai-gateway /app/ai-gateway

USER gateway
VOLUME ["/data"]
EXPOSE 8080

ENV GATEWAY_ADDR=:8080 GATEWAY_DATA=/data
ENTRYPOINT ["/app/ai-gateway"]
