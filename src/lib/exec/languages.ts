/** Languages users can run in the Arena, Codex and pair programming (executed on Wandbox's free sandbox). */
export type RunLanguage = {
  id: string;
  label: string;
  /** Monaco editor language id. */
  monaco: string;
  /** Wandbox compiler name. */
  compiler: string;
  ext: string;
  /** Extra Wandbox options (e.g. warnings, standard). */
  options?: string;
  compilerOptionRaw?: string;
  /** Program that reads all of standard input and prints it — a starting point. */
  template: string;
};

export const LANGUAGES: RunLanguage[] = [
  {
    id: "python",
    label: "Python 3",
    monaco: "python",
    compiler: "cpython-3.13.18",
    ext: "py",
    template: `import sys

def main():
    data = sys.stdin.read().split()
    # Write your solution here
    print(data)

if __name__ == "__main__":
    main()
`,
  },
  {
    id: "cpp",
    label: "C++ 20",
    monaco: "cpp",
    compiler: "gcc-13.2.0",
    ext: "cpp",
    options: "warning,c++2a",
    compilerOptionRaw: "-O2",
    template: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    // Write your solution here
    int n;
    if (cin >> n) cout << n << "\\n";
    return 0;
}
`,
  },
  {
    id: "java",
    label: "Java 22",
    monaco: "java",
    compiler: "openjdk-jdk-22+36",
    ext: "java",
    template: `import java.util.*;
import java.io.*;

// Keep the class name "Main".
class Main {
    public static void main(String[] args) throws IOException {
        BufferedReader br = new BufferedReader(new InputStreamReader(System.in));
        // Write your solution here
        String line = br.readLine();
        System.out.println(line);
    }
}
`,
  },
  {
    id: "c",
    label: "C (GCC 13)",
    monaco: "c",
    compiler: "gcc-13.2.0-c",
    ext: "c",
    options: "warning,c17",
    compilerOptionRaw: "-O2\n-lm",
    template: `#include <stdio.h>
#include <stdlib.h>
#include <string.h>

int main(void) {
    // Write your solution here
    int n;
    if (scanf("%d", &n) == 1) printf("%d\\n", n);
    return 0;
}
`,
  },
  {
    id: "javascript",
    label: "JavaScript (Node 20)",
    monaco: "javascript",
    compiler: "nodejs-20.17.0",
    ext: "js",
    template: `const input = require("fs").readFileSync(0, "utf8").trim().split(/\\s+/);
// Write your solution here
console.log(input);
`,
  },
  {
    id: "typescript",
    label: "TypeScript 5.6",
    monaco: "typescript",
    compiler: "typescript-5.6.2",
    ext: "ts",
    template: `declare const require: any;
const input: string[] = require("fs").readFileSync(0, "utf8").trim().split(/\\s+/);
// Write your solution here
console.log(input);
`,
  },
  {
    id: "csharp",
    label: "C# (Mono 6.12)",
    monaco: "csharp",
    compiler: "mono-6.12.0.199",
    ext: "cs",
    template: `using System;
using System.Linq;
using System.Collections.Generic;

class Program {
    static void Main() {
        // Write your solution here
        string line = Console.ReadLine();
        Console.WriteLine(line);
    }
}
`,
  },
  {
    id: "go",
    label: "Go 1.23",
    monaco: "go",
    compiler: "go-1.23.12",
    ext: "go",
    template: `package main

import (
	"bufio"
	"fmt"
	"os"
)

func main() {
	reader := bufio.NewReader(os.Stdin)
	// Write your solution here
	var n int
	fmt.Fscan(reader, &n)
	fmt.Println(n)
}
`,
  },
  {
    id: "rust",
    label: "Rust 1.82",
    monaco: "rust",
    compiler: "rust-1.82.0",
    ext: "rs",
    compilerOptionRaw: "-O",
    template: `use std::io::{self, Read};

fn main() {
    let mut input = String::new();
    io::stdin().read_to_string(&mut input).unwrap();
    // Write your solution here
    println!("{}", input.trim());
}
`,
  },
  {
    id: "ruby",
    label: "Ruby 3.4",
    monaco: "ruby",
    compiler: "ruby-3.4.9",
    ext: "rb",
    template: `input = STDIN.read.split
# Write your solution here
puts input.inspect
`,
  },
  {
    id: "php",
    label: "PHP 8.3",
    monaco: "php",
    compiler: "php-8.3.12",
    ext: "php",
    template: `<?php
$input = trim(stream_get_contents(STDIN));
// Write your solution here
echo $input, PHP_EOL;
`,
  },
  {
    id: "haskell",
    label: "Haskell (GHC 9.10)",
    monaco: "plaintext",
    compiler: "ghc-9.10.1",
    ext: "hs",
    template: `main :: IO ()
main = do
  input <- getContents
  -- Write your solution here
  putStrLn (unwords (words input))
`,
  },
  {
    id: "perl",
    label: "Perl 5",
    monaco: "perl",
    compiler: "perl-5.42.0",
    ext: "pl",
    template: `use strict;
use warnings;
my @input = split /\\s+/, do { local $/; <STDIN> } // "";
# Write your solution here
print join(" ", @input), "\\n";
`,
  },
  {
    id: "lua",
    label: "Lua 5.4",
    monaco: "lua",
    compiler: "lua-5.4.7",
    ext: "lua",
    template: `local input = io.read("a")
-- Write your solution here
print(input)
`,
  },
  {
    id: "r",
    label: "R 4.4",
    monaco: "r",
    compiler: "r-4.4.1",
    ext: "r",
    template: `con <- file("stdin")
lines <- readLines(con)
close(con)
# Write your solution here
cat(lines, sep = "\\n")
`,
  },
  {
    id: "julia",
    label: "Julia 1.10",
    monaco: "julia",
    compiler: "julia-1.10.5",
    ext: "jl",
    template: `input = read(stdin, String)
# Write your solution here
println(strip(input))
`,
  },
  {
    id: "d",
    label: "D (DMD)",
    monaco: "plaintext",
    compiler: "dmd-2.109.1",
    ext: "d",
    template: `import std.stdio;

void main() {
    // Write your solution here
    foreach (line; stdin.byLine) writeln(line);
}
`,
  },
  {
    id: "zig",
    label: "Zig 0.13",
    monaco: "plaintext",
    compiler: "zig-0.13.0",
    ext: "zig",
    template: `const std = @import("std");

pub fn main() !void {
    const stdout = std.io.getStdOut().writer();
    // Write your solution here
    try stdout.print("Hello, Zig!\\n", .{});
}
`,
  },
  {
    id: "nim",
    label: "Nim 2.2",
    monaco: "plaintext",
    compiler: "nim-2.2.10",
    ext: "nim",
    template: `let input = stdin.readAll()
# Write your solution here
echo input
`,
  },
  {
    id: "pascal",
    label: "Pascal (FPC)",
    monaco: "pascal",
    compiler: "fpc-3.2.2",
    ext: "pas",
    template: `program Main;
var n: integer;
begin
  { Write your solution here }
  readln(n);
  writeln(n);
end.
`,
  },
  {
    id: "groovy",
    label: "Groovy 4",
    monaco: "plaintext",
    compiler: "groovy-4.0.23",
    ext: "groovy",
    template: `def input = System.in.text
// Write your solution here
println input.trim()
`,
  },
  {
    id: "bash",
    label: "Bash",
    monaco: "shell",
    compiler: "bash",
    ext: "sh",
    template: `#!/bin/bash
# Write your solution here
read -r line
echo "$line"
`,
  },
  {
    id: "sql",
    label: "SQL (SQLite)",
    monaco: "sql",
    compiler: "sqlite-3.46.1",
    ext: "sql",
    template: `-- Write your queries here
CREATE TABLE students (id INTEGER PRIMARY KEY, name TEXT, marks INTEGER);
INSERT INTO students (name, marks) VALUES ('Asha', 91), ('Ravi', 78), ('Meera', 85);
SELECT name, marks FROM students ORDER BY marks DESC;
`,
  },
];

export const LANGUAGE_BY_ID = Object.fromEntries(LANGUAGES.map((l) => [l.id, l])) as Record<string, RunLanguage>;

export function languageForFile(name: string) {
  const ext = name.split(".").pop()?.toLowerCase();
  return LANGUAGES.find((l) => l.ext === ext);
}
