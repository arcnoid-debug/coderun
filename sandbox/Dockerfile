# syntax=docker/dockerfile:1
FROM node:26.15.1-trixie-slim AS typescript
RUN --mount=type=cache,target=/root/.npm npm install --prefix /opt/ts --omit=dev --no-audit --no-fund typescript@7 @types/node@26

FROM gcc:16.2.0-trixie AS gcc
RUN cd /usr/local \
  && rm -rf libexec/gcc/*/*/go1 libexec/gcc/*/*/cgo libexec/gcc/*/*/vet libexec/gcc/*/*/test2json libexec/gcc/*/*/buildid libexec/gcc/*/*/lto1 \
    lib64/go lib64/libgo* lib/go bin/*gccgo* bin/go bin/gofmt bin/lto-dump bin/gcov* lib/gcc/*/*/plugin libexec/gcc/*/*/plugin libexec/gcc/*/*/install-tools lib64/lib*san* share/man share/info share/locale share/gcc-*

FROM golang:1.27.5-trixie AS go
RUN cd /usr/local/go \
  && rm -rf test api doc misc src/cmd bin/gofmt pkg/tool/*/cgo pkg/tool/*/cover pkg/tool/*/fix pkg/tool/*/preprofile pkg/tool/*/vet \
  && find src -name '*_test.go' -delete \
  && find src -type d -name testdata -prune -exec rm -rf {} + \
  && GOCACHE=/opt/gocache CGO_ENABLED=0 go build -trimpath std

FROM rust:1.100.1-slim-trixie AS rust
RUN mkdir /opt/rust \
  && cp -r /usr/local/rustup/toolchains/*/bin /usr/local/rustup/toolchains/*/lib /opt/rust/ \
  && rm -f /opt/rust/bin/cargo* /opt/rust/bin/rustdoc /opt/rust/bin/rustfmt /opt/rust/bin/rust-gdb* /opt/rust/bin/rust-lldb

FROM python:3.15.3-slim-trixie AS python
RUN cd /usr/local && rm -rf include share lib/python*/test lib/python*/idlelib lib/python*/tkinter lib/python*/turtledemo lib/python*/ensurepip lib/python*/site-packages/pip*

FROM ruby:4.0.10-slim-trixie AS ruby
RUN cd /usr/local && rm -rf include share lib/ruby/gems/*/cache lib/ruby/gems/*/doc lib/*.a

FROM php:8.6.1-cli-trixie AS php
RUN cd /usr/local && rm -rf include php/man lib/php/build lib/php/test lib/php/doc bin/phpdbg bin/php-cgi

FROM perl:5.44.0-slim-trixie AS perl
RUN cd /usr/local && rm -rf man && find lib -name '*.pod' -delete

FROM eclipse-temurin:25.0.5.1_2-jdk-noble AS java
RUN jlink --add-modules java.se,jdk.compiler,jdk.unsupported,jdk.zipfs --strip-debug --no-man-pages --no-header-files --output /opt/jre

FROM mcr.microsoft.com/dotnet/sdk:11.0.101 AS dotnet
RUN mkdir -p /opt/dotnet/packs /opt/dotnet/shared \
  && cd /usr/share/dotnet \
  && cp -r dotnet host /opt/dotnet/ \
  && cp -r shared/Microsoft.NETCore.App /opt/dotnet/shared/ \
  && cp -r packs/Microsoft.NETCore.App.Ref /opt/dotnet/packs/ \
  && find /opt/dotnet/packs -name '*.xml' -delete \
  && cp -rL sdk/*/Roslyn/bincore /opt/dotnet/roslyn \
  && rm -rf /opt/dotnet/roslyn/??/ /opt/dotnet/roslyn/??-*/ /opt/dotnet/roslyn/vbc* /opt/dotnet/roslyn/*VisualBasic* /opt/dotnet/roslyn/VBCSCompiler* \
  && for dll in /opt/dotnet/packs/Microsoft.NETCore.App.Ref/*/ref/*/*.dll; do echo "-r:$dll"; done > /opt/dotnet/csc.rsp \
  && printf '{"runtimeOptions":{"tfm":"net11.0","framework":{"name":"Microsoft.NETCore.App","version":"%s"}}}' "$(ls shared/Microsoft.NETCore.App)" > /opt/dotnet/runtimeconfig.json

FROM haskell:9.14.1-slim-bookworm AS haskell
RUN cd /opt/ghc/*/ \
  && rm -rf share bin/haddock* lib/*/bin/ghc-iserv* \
  && find . \( -name '*.p_hi' -o -name '*.p_o' -o -name '*_p.a' -o -name '*_p-ghc*.so' -o -name '*_debug*' -o -name '*.dyn_hi' -o -name 'haddock*' \) -prune -exec rm -rf {} + \
  && find lib/*/lib/*linux*/ghc-9* lib/*/lib/*linux*/Cabal* lib/*/lib/*linux*/ghci-* \( -name '*.a' -o -name '*.hi' \) -delete \
  && sed -i 's/-fuse-ld=gold/-fuse-ld=bfd/; s/"ld\.gold"/"ld"/' lib/*/lib/settings

FROM debian:trixie-20261218-slim AS ocaml
RUN --mount=type=cache,target=/var/cache/apt,sharing=locked --mount=type=cache,target=/var/lib/apt,sharing=locked \
  apt-get update && apt-get install -y --no-install-recommends ocaml-nox \
  && cp -r "$(ocamlopt -where)" /opt/ocaml && cd /opt/ocaml \
  && rm -rf compiler-libs ocamldoc \
  && find . \( -name '*.cmt' -o -name '*.cmti' -o -name '*.cma' -o -name '*.cmo' \) -delete

FROM debian:trixie-20261218-slim AS downloads
ARG TARGETARCH
RUN --mount=type=cache,target=/var/cache/apt,sharing=locked --mount=type=cache,target=/var/lib/apt,sharing=locked \
  apt-get update && apt-get install -y --no-install-recommends ca-certificates curl unzip xz-utils gcc make libc6-dev
RUN case "$TARGETARCH" in \
    arm64) arch=aarch64 sum=a1546d5646eb184437918d6635ca6b762a0e889eac09cef720ee7a1ed3fe7795 ;; \
    amd64) arch=x86_64 sum=3581863e3cbcfd0fce0efc682ce7e9e93da96668a977791d356a26d2a7e9b17a ;; \
    *) exit 1 ;; \
  esac \
  && curl -fsSL -o zig.tar.xz "https://ziglang.org/download/0.17.1/zig-$arch-linux-0.17.1.tar.xz" \
  && echo "$sum  zig.tar.xz" | sha256sum -c \
  && mkdir /opt/zig && tar -xf zig.tar.xz -C /opt/zig --strip-components=1 && rm -rf zig.tar.xz /opt/zig/doc \
  && rm -rf /opt/zig/lib/libc /opt/zig/lib/libcxx /opt/zig/lib/libcxxabi /opt/zig/lib/libtsan /opt/zig/lib/libunwind /opt/zig/lib/docs /opt/zig/lib/build-web
RUN curl -fsSL -o kotlin.zip https://github.com/JetBrains/kotlin/releases/download/v2.5.0/kotlin-compiler-2.5.0.zip \
  && echo "eed3e0c994d7588d27f74e80c5623a97118006d78ed2c5bb756af97903815a27  kotlin.zip" | sha256sum -c \
  && unzip -q kotlin.zip -d /opt && rm kotlin.zip \
  && find /opt/kotlinc/lib -type f ! -name kotlin-compiler.jar ! -name kotlin-stdlib.jar ! -name 'kotlin-reflect.jar' ! -name 'kotlin-script-runtime.jar' ! -name 'trove4j.jar' ! -name 'kotlinx-coroutines-core-jvm.jar' ! -name 'annotations-*.jar' -delete
RUN curl -fsSL -o lua.tar.gz https://www.lua.org/ftp/lua-5.5.1.tar.gz \
  && echo "1c4b4068d67061f2a2231ad2b5422e77acea1487ea9890f6320af614f4373dce  lua.tar.gz" | sha256sum -c \
  && tar -xzf lua.tar.gz && make -C lua-5.5.1 linux && cp lua-5.5.1/src/lua /opt/lua

FROM node:26.15.1-trixie-slim AS sandbox
LABEL org.opencontainers.image.source=https://github.com/anishshobithps/coderun
RUN --mount=type=cache,target=/var/cache/apt,sharing=locked --mount=type=cache,target=/var/lib/apt,sharing=locked \
  apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates binutils libc6-dev libgmp-dev libffi-dev libmpc3 libmpfr6 libisl23 libzstd1 \
    libssl3t64 libsqlite3-0 libbz2-1.0 liblzma5 zlib1g libreadline8t64 libncursesw6 libuuid1 \
    libyaml-0-2 libxml2 libargon2-1 libonig5 libcurl4t64 libsodium23 libicu76 r-base-core \
  && rm -rf /var/log/apt /usr/share/doc /usr/share/man /usr/share/info \
    /usr/lib/R/doc /usr/lib/R/library/*/help /usr/lib/R/library/*/html /usr/lib/R/library/*/doc /usr/lib/R/library/*/tests /usr/lib/R/library/*/demo

COPY --link --from=haskell /opt/ghc /opt/ghc
COPY --link --from=rust /opt/rust /opt/rust
COPY --link --from=gcc /usr/local/ /usr/local/
COPY --link --from=go /usr/local/go /usr/local/go
COPY --link --from=go /opt/gocache /opt/gocache
COPY --link --from=downloads /opt/zig /opt/zig
COPY --link --from=dotnet /opt/dotnet /opt/dotnet
COPY --link --from=java /opt/jre /opt/java
COPY --link --from=downloads /opt/kotlinc /opt/kotlinc
COPY --link --from=ocaml /opt/ocaml /opt/ocaml
COPY --link --from=ocaml /usr/bin/ocamlopt.opt /usr/local/bin/ocamlopt
COPY --link --from=python /usr/local/ /usr/local/
COPY --link --from=ruby /usr/local/ /usr/local/
COPY --link --from=php /usr/local/ /usr/local/
COPY --link --from=perl /usr/local/ /usr/local/
COPY --link --from=downloads /opt/lua /usr/local/bin/lua
COPY --link --from=typescript /opt/ts /opt/ts

ENV PATH=/opt/java/bin:/opt/dotnet:/opt/zig:/usr/local/go/bin:/opt/rust/bin:/opt/ts/node_modules/.bin:$PATH \
  GOCACHE=/opt/gocache \
  OCAMLLIB=/opt/ocaml \
  GOTOOLCHAIN=local \
  GOTELEMETRY=off \
  CGO_ENABLED=0 \
  DOTNET_ROOT=/opt/dotnet \
  DOTNET_CLI_TELEMETRY_OPTOUT=1 \
  DOTNET_EnableDiagnostics=0 \
  LANG=C.UTF-8 \
  HOME=/tmp

RUN ln -s /opt/ghc/*/bin/ghc /usr/local/bin/ghc \
  && ln -s /usr/local/bin/gcc /usr/local/bin/cc \
  && echo /usr/local/lib64 > /etc/ld.so.conf.d/000-gcc.conf && ldconfig \
  && mkdir /tmp/warm && cd /tmp/warm \
  && echo 'class Main { public static void main(String[] a) { System.out.println(1); } }' > Main.java \
  && java -XX:AOTCacheOutput=/opt/javac.aot -m jdk.compiler/com.sun.tools.javac.Main Main.java \
  && echo 'fun main() { println(readln().uppercase()) }' > main.kt \
  && java -XX:AOTCacheOutput=/opt/kotlinc.aot -cp /opt/kotlinc/lib/kotlin-compiler.jar org.jetbrains.kotlin.cli.jvm.K2JVMCompiler -kotlin-home /opt/kotlinc -d out main.kt \
  && printf '%s\n' 'const std = @import("std");' 'pub fn main(init: std.process.Init) !void {' \
    '    var out: [64]u8 = undefined;' '    var writer = std.Io.File.stdout().writer(init.io, &out);' \
    '    try writer.interface.print("{d}\\n", .{1});' '    try writer.interface.flush();' '}' > main.zig \
  && zig build-exe main.zig --global-cache-dir /opt/zigcache \
  && cd / && rm -rf /tmp/warm /tmp/.[!.]*

COPY --link harness.mjs /opt/harness.mjs
USER 10001:10001
WORKDIR /work
CMD ["node", "/opt/harness.mjs"]
