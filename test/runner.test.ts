import assert from 'node:assert/strict';
import { after, describe, test } from 'node:test';
import { type LanguageId, languages } from '../src/languages.ts';
import { type RunResult, runCode } from '../src/runner.ts';

const hello: Record<LanguageId, string> = {
  c: `#include <stdio.h>
int main(void) { char s[64]; if (scanf("%63s", s) == 1) printf("hello %s\\n", s); }`,
  cpp: `#include <iostream>
#include <print>
#include <string>
int main() { std::string s; std::cin >> s; std::println("hello {}", s); }`,
  rust: `fn main() { let mut s = String::new(); std::io::stdin().read_line(&mut s).unwrap(); println!("hello {}", s.trim()); }`,
  go: `package main
import "fmt"
func main() { var s string; fmt.Scan(&s); fmt.Println("hello", s) }`,
  java: `public class Main { public static void main(String[] args) { var s = new java.util.Scanner(System.in).next(); System.out.println("hello " + s); } }`,
  kotlin: `fun main() { println("hello " + readln()) }`,
  csharp: `using System;
Console.WriteLine("hello " + Console.ReadLine());`,
  python: `print("hello", input())`,
  javascript: `const fs = require("node:fs"); console.log("hello", fs.readFileSync(0, "utf8").trim());`,
  typescript: `import { readFileSync } from "node:fs";
const name: string = readFileSync(0, "utf8").trim();
console.log("hello", name);`,
  ruby: `puts "hello #{gets.strip}"`,
  php: `<?php echo "hello ", trim(fgets(STDIN)), "\\n";`,
  perl: `my $s = <STDIN>; chomp $s; print "hello $s\\n";`,
  lua: `print("hello " .. io.read())`,
  bash: `read -r s; echo "hello $s"`,
  r: `s <- readLines("stdin", n = 1); cat(paste0("hello ", s, "\\n"))`,
  haskell: `main :: IO ()
main = getLine >>= \\s -> putStrLn ("hello " ++ s)`,
  ocaml: `let () = Printf.printf "hello %s\\n" (read_line ())`,
  zig: `const std = @import("std");
pub fn main(init: std.process.Init) !void {
    var buffer: [64]u8 = undefined;
    var reader = std.Io.File.stdin().reader(init.io, &buffer);
    const line = try reader.interface.takeDelimiterExclusive('\\n');
    var out: [64]u8 = undefined;
    var writer = std.Io.File.stdout().writer(init.io, &out);
    try writer.interface.print("hello {s}\\n", .{line});
    try writer.interface.flush();
}`,
  fortran: `program main
  character(len=64) :: s
  read(*,*) s
  print '(A,A)', 'hello ', trim(s)
end program`,
};

const timings: string[] = [];

function record(id: LanguageId, { compile, run }: RunResult): void {
  timings.push(`${id}: compile ${compile?.ms ?? '-'} ms, run ${run?.ms ?? '-'} ms`);
}

describe('runCode', { concurrency: 3 }, () => {
  for (const id of Object.keys(languages) as LanguageId[]) {
    test(`hello world with stdin: ${id}`, async () => {
      const result = await runCode(id, hello[id], 'world\n');
      record(id, result);
      assert.equal(result.run?.stdout, 'hello world\n', JSON.stringify(result));
      assert.equal(result.run?.exitCode, 0);
    });
  }

  test('compile error', async () => {
    const result = await runCode('c', 'int main( {', '');
    assert.notEqual(result.compile?.exitCode, 0);
    assert.match(result.compile?.stderr ?? '', /error/);
    assert.equal(result.run, undefined);
  });

  test('runtime error', async () => {
    const { run } = await runCode('python', "raise ValueError('boom')", '');
    assert.equal(run?.exitCode, 1);
    assert.match(run?.stderr ?? '', /boom/);
  });

  test('infinite loop times out', async () => {
    const { run } = await runCode('c', 'int main(void) { for (;;) {} }', '');
    assert.equal(run?.timedOut, true);
    assert.equal(run?.exitCode, null);
    assert.ok(run.ms >= 10_000 && run.ms < 12_000, `${run.ms}`);
  });

  test('compile time excludes run time', async () => {
    const code = '#include <unistd.h>\nint main(void) { sleep(3); }';
    const { compile, run } = await runCode('c', code, '');
    assert.ok(compile && compile.ms < 3000, `${compile?.ms}`);
    assert.ok(run && run.ms >= 3000 && run.ms < 3500, `${run?.ms}`);
  });

  test('huge output is truncated', async () => {
    const { run } = await runCode('python', "while True: print('x' * 1000)", '');
    assert.equal(run?.timedOut, true);
    assert.ok(run.stdout.length < 70_000);
    assert.match(run.stdout, /truncated/);
  });

  test('children holding pipes do not hang', async () => {
    const { run } = await runCode('bash', 'sleep 60 & setsid sleep 60 & echo done', '');
    assert.equal(run?.stdout, 'done\n');
    assert.ok(run.ms < 2000, `${run.ms}`);
  });

  test('fork bomb is contained', async () => {
    const { run } = await runCode('bash', 'bomb() { bomb | bomb & }; bomb; sleep 30', '');
    assert.ok(run, 'no run step');
  });

  test('memory hog is reported', async () => {
    const { run } = await runCode(
      'python',
      'x = []\nwhile True: x.append(bytearray(64 * 1024 * 1024))',
      '',
    );
    assert.notEqual(run?.exitCode, 0);
    assert.match(run?.stderr ?? '', /memory|MemoryError/i);
  });

  test('network is disabled', async () => {
    const { run } = await runCode(
      'python',
      "import socket; socket.create_connection(('1.1.1.1', 53), 2)",
      '',
    );
    assert.notEqual(run?.exitCode, 0);
  });

  test('user code cannot write into the harness', async () => {
    const code = "import os\nopen(f'/proc/{os.getppid()}/fd/1', 'w').write('forged')";
    const { run } = await runCode('python', code, '');
    assert.match(run?.stderr ?? '', /PermissionError/);
  });

  test('user code cannot signal the harness', async () => {
    const { run } = await runCode('bash', 'kill -STOP $PPID; kill -9 $PPID; echo alive', '');
    assert.equal(run?.stdout, 'alive\n');
    assert.match(run?.stderr ?? '', /not permitted/);
  });

  after(() => console.log(timings.sort().join('\n')));
});
