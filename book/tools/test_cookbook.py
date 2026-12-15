#!/usr/bin/env python3
"""Run every python block in book/chapters/h-code-cookbook.md.

Each block is written to its own temporary directory and run with
`python3 -I` (isolated mode) under a 10 second timeout. A block passes when
it exits with status 0. A block also fails if it has 45 or more lines, since
the book promises recipes under 45 lines. Prints one line per block and exits
with status 1 if any block failed or the block count is outside 18 to 24.
"""
import os
import re
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
PATH = os.path.join(HERE, "..", "chapters", "h-code-cookbook.md")
TIMEOUT = 10
MAX_LINES = 44


def extract(text):
    """Return a list of (start_line, title, code) for each python block."""
    blocks, title = [], "(before first heading)"
    lines = text.split("\n")
    i = 0
    while i < len(lines):
        line = lines[i]
        if line.startswith("### "):
            title = line[4:].strip()
        if line.strip() == "```python":
            start, body = i + 2, []
            i += 1
            while i < len(lines) and lines[i].strip() != "```":
                body.append(lines[i])
                i += 1
            blocks.append((start, title, "\n".join(body) + "\n"))
        i += 1
    return blocks


def run_block(code):
    with tempfile.TemporaryDirectory() as tmp:
        script = os.path.join(tmp, "recipe.py")
        with open(script, "w") as f:
            f.write(code)
        try:
            proc = subprocess.run(
                [sys.executable, "-I", script], cwd=tmp, capture_output=True,
                text=True, timeout=TIMEOUT)
        except subprocess.TimeoutExpired:
            return False, "timeout after %ds" % TIMEOUT
        if proc.returncode != 0:
            tail = (proc.stderr.strip().splitlines() or ["no stderr"])[-1]
            return False, tail
        return True, ""


def main():
    with open(PATH) as f:
        blocks = extract(f.read())
    failed = 0
    for n, (line, title, code) in enumerate(blocks, 1):
        nlines = len(code.rstrip("\n").split("\n"))
        ok, why = run_block(code)
        if nlines > MAX_LINES:
            ok, why = False, "block has %d lines, limit is %d" % (nlines, MAX_LINES)
        status = "PASS" if ok else "FAIL"
        print("%s block %02d (line %d, %d lines) %s %s" % (
            status, n, line, nlines, title, "" if ok else "-> " + why))
        failed += not ok
    if not 18 <= len(blocks) <= 24:
        print("FAIL block count %d is outside 18 to 24" % len(blocks))
        failed += 1
    print("%d passed, %d failed, %d blocks" % (len(blocks) - failed, failed, len(blocks)))
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
