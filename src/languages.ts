export interface Language {
  name: string;
  file: string;
  compile?: readonly string[];
  run: readonly string[];
}

export const languages = {
  c: {
    name: 'C',
    file: 'main.c',
    compile: ['gcc', '-O2', '-o', 'main', 'main.c', '-lm'],
    run: ['./main'],
  },
  cpp: {
    name: 'C++',
    file: 'main.cpp',
    compile: ['g++', '-O2', '-std=c++26', '-o', 'main', 'main.cpp'],
    run: ['./main'],
  },
  rust: {
    name: 'Rust',
    file: 'main.rs',
    compile: ['rustc', '--edition=2024', '-O', '-o', 'main', 'main.rs'],
    run: ['./main'],
  },
  go: {
    name: 'Go',
    file: 'main.go',
    compile: ['go', 'build', '-trimpath', '-o', 'main', 'main.go'],
    run: ['./main'],
  },
  java: {
    name: 'Java',
    file: 'Main.java',
    compile: [
      'java',
      '-XX:AOTCache=/opt/javac.aot',
      '-m',
      'jdk.compiler/com.sun.tools.javac.Main',
      'Main.java',
    ],
    run: ['java', '-XX:+UseSerialGC', 'Main'],
  },
  kotlin: {
    name: 'Kotlin',
    file: 'main.kt',
    compile: [
      'java',
      '-XX:AOTCache=/opt/kotlinc.aot',
      '-cp',
      '/opt/kotlinc/lib/kotlin-compiler.jar',
      'org.jetbrains.kotlin.cli.jvm.K2JVMCompiler',
      '-kotlin-home',
      '/opt/kotlinc',
      '-d',
      'out',
      'main.kt',
    ],
    run: ['java', '-XX:+UseSerialGC', '-cp', 'out:/opt/kotlinc/lib/kotlin-stdlib.jar', 'MainKt'],
  },
  csharp: {
    name: 'C#',
    file: 'main.cs',
    compile: [
      'dotnet',
      '/opt/dotnet/roslyn/csc.dll',
      '-nologo',
      '-optimize',
      '-out:main.dll',
      '@/opt/dotnet/csc.rsp',
      'main.cs',
    ],
    run: ['dotnet', 'exec', '--runtimeconfig', '/opt/dotnet/runtimeconfig.json', 'main.dll'],
  },
  python: { name: 'Python', file: 'main.py', run: ['python3', 'main.py'] },
  javascript: { name: 'JavaScript', file: 'main.js', run: ['node', 'main.js'] },
  typescript: {
    name: 'TypeScript',
    file: 'main.mts',
    compile: [
      'tsc',
      '--target',
      'esnext',
      '--module',
      'nodenext',
      '--types',
      'node',
      '--typeRoots',
      '/opt/ts/node_modules/@types',
      '--skipLibCheck',
      'main.mts',
    ],
    run: ['node', 'main.mjs'],
  },
  ruby: { name: 'Ruby', file: 'main.rb', run: ['ruby', 'main.rb'] },
  php: { name: 'PHP', file: 'main.php', run: ['php', 'main.php'] },
  perl: { name: 'Perl', file: 'main.pl', run: ['perl', 'main.pl'] },
  lua: { name: 'Lua', file: 'main.lua', run: ['lua', 'main.lua'] },
  bash: { name: 'Bash', file: 'main.sh', run: ['bash', 'main.sh'] },
  r: { name: 'R', file: 'main.R', run: ['Rscript', 'main.R'] },
  haskell: {
    name: 'Haskell',
    file: 'Main.hs',
    compile: ['ghc', '-O', '-o', 'main', 'Main.hs'],
    run: ['./main'],
  },
  ocaml: {
    name: 'OCaml',
    file: 'main.ml',
    compile: ['ocamlopt', '-o', 'main', 'main.ml'],
    run: ['./main'],
  },
  zig: {
    name: 'Zig',
    file: 'main.zig',
    compile: [
      'sh',
      '-c',
      'cp -r /opt/zigcache /tmp/zig && zig build-exe --global-cache-dir /tmp/zig main.zig',
    ],
    run: ['./main'],
  },
  fortran: {
    name: 'Fortran',
    file: 'main.f90',
    compile: ['gfortran', '-O2', '-o', 'main', 'main.f90'],
    run: ['./main'],
  },
} as const satisfies Record<string, Language>;

export type LanguageId = keyof typeof languages;
