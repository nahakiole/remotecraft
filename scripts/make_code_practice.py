"""Generate the exercises for four practice pages that run in the browser.

- **Fix the broken build**: a program with one wrong line, the picture it
  should build, and the picture it really builds.
- **Finish the program**: a program with gaps and the picture it should build.
- **Walk to the gold block**: small maps to cross with walk and turn commands.
- **Be the computer**: short programs to follow line by line.

Like ``make_block_practice.py``, this script runs every program itself. The
pictures, the answers and the line-by-line runs on the pages come from those
runs, so a page can never show a wrong solution.

Run it after changing an exercise::

    uv run python scripts/make_code_practice.py
"""

from __future__ import annotations

import copy
import itertools
import json
import re
import sys
import textwrap
from pathlib import Path
from typing import Any

sys.path.insert(0, str(Path(__file__).resolve().parent))

from make_block_practice import VIEWS, PretendMinecraft, V, fill  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "docs" / "assets" / "practice" / "code-exercises.js"
IMPORT = "from remotecraft.easy import mc\n\n"
OFFSET = 2  # lines the import adds in front of every program


class CannotShow(Exception):
    """The program ran, but its blocks do not fit the picture."""


def picture(code: str, exercise: dict[str, Any]) -> dict[str, str]:
    """Run a block-placing program and return its picture: ``"x,y" -> block``."""

    pretend = PretendMinecraft()
    exec(compile(code, exercise["id"], "exec"), {"mc": pretend, "__name__": "__practice__"})
    across_name, upward_name, fixed_name = VIEWS[exercise["view"]]
    (left, right), (bottom, top) = exercise["across"], exercise["upward"]
    answer: dict[str, str] = {}
    if len({placed[fixed_name] for placed in pretend.placed}) > 1:
        raise CannotShow(f"the blocks do not share one '{fixed_name}' value")
    for placed in pretend.placed:
        x, y = placed[across_name], placed[upward_name]
        if not (left <= x <= right and bottom <= y <= top):
            raise CannotShow(f"a block at {x}, {y} is outside the picture")
        if (placed["right"], placed["forward"]) == (0, 0) and placed["up"] < 2:
            raise CannotShow("a block would be placed inside the player")
        answer[f"{x},{y}"] = placed["block"]
    return answer


def program(template: str, values: dict[str, Any]) -> list[str]:
    return fill(textwrap.dedent(template).strip("\n"), values).split("\n")


# --------------------------------------------------------------------------
# Fix the broken build
# --------------------------------------------------------------------------

#: ``code`` is the correct program. ``bug`` is (line number in ``code``, the
#: wrong line that the page shows instead). ``wrong`` are other lines offered
#: as a fix that do not work. Lines are written with their indentation.
BUGS: list[dict[str, Any]] = [
    {
        "id": "low-wall", "title": "The wall is too low", "idea": "range(n) counts n times",
        "view": "front", "across": (-1, 4), "upward": (0, 5),
        "numbers": V("h w", (3, 4), (4, 3), (3, 3)),
        "code": """
            for row in range({h}):
                for column in range({w}):
                    spot = mc.position_ahead(2, up=row, right=column)
                    mc.place_block(spot, block="cobblestone")
        """,
        "bug": (1, "for row in range({h - 1}):"),
        "wrong": ["for row in range({h + 1}):", "for row in range(1, {h}):"],
        "why": "range({h}) counts {seq(range(h))}: that is {h} rows. range({h - 1}) stops one row too early.",
    },
    {
        "id": "wrong-way", "title": "The path goes sideways", "idea": "forward and right",
        "view": "top", "across": (-1, 5), "upward": (0, 6),
        "numbers": V("n", (5,), (4,), (6,)),
        "code": """
            for step in range(1, {n}):
                spot = mc.position_ahead(step)
                mc.place_block(spot, block="stone")
        """,
        "bug": (2, "    spot = mc.position_ahead(1, right=step)"),
        "wrong": ["    spot = mc.position_ahead(step, right=step)", "    spot = mc.position_ahead(step + 1)"],
        "why": "The first number of position_ahead is forward. The path should go forward, so step belongs there.",
    },
    {
        "id": "one-missing", "title": "One block is missing", "idea": "range stops before the end",
        "view": "top", "across": (-4, 4), "upward": (0, 5),
        "numbers": V("k", (2,), (1,), (3,)),
        "code": """
            for column in range(-{k}, {k + 1}):
                spot = mc.position_ahead(3, right=column)
                mc.place_block(spot, block="stone")
        """,
        "bug": (1, "for column in range(-{k}, {k}):"),
        "wrong": ["for column in range(-{k + 1}, {k}):", "for column in range({k + 1}):"],
        "why": "range stops before its second number. To reach {k}, the second number must be {k + 1}.",
    },
    {
        "id": "no-gaps", "title": "The fence has no gaps", "idea": "range with a step",
        "view": "top", "across": (-2, 2), "upward": (0, 8),
        "numbers": V("b", (8,), (6,), (4,)),
        "code": """
            for step in range(1, {b}, 2):
                spot = mc.position_ahead(step)
                mc.place_block(spot, block="oak_planks")
        """,
        "bug": (1, "for step in range(1, {b}):"),
        "wrong": ["for step in range(2, {b}, 2):", "for step in range(1, {b}, 3):"],
        "why": "The third number is the step size. With 2, range counts {seq(range(1, b, 2))} and skips every second spot.",
    },
    {
        "id": "door", "title": "The door is far too big", "idea": "and, or",
        "view": "front", "across": (-3, 3), "upward": (0, 4),
        "numbers": V("d", (0,), (1,), (-1,)),
        "code": """
            for row in range(3):
                for column in range(-2, 3):
                    if not (column == {d} and row < 2):
                        spot = mc.position_ahead(3, up=row, right=column)
                        mc.place_block(spot, block="oak_planks")
        """,
        "bug": (3, "        if not (column == {d} or row < 2):"),
        "wrong": ["        if column == {d} and row < 2:", "        if not (column == {d} and row > 2):"],
        "why": "The door is where column is {d} and the row is low, both at once. With or, one of the two is enough, so far too much is left out.",
    },
    {
        "id": "flat-stairs", "title": "The stairs are flat", "idea": "use the loop variable",
        "view": "side", "across": (0, 6), "upward": (0, 6),
        "numbers": V("n", (4,), (3,), (5,)),
        "code": """
            for step in range({n}):
                spot = mc.position_ahead(step + 1, up=step)
                mc.place_block(spot, block="cobblestone")
        """,
        "bug": (2, "    spot = mc.position_ahead(step + 1)"),
        "wrong": ["    spot = mc.position_ahead(1, up=step)", "    spot = mc.position_ahead(step + 1, up=step + 1)"],
        "why": "Every stair is one higher than the last. That needs up=step, which grows with the loop.",
    },
    {
        "id": "one-block", "title": "Only one block appears", "idea": "indentation",
        "view": "top", "across": (-3, 3), "upward": (0, 6),
        "numbers": V("n r", (5, 1), (4, -1), (6, 2)),
        "code": """
            for step in range(1, {n}):
                spot = mc.position_ahead(step, right={r})
                mc.place_block(spot, block="stone")
        """,
        "bug": (3, "mc.place_block(spot, block=\"stone\")"),
        "wrong": ["        mc.place_block(spot, block=\"stone\")"],
        "why": "Only indented lines belong to the loop. Without the 4 spaces, the block is placed once, after the loop has finished.",
    },
    {
        "id": "stripes", "title": "Stripes instead of a checkerboard", "idea": "% gives the rest of a division",
        "view": "top", "across": (-3, 3), "upward": (0, 6),
        "numbers": V("n", (5,), (4,), (6,)),
        "code": """
            for forward in range(1, {n}):
                for right in range(-2, 3):
                    if (forward + right) % 2 == 0:
                        spot = mc.position_ahead(forward, right=right)
                        mc.place_block(spot, block="stone")
        """,
        "bug": (3, "        if right % 2 == 0:"),
        "wrong": ["        if forward % 2 == 0:", "        if (forward + right) % 2 == 2:"],
        "why": "A checkerboard changes with every step forward and every step to the side. So the test needs both numbers: forward + right.",
    },
    {
        "id": "leaning", "title": "The tower leans over", "idea": "up and right",
        "view": "front", "across": (-1, 5), "upward": (0, 6),
        "numbers": V("n", (4,), (3,), (5,)),
        "code": """
            for level in range({n}):
                spot = mc.position_ahead(2, up=level)
                mc.place_block(spot, block="cobblestone")
        """,
        "bug": (2, "    spot = mc.position_ahead(2, up=level, right=level)"),
        "wrong": ["    spot = mc.position_ahead(2, up=1, right=level)", "    spot = mc.position_ahead(2, up=level + 1)"],
        "why": "A straight tower only grows upward. right=level moves every block one further to the side, so the tower leans.",
    },
    {
        "id": "too-much-gold", "title": "Far too much gold", "idea": "== and !=",
        "view": "top", "across": (-2, 2), "upward": (0, 7),
        "numbers": V("n g", (6, 3), (5, 2), (7, 4)),
        "code": """
            for step in range(1, {n}):
                spot = mc.position_ahead(step)
                if step == {g}:
                    mc.place_block(spot, block="gold_block")
                else:
                    mc.place_block(spot, block="stone")
        """,
        "bug": (3, "    if step != {g}:"),
        "wrong": ["    if step == {g + 1}:", "    if step > {g}:"],
        "why": "== means \"is equal\", != means \"is not equal\". Only the block at step {g} should be gold, so the test needs ==.",
    },
    {
        "id": "upside-down", "title": "The triangle is upside down", "idea": "the inner loop uses the outer variable",
        "view": "front", "across": (-1, 5), "upward": (0, 5),
        "numbers": V("h", (4,), (3,), (5,)),
        "code": """
            for row in range({h}):
                for column in range({h} - row):
                    spot = mc.position_ahead(2, up=row, right=column)
                    mc.place_block(spot, block="oak_planks")
        """,
        "bug": (2, "    for column in range(row + 1):"),
        "wrong": ["    for column in range({h}):", "    for column in range({h} - row - 1):"],
        "why": "The bottom row is row 0 and must be the longest: {h} - 0 is {h} blocks. Every row above it is one block shorter.",
    },
    {
        "id": "one-too-many", "title": "One block too many", "idea": "< and <=",
        "view": "top", "across": (-2, 2), "upward": (0, 7),
        "numbers": V("n", (5,), (4,), (6,)),
        "code": """
            step = 1
            while step < {n}:
                spot = mc.position_ahead(step)
                mc.place_block(spot, block="stone")
                step = step + 1
        """,
        "bug": (2, "while step <= {n}:"),
        "wrong": ["while step < {n - 1}:", "while step > {n}:"],
        "why": "< means \"smaller than\". <= means \"smaller than or equal\", so the loop runs once more, with step at {n}.",
    },
    {
        "id": "maths-order", "title": "The blocks are too close", "idea": "brackets decide what comes first",
        "view": "top", "across": (-2, 2), "upward": (0, 9),
        "numbers": V("n k", (4, 2), (3, 3), (3, 2)),
        "code": """
            for step in range({n}):
                spot = mc.position_ahead((step + 1) * {k})
                mc.place_block(spot, block="gold_block")
        """,
        "bug": (2, "    spot = mc.position_ahead(step + 1 * {k})"),
        "wrong": ["    spot = mc.position_ahead(step * {k} + 1)", "    spot = mc.position_ahead((step + 1) + {k})"],
        "why": "Python works out * before +. Without brackets, step + 1 * {k} is step + {k}. "
               "With brackets, (step + 1) is worked out first and then multiplied by {k}.",
    },
    {
        "id": "diagonal", "title": "A line instead of a wall", "idea": "the right variable",
        "view": "front", "across": (-1, 4), "upward": (0, 4),
        "numbers": V("h w", (3, 4), (2, 4), (3, 2)),
        "code": """
            for row in range({h}):
                for column in range({w}):
                    spot = mc.position_ahead(3, up=row, right=column)
                    mc.place_block(spot, block="cobblestone")
        """,
        "bug": (3, "        spot = mc.position_ahead(3, up=row, right=row)"),
        "wrong": ["        spot = mc.position_ahead(3, up=column, right=column)",
                  "        spot = mc.position_ahead(3, up=column, right=row)"],
        "why": "The rows go up and the columns go to the side. With right=row, every block of a row lands on the same spot.",
    },
    {
        "id": "frame", "title": "The frame has a hole in its side", "idea": "or joins tests",
        "view": "front", "across": (-1, 5), "upward": (0, 5),
        "numbers": V("h w", (4, 5), (5, 4), (4, 4)),
        "code": """
            for row in range({h}):
                for column in range({w}):
                    if row == 0 or row == {h - 1} or column == 0 or column == {w - 1}:
                        spot = mc.position_ahead(3, up=row, right=column)
                        mc.place_block(spot, block="glass")
        """,
        "bug": (3, "        if row == 0 or row == {h - 1} or column == 0:"),
        "wrong": ["        if row == 0 and row == {h - 1} or column == 0 or column == {w - 1}:",
                  "        if row == 0 or row == {h - 1} or column == 1 or column == {w - 1}:"],
        "why": "A frame has four sides: the bottom (row 0), the top (row {h - 1}), the left (column 0) and the right (column {w - 1}). "
               "Each side needs its own test, joined with or.",
    },
    {
        "id": "posts", "title": "Too many fence posts", "idea": "% picks every third one",
        "view": "top", "across": (-2, 2), "upward": (0, 9),
        "numbers": V("n", (10,), (9,), (7,)),
        "code": """
            for step in range(1, {n}):
                spot = mc.position_ahead(step)
                if step % 3 == 0:
                    mc.place_block(spot, block="oak_planks")
                else:
                    mc.place_block(spot, block="cobblestone")
        """,
        "bug": (3, "    if step % 2 == 0:"),
        "wrong": ["    if step % 3 == 1:", "    if step // 3 == 0:"],
        "why": "step % 3 is the rest when you divide by 3. It is 0 for 3, 6, 9: every third step gets a post.",
    },
    {
        "id": "wrong-side", "title": "The path goes the wrong way", "idea": "a minus sign means left",
        "view": "top", "across": (-5, 5), "upward": (0, 5),
        "numbers": V("n f", (5, 2), (4, 3), (6, 1)),
        "code": """
            for step in range(1, {n}):
                spot = mc.position_ahead({f}, right=-step)
                mc.place_block(spot, block="stone")
        """,
        "bug": (2, "    spot = mc.position_ahead({f}, right=step)"),
        "wrong": ["    spot = mc.position_ahead(step, right={f})", "    spot = mc.position_ahead({f}, right=step - 1)"],
        "why": "right= counts to the right. A minus number counts to the left: right=-step goes left, one step further every time.",
    },
]


def try_picture(lines: list[str], exercise: dict[str, Any]) -> dict[str, Any]:
    """The picture of a program, or the reason Python or the page cannot show it."""

    try:
        return {"blocks": picture("\n".join(lines), exercise)}
    except SyntaxError as error:  # IndentationError is one of these
        return {"error": f"{type(error).__name__}: {error.msg}"}
    except CannotShow as error:
        return {"error": str(error)}


def solve_bug(exercise: dict[str, Any]) -> dict[str, Any]:
    versions = []
    for values in exercise["numbers"]:
        label = f"{exercise['id']} {values}"
        lines = program(exercise["code"], values)
        number, buggy = exercise["bug"]
        right_line = lines[number - 1]
        want = picture("\n".join(lines), exercise)

        def swapped(line: str) -> list[str]:
            return lines[: number - 1] + [fill(line, values)] + lines[number:]

        got = try_picture(swapped(buggy), exercise)
        if "error" in got or got["blocks"] == want:
            raise ValueError(f"{label}: the bug must build a different picture, got {got}")
        choices = [{"line": right_line, "right": True, "blocks": want}]
        for line in exercise["wrong"]:
            result = try_picture(swapped(line), exercise)
            if result.get("blocks") == want:
                raise ValueError(f"{label}: the wrong fix {line!r} builds the right picture")
            if "error" in result and "Error" not in result["error"]:
                raise ValueError(f"{label}: the wrong fix {line!r} cannot be shown: {result['error']}")
            choices.append({"line": fill(line, values), "right": False, **result})
        choices.sort(key=lambda choice: choice["line"].strip())
        if len({choice["line"] for choice in choices}) != len(choices) or fill(buggy, values) in [c["line"] for c in choices]:
            raise ValueError(f"{label}: every offered line must be different")
        versions.append({
            "code": IMPORT + "\n".join(swapped(buggy)),
            "bug_line": number + OFFSET,
            "want": want,
            "got": got["blocks"],
            "choices": choices,
            "why": fill(exercise["why"], values),
        })
    if len({json.dumps(version["want"], sort_keys=True) for version in versions}) != len(versions):
        raise ValueError(f"{exercise['id']}: two number sets give the same picture")
    return {key: exercise[key] for key in ("id", "title", "idea", "view")} | {
        "across": list(exercise["across"]), "upward": list(exercise["upward"]), "versions": versions,
    }


# --------------------------------------------------------------------------
# Bracket hunt (in the same panel as Fix the broken build)
# --------------------------------------------------------------------------

#: Programs to find the bracket pairs in. ``alone`` (only where one bracket
#: has no partner) says how to fix it; the page shows it when that bracket is found.
BRACKETS: list[dict[str, Any]] = [
    {
        "id": "brackets-commands", "title": "Every command has brackets", "idea": "( ) hold what a command needs",
        "code": """
            mc.walk_forward(3)
            mc.turn_left()
            spot = mc.position_ahead(2)
            mc.place_block(spot, block="stone")
        """,
    },
    {
        "id": "brackets-inside", "title": "Brackets inside brackets", "idea": "the last one opened closes first",
        "code": """
            mc.place_block(mc.position_ahead(2), block="stone")
            mc.chat("logs:", str(mc.count("oak_log")))
        """,
    },
    {
        "id": "brackets-maths", "title": "Brackets in maths", "idea": "( ) say what to work out first",
        "code": """
            blocks = (3 + 2) * 4
            for step in range((blocks - 4) // 8):
                spot = mc.position_ahead((step + 1) * 2)
                mc.place_block(spot, block="glass")
        """,
    },
    {
        "id": "brackets-square", "title": "Square brackets too", "idea": "[ ] make a list and pick from it",
        "code": """
            heights = [2, 5, 3]
            for row in range(len(heights)):
                spot = mc.position_ahead(row + 2, up=heights[row])
                mc.place_block(spot, block="stone")
        """,
    },
    {
        "id": "brackets-missing", "title": "One partner is missing", "idea": "every ( needs a )",
        "code": """
            for step in range(4):
                spot = mc.position_ahead(step + 1, up=(step * 2)
                mc.place_block(spot, block="glass")
        """,
        "alone": "Add a ) at the end of line 4, to close position_ahead(.",
    },
    {
        "id": "brackets-extra", "title": "One bracket too many", "idea": "a ) needs a ( before it",
        "code": """
            for step in range(3):
                mc.walk_forward(1))
                mc.jump()
        """,
        "alone": "Take the last ) away from line 4.",
    },
    {
        "id": "brackets-deep", "title": "Deep inside", "idea": "count from the inside out",
        "code": """
            spot = mc.position_ahead(2)
            mc.create_blocks(mc.line(spot, mc.offset(spot, up=(2 + 2))), "glass")
        """,
    },
]

PARTNER = {"(": ")", "[": "]", "{": "}"}


def find_brackets(code: str) -> tuple[list[list[Any]], list[list[int]], int | None]:
    """Every bracket outside a text, the pairs (as indexes) and a bracket without a partner."""

    marks: list[list[Any]] = []
    pairs: list[list[int]] = []
    open_ones: list[int] = []
    alone: list[int] = []
    for number, line in enumerate(code.split("\n"), start=1):
        quote = None
        for column, sign in enumerate(line):
            if quote:
                quote = None if sign == quote else quote
            elif sign in "\"'":
                quote = sign
            elif sign == "#":
                break
            elif sign in PARTNER or sign in PARTNER.values():
                marks.append([number, column, sign])
                if sign in PARTNER:
                    open_ones.append(len(marks) - 1)
                elif open_ones and PARTNER[marks[open_ones[-1]][2]] == sign:
                    pairs.append([open_ones.pop(), len(marks) - 1])
                else:
                    alone.append(len(marks) - 1)
    alone += open_ones
    if len(alone) > 1:
        raise ValueError(f"only one bracket may be without a partner: {alone}")
    return marks, pairs, alone[0] if alone else None


def solve_brackets(exercise: dict[str, Any]) -> dict[str, Any]:
    code = IMPORT + textwrap.dedent(exercise["code"]).strip("\n")
    marks, pairs, alone = find_brackets(code)
    try:
        compile(code, exercise["id"], "exec")
        error = None
    except SyntaxError as problem:
        error = f"SyntaxError: {problem.msg}"
    if (alone is None) != (error is None) or (alone is None) != ("alone" not in exercise):
        raise ValueError(f"{exercise['id']}: a bracket without a partner must be the only mistake ({error})")
    version: dict[str, Any] = {"code": code, "brackets": marks, "pairs": pairs, "alone": alone}
    if alone is not None:
        version.update(error=error, fix=exercise["alone"])
    return {"id": exercise["id"], "title": exercise["title"], "idea": exercise["idea"],
            "kind": "brackets", "group": "( )", "versions": [version]}


# --------------------------------------------------------------------------
# Finish the program
# --------------------------------------------------------------------------

#: ``<A>`` and ``<B>`` in ``code`` are the gaps. ``slots`` lists what can go in
#: each gap, and ``right`` what belongs there. The page accepts every
#: combination that builds the goal picture, not only this one.
BLANKS: list[dict[str, Any]] = [
    {
        "id": "row", "title": "A row of blocks", "idea": "for loop",
        "view": "top", "across": (-2, 2), "upward": (0, 8),
        "numbers": V("n a", (4, 2), (3, 3), (5, 2)),
        "code": """
            for step in range(<A>):
                spot = mc.position_ahead(step + <B>)
                mc.place_block(spot, block="stone")
        """,
        "slots": {"A": ["{n - 1}", "{n}", "{n + 1}"], "B": ["{a - 1}", "{a}", "{a + 1}"]},
        "right": {"A": "{n}", "B": "{a}"},
        "hint": "Count the blocks in the goal: that is how often the loop must run. The first block shows what to add to step, which starts at 0.",
    },
    {
        "id": "start-stop", "title": "Start and stop", "idea": "range(start, stop)",
        "view": "top", "across": (-2, 2), "upward": (0, 8),
        "numbers": V("a b", (2, 5), (3, 7), (2, 6)),
        "code": """
            for step in range(<A>, <B>):
                spot = mc.position_ahead(step)
                mc.place_block(spot, block="stone")
        """,
        "slots": {"A": ["{a - 1}", "{a}", "{a + 1}"], "B": ["{b - 1}", "{b}", "{b + 1}"]},
        "right": {"A": "{a}", "B": "{b}"},
        "hint": "The first number is where the row starts. The row stops one before the second number.",
    },
    {
        "id": "wall", "title": "High or wide?", "idea": "nested loops",
        "view": "front", "across": (-1, 6), "upward": (0, 6),
        "numbers": V("h w", (3, 4), (2, 5), (4, 3)),
        "code": """
            for row in range(<A>):
                for column in range(<B>):
                    spot = mc.position_ahead(2, up=row, right=column)
                    mc.place_block(spot, block="cobblestone")
        """,
        "slots": {"A": ["{h - 1}", "{h}", "{h + 1}", "{w}"], "B": ["{w - 1}", "{w}", "{w + 1}", "{h}"]},
        "right": {"A": "{h}", "B": "{w}"},
        "hint": "row is used for up, so the first gap is how high the wall is. column is used for right: how wide.",
    },
    {
        "id": "which-way", "title": "Which way does it go?", "idea": "forward and right",
        "view": "top", "across": (-4, 4), "upward": (0, 6),
        "numbers": V("f", (2,), (3,), (4,)),
        "code": """
            for step in range(1, 5):
                spot = mc.position_ahead(<A>, right=<B>)
                mc.place_block(spot, block="oak_planks")
        """,
        "slots": {"A": ["step", "{f}", "{f + 1}"], "B": ["step", "-step", "0"]},
        "right": {"A": "{f}", "B": "step"},
        "hint": "In the goal every block is the same distance in front of you, so forward is a fixed number. What changes from block to block?",
    },
    {
        "id": "skip", "title": "Leave gaps", "idea": "range with a step",
        "view": "top", "across": (-2, 2), "upward": (0, 9),
        "numbers": V("b s", (8, 2), (8, 3), (9, 4)),
        "code": """
            for step in range(1, <A>, <B>):
                spot = mc.position_ahead(step)
                mc.place_block(spot, block="stone")
        """,
        "slots": {"A": ["{b - 2}", "{b}", "{b + 1}"], "B": ["1", "2", "3", "4"]},
        "right": {"A": "{b}", "B": "{s}"},
        "hint": "How far apart are two blocks in the goal? That is the step size, the third number.",
    },
    {
        "id": "door", "title": "A wall with a door", "idea": "if with or",
        "view": "front", "across": (-3, 3), "upward": (0, 4),
        "numbers": V("d h", (1, 3), (0, 3), (1, 4)),
        "code": """
            for row in range({h}):
                for column in range(-2, 3):
                    if <A>:
                        spot = mc.position_ahead(3, up=row, right=column)
                        mc.place_block(spot, block="oak_planks")
        """,
        "slots": {"A": ["column != 0", "row > {d}", "row > {d} and column != 0", "row > {d} or column != 0"]},
        "right": {"A": "row > {d} or column != 0"},
        "hint": "A block is placed when the test is true. Blocks belong above the door, and also everywhere beside it.",
    },
    {
        "id": "stairs", "title": "Stairs", "idea": "use the loop variable",
        "view": "side", "across": (0, 7), "upward": (0, 7),
        "numbers": V("n", (4,), (3,), (5,)),
        "code": """
            for step in range(<A>):
                spot = mc.position_ahead(step + 1, up=<B>)
                mc.place_block(spot, block="cobblestone")
        """,
        "slots": {"A": ["{n - 1}", "{n}", "{n + 1}"], "B": ["0", "step", "step + 1", "{n}"]},
        "right": {"A": "{n}", "B": "step"},
        "hint": "The first stair stands on the ground, at up=0. Each one after it is one higher. Which name counts 0, 1, 2, ...?",
    },
    {
        "id": "frame", "title": "A window frame", "idea": "the last number of range",
        "view": "front", "across": (-1, 6), "upward": (0, 6),
        "numbers": V("h w", (4, 5), (5, 4), (4, 4)),
        "code": """
            for row in range({h}):
                for column in range({w}):
                    if row == 0 or row == <A> or column == 0 or column == <B>:
                        spot = mc.position_ahead(2, up=row, right=column)
                        mc.place_block(spot, block="glass")
        """,
        "slots": {"A": ["{h - 2}", "{h - 1}", "{h}"], "B": ["{w - 2}", "{w - 1}", "{w}"]},
        "right": {"A": "{h - 1}", "B": "{w - 1}"},
        "hint": "range({h}) counts {seq(range(h))}. Its last number is one less than {h}. The top edge of the frame is the last row.",
    },
    {
        "id": "left-right", "title": "From left to right", "idea": "range with negative numbers",
        "view": "top", "across": (-4, 4), "upward": (0, 4),
        "numbers": V("l r", (-2, 1), (-1, 3), (-3, 0)),
        "code": """
            for column in range(<A>, <B>):
                spot = mc.position_ahead(2, right=column)
                mc.place_block(spot, block="cobblestone")
        """,
        "slots": {"A": ["{l - 1}", "{l}", "{l + 1}"], "B": ["{r}", "{r + 1}", "{r + 2}"]},
        "right": {"A": "{l}", "B": "{r + 1}"},
        "hint": "To your left the numbers are negative. The first gap is the block furthest left. range stops one before its second number.",
    },
    {
        "id": "gold-end", "title": "Stone first, then gold", "idea": "if and else",
        "view": "top", "across": (-2, 2), "upward": (0, 7),
        "numbers": V("n g", (6, 2), (6, 3), (7, 3)),
        "code": """
            for step in range(1, {n}):
                spot = mc.position_ahead(step)
                if <A>:
                    mc.place_block(spot, block="gold_block")
                else:
                    mc.place_block(spot, block="stone")
        """,
        "slots": {"A": ["step == {g}", "step != {g}", "step < {g}", "step > {g}"]},
        "right": {"A": "step > {g}"},
        "hint": "When the test is true, the block is gold. Otherwise it is stone. From which step on are the blocks gold?",
    },
    {
        "id": "triangle", "title": "A triangle", "idea": "the inner loop uses the outer variable",
        "view": "front", "across": (-1, 5), "upward": (0, 5),
        "numbers": V("h", (4,), (3,), (5,)),
        "code": """
            for row in range({h}):
                for column in range(<A>):
                    spot = mc.position_ahead(2, up=row, right=column)
                    mc.place_block(spot, block="oak_planks")
        """,
        "slots": {"A": ["row", "row + 1", "{h} - row", "{h}"]},
        "right": {"A": "{h} - row"},
        "hint": "The gap says how many blocks a row gets. The bottom row is row 0 and it is the longest. Each row above it has one block less.",
    },
    {
        "id": "diagonal", "title": "A slanted line", "idea": "two numbers change at once",
        "view": "top", "across": (-4, 4), "upward": (0, 5),
        "numbers": V("n", (4,), (5,), (3,)),
        "code": """
            for step in range(1, {n}):
                spot = mc.position_ahead(<A>, right=<B>)
                mc.place_block(spot, block="stone")
        """,
        "slots": {"A": ["1", "step", "{n} - step"], "B": ["-step", "step", "step - 1"]},
        "right": {"A": "step", "B": "step - 1"},
        "hint": "Look at the first block, where step is 1: how far forward is it, and how far to the right? Then check the second block with step 2.",
    },
]


def solve_blank(exercise: dict[str, Any]) -> dict[str, Any]:
    versions = []
    for values in exercise["numbers"]:
        label = f"{exercise['id']} {values}"
        template = "\n".join(program(exercise["code"], values))
        names = sorted(exercise["slots"])
        slots = []
        for name in names:
            options = list(dict.fromkeys(fill(option, values) for option in exercise["slots"][name]))
            if all(option.lstrip("-").isdigit() for option in options):
                options.sort(key=int)
            slots.append({"name": name, "options": options})

        def filled(choice: tuple[str, ...]) -> list[str]:
            code = template
            for name, option in zip(names, choice):
                code = code.replace(f"<{name}>", option)
            return code.split("\n")

        goal = picture("\n".join(filled(tuple(fill(exercise["right"][name], values) for name in names))), exercise)
        if not goal:
            raise ValueError(f"{label}: the goal has no blocks")
        results = {}
        for picks in itertools.product(*(range(len(slot["options"])) for slot in slots)):
            result = try_picture(filled(tuple(slot["options"][pick] for slot, pick in zip(slots, picks))), exercise)
            if "blocks" in result:
                result["ok"] = result["blocks"] == goal
            results[",".join(str(pick) for pick in picks)] = result
        if not any(result.get("ok") for result in results.values()):
            raise ValueError(f"{label}: no combination builds the goal")
        versions.append({
            "code": IMPORT + template,
            "slots": slots,
            "goal": goal,
            "results": results,
            "hint": fill(exercise["hint"], values),
        })
    if len({json.dumps(version["goal"], sort_keys=True) for version in versions}) != len(versions):
        raise ValueError(f"{exercise['id']}: two number sets give the same picture")
    return {key: exercise[key] for key in ("id", "title", "idea", "view")} | {
        "across": list(exercise["across"]), "upward": list(exercise["upward"]), "versions": versions,
    }


# --------------------------------------------------------------------------
# Walk to the gold block
# --------------------------------------------------------------------------

#: In a map: ``.`` grass, ``#`` stone, ``~`` water, ``G`` the gold block, and
#: ``^ > v <`` the player and where it looks. A level with ``size`` instead of
#: ``map`` gets its map from its solution: the path is grass, the rest stone.
LEVELS: list[dict[str, Any]] = [
    {
        "id": "straight", "title": "Straight ahead", "idea": "one command",
        "text": "Walk to the gold block. One command is enough.",
        "map": [".G.", "...", "...", ".^."],
        "solution": "mc.walk_forward(3)",
        "hint": "Count the squares between you and the gold block. mc.walk_forward(2) walks 2 squares.",
    },
    {
        "id": "corner", "title": "Around the corner", "idea": "commands run from top to bottom",
        "text": "The gold block is around a corner. Walk, turn, walk.",
        "map": ["...G", ".##.", "^##."],
        "solution": "mc.walk_forward(2)\nmc.turn_right()\nmc.walk_forward(3)",
        "hint": "Python runs your lines from top to bottom. First walk up, then mc.turn_right(), then walk again.",
    },
    {
        "id": "zigzag", "title": "Zigzag", "idea": "left and right are seen from the player",
        "text": "Two turns this time. Left and right are counted from where your player looks, not from where you sit.",
        "map": ["..#G", "..#.", "....", "^#.."],
        "solution": "mc.walk_forward(1)\nmc.turn_right()\nmc.walk_forward(3)\nmc.turn_left()\nmc.walk_forward(2)",
        "hint": "After mc.turn_right() your player looks to the right side of the picture. From there, up the picture is to its left.",
    },
    {
        "id": "behind", "title": "The wrong way", "idea": "mc.turn_around()",
        "text": "The gold block is behind you. Turn around first.",
        "map": ["#.#", "#^#", "#.#", "#G#"],
        "solution": "mc.turn_around()\nmc.walk_forward(2)",
        "hint": "mc.turn_around() makes your player look the other way. After that, forward is down the picture.",
    },
    {
        "id": "pond", "title": "Around the pond", "idea": "for loop",
        "text": "Walk around the pond. You walk and turn three times, so let a loop repeat it.",
        "map": ["....", ".~~.", ".~~.", "^##G"],
        "max_lines": 4,
        "solution": "for side in range(3):\n    mc.walk_forward(3)\n    mc.turn_right()",
        "hint": "Write for side in range(3): and put the two commands under it, each with 4 spaces in front.",
    },
    {
        "id": "stairs", "title": "Up the stairs", "idea": "a loop with four commands",
        "text": "Every stair is the same four commands. Write them once and repeat them.",
        "size": (5, 5), "start": (0, 4, "^"), "max_lines": 6,
        "solution": "for stair in range(4):\n    mc.walk_forward(1)\n    mc.turn_right()\n    mc.walk_forward(1)\n    mc.turn_left()",
        "hint": "One stair is: walk 1, turn right, walk 1, turn left. Count the stairs to know the number for range.",
    },
    {
        "id": "spiral", "title": "Longer and longer", "idea": "the loop variable is a number",
        "text": "Each stretch is one square longer than the last. Use the loop variable as the number of steps.",
        "size": (5, 5), "start": (2, 2, "^"), "max_lines": 4,
        "solution": "for step in range(1, 5):\n    mc.walk_forward(step)\n    mc.turn_right()",
        "hint": "range(1, 5) counts 1, 2, 3, 4. Inside the loop, mc.walk_forward(step) walks that many squares.",
    },
    {
        "id": "growing-stairs", "title": "Stairs that grow", "idea": "use the loop variable twice",
        "text": "Every stair is bigger than the one before: 1 square, then 2, then 3.",
        "size": (7, 7), "start": (0, 6, "^"), "max_lines": 6,
        "solution": "for size in range(1, 4):\n    mc.walk_forward(size)\n    mc.turn_right()\n    mc.walk_forward(size)\n    mc.turn_left()",
        "hint": "range(1, 4) counts 1, 2, 3. Use the loop variable for both walks of a stair.",
    },
    {
        "id": "inward", "title": "Into the middle", "idea": "range can count down",
        "text": "This time each stretch is one square shorter than the last: 4, 3, 2, 1.",
        "size": (5, 5), "start": (0, 4, "^"), "max_lines": 4,
        "solution": "for step in range(4, 0, -1):\n    mc.walk_forward(step)\n    mc.turn_right()",
        "hint": "range(4, 0, -1) counts 4, 3, 2, 1. The third number, -1, means: one less every round.",
    },
    {
        "id": "snake", "title": "The long hallway", "idea": "find the part that repeats",
        "text": "The hallway winds back and forth. Find the part that happens twice.",
        "size": (9, 5), "start": (0, 4, "^"), "max_lines": 10,
        "solution": (
            "for lap in range(2):\n    mc.walk_forward(4)\n    mc.turn_right()\n    mc.walk_forward(2)\n    mc.turn_right()\n"
            "    mc.walk_forward(4)\n    mc.turn_left()\n    mc.walk_forward(2)\n    mc.turn_left()"
        ),
        "hint": "Up 4, across 2, down 4, across 2: after that you look up again and the same thing starts over.",
    },
    {
        "id": "landings", "title": "Stairs with landings", "idea": "a loop inside a loop",
        "text": "Two stairs, then a flat part, and all of that twice. A loop can stand inside another loop.",
        "size": (9, 5), "start": (0, 4, "^"), "max_lines": 10,
        "solution": (
            "for part in range(2):\n    for stair in range(2):\n        mc.walk_forward(1)\n        mc.turn_right()\n"
            "        mc.walk_forward(1)\n        mc.turn_left()\n    mc.turn_right()\n    mc.walk_forward(2)\n    mc.turn_left()"
        ),
        "hint": "The inner loop makes 2 stairs and is indented by 8 spaces. The flat part comes after it, indented by 4 spaces, so it belongs to the outer loop only.",
    },
    {
        "id": "big-spiral", "title": "The big spiral", "idea": "let the loop do the counting",
        "text": "A long way out of the middle, turning left this time. It still fits in three lines.",
        "size": (6, 6), "start": (2, 3, "^"), "max_lines": 4,
        "solution": "for step in range(1, 6):\n    mc.walk_forward(step)\n    mc.turn_left()",
        "hint": "Count the squares of each stretch: 1, 2, 3, 4, 5. Which range counts like that?",
    },
]

DIRECTIONS = {"^": 0, ">": 1, "v": 2, "<": 3}
MOVES = [(0, -1), (1, 0), (0, 1), (-1, 0)]


class PretendWalker:
    """Stands in for ``mc`` on a map: remembers every square the player enters."""

    def __init__(self, x: int, y: int, direction: int) -> None:
        self.x, self.y, self.direction = x, y, direction
        self.path = [(x, y)]

    def walk_forward(self, blocks: int = 1) -> None:
        for _ in range(int(blocks)):
            self.x += MOVES[self.direction][0]
            self.y += MOVES[self.direction][1]
            self.path.append((self.x, self.y))

    def turn_right(self, degrees: int = 90) -> None:
        self.direction = (self.direction + degrees // 90) % 4

    def turn_left(self, degrees: int = 90) -> None:
        self.direction = (self.direction - degrees // 90) % 4

    def turn_around(self) -> None:
        self.direction = (self.direction + 2) % 4


def count_lines(code: str) -> int:
    return sum(1 for line in code.split("\n") if line.strip() and not line.strip().startswith(("#", "from ")))


def solve_level(level: dict[str, Any]) -> dict[str, Any]:
    label = level["id"]
    if "map" in level:
        rows = [list(row) for row in level["map"]]
        (x, y, facing), = [(x, y, cell) for y, row in enumerate(rows) for x, cell in enumerate(row) if cell in DIRECTIONS]
        rows[y][x] = "."
    else:
        (width, height), (x, y, facing) = level["size"], level["start"]
        rows = [["#"] * width for _ in range(height)]
    walker = PretendWalker(x, y, DIRECTIONS[facing])
    exec(compile(level["solution"], label, "exec"), {"mc": walker})
    if "map" not in level:
        for px, py in walker.path:
            if not (0 <= px < len(rows[0]) and 0 <= py < len(rows)):
                raise ValueError(f"{label}: the solution leaves the map at {px}, {py}")
            rows[py][px] = "."
        rows[walker.y][walker.x] = "G"
    for px, py in walker.path:
        if not (0 <= px < len(rows[0]) and 0 <= py < len(rows)) or rows[py][px] in "#~":
            raise ValueError(f"{label}: the solution walks into something at {px}, {py}")
    if rows[walker.y][walker.x] != "G":
        raise ValueError(f"{label}: the solution does not end on the gold block")
    if (walker.x, walker.y) in walker.path[:-1]:
        raise ValueError(f"{label}: the path crosses the gold block before the end")
    lines = count_lines(level["solution"])
    if lines > level.get("max_lines", lines):
        raise ValueError(f"{label}: the solution has {lines} lines, more than max_lines")
    return {
        "id": level["id"], "title": level["title"], "idea": level["idea"], "text": level["text"],
        "map": ["".join(row) for row in rows],
        "start": {"x": x, "y": y, "direction": DIRECTIONS[facing]},
        "max_lines": level.get("max_lines", 0),
        "best": lines,
        "hint": level["hint"],
    }


# --------------------------------------------------------------------------
# Be the computer
# --------------------------------------------------------------------------

TRACES: list[dict[str, Any]] = [
    {
        "id": "counter", "title": "A number changes", "idea": "a variable keeps its newest value",
        "numbers": V("a b", (3, 4), (5, 2), (2, 6)),
        "code": """
            count = {a}
            count = count + {b}
            count = count * 2
            mc.chat("count is", count)
        """,
    },
    {
        "id": "order", "title": "The order matters", "idea": "lines run from top to bottom",
        "numbers": V("a b", (2, 7), (5, 3), (4, 9)),
        "code": """
            first = {a}
            second = {b}
            first = second
            second = first + 1
            mc.chat(first, second)
        """,
    },
    {
        "id": "add-up", "title": "A loop adds up", "idea": "for loop with a total",
        "numbers": V("n", (4,), (5,), (3,)),
        "code": """
            total = 0
            for step in range(1, {n}):
                total = total + step
            mc.chat("total", total)
        """,
    },
    {
        "id": "times", "title": "The same number again and again", "idea": "adding the same number is multiplying",
        "numbers": V("n k", (4, 3), (3, 6), (5, 4)),
        "code": """
            total = 0
            for turn in range({n}):
                total = total + {k}
            mc.chat("total", total)
        """,
    },
    {
        "id": "if-else", "title": "This way or that way", "idea": "if and else",
        "numbers": V("a b", (3, 4), (5, 4), (4, 4)),
        "code": """
            logs = {a}
            if logs >= {b}:
                planks = logs * 4
            else:
                planks = 0
            mc.chat("planks", planks)
        """,
    },
    {
        "id": "count-big", "title": "Count the big ones", "idea": "an if inside a loop",
        "numbers": V("x y z t", (2, 7, 5, 4), (6, 1, 3, 2), (4, 8, 9, 8)),
        "code": """
            found = 0
            for size in [{x}, {y}, {z}]:
                if size > {t}:
                    found = found + 1
            mc.chat("found", found)
        """,
    },
    {
        "id": "while", "title": "As long as there are blocks", "idea": "while loop",
        "numbers": V("a b", (17, 5), (20, 6), (25, 7)),
        "code": """
            blocks = {a}
            rounds = 0
            while blocks >= {b}:
                blocks = blocks - {b}
                rounds = rounds + 1
            mc.chat(rounds, "rounds,", blocks, "left")
        """,
    },
    {
        "id": "countdown", "title": "Count down", "idea": "a while loop that counts down",
        "numbers": V("a s", (12, 4), (15, 5), (18, 6)),
        "code": """
            blocks = {a}
            while blocks > 0:
                mc.chat(blocks)
                blocks = blocks - {s}
            mc.chat("go!")
        """,
    },
    {
        "id": "nested", "title": "A loop inside a loop", "idea": "nested loops",
        "numbers": V("r c k", (2, 2, 5), (3, 2, 3), (2, 3, 4)),
        "code": """
            count = 0
            for row in range({r}):
                for column in range({c}):
                    count = count + {k}
            mc.chat(count)
        """,
    },
    {
        "id": "elif", "title": "Three ways to go", "idea": "if, elif, else",
        "numbers": V("t", (4,), (9,), (15,)),
        "code": """
            hour = {t}
            if hour < 6:
                word = "night"
            elif hour < 12:
                word = "morning"
            else:
                word = "day"
            mc.chat("It is", word)
        """,
    },
    {
        "id": "swap", "title": "Swap two values", "idea": "a helper variable",
        "numbers": V("a b", (3, 8), (6, 1), (5, 9)),
        "code": """
            left = {a}
            right = {b}
            keep = left
            left = right
            right = keep
            mc.chat(left, right)
        """,
    },
    {
        "id": "glue", "title": "Text grows", "idea": "+ glues text together",
        "numbers": V("s n", ("ha", 2), ("la", 3), ("go", 2)),
        "code": """
            word = "{s}"
            for turn in range({n}):
                word = word + "{s}"
            mc.chat(word)
        """,
    },
    {
        "id": "even", "title": "Add up the even numbers", "idea": "% gives the rest of a division",
        "numbers": V("a", (3,), (6,), (7,)),
        "code": """
            total = 0
            for number in range({a}, {a + 4}):
                if number % 2 == 0:
                    total = total + number
            mc.chat("even total", total)
        """,
    },
    {
        "id": "big-steps", "title": "Count in big steps", "idea": "range with a step, and +=",
        "numbers": V("s n", (6, 4), (4, 5), (7, 3)),
        "code": """
            total = 0
            for height in range({s}, {s * (n + 1)}, {s}):
                total += height
            mc.chat("total", total)
        """,
    },
    {
        "id": "biggest", "title": "Find the biggest", "idea": "remember the best one so far",
        "numbers": V("x y z", (3, 8, 5), (6, 2, 9), (4, 7, 7)),
        "code": """
            best = 0
            for size in [{x}, {y}, {z}]:
                if size > best:
                    best = size
            mc.chat("biggest", best)
        """,
    },
    {
        "id": "join", "title": "Text and numbers", "idea": "str( ) turns a number into text",
        "numbers": V("s n", ("Steve", 3), ("Alex", 7), ("Robin", 5)),
        "code": """
            name = "{s}"
            level = {n}
            label = name + " level " + str(level)
            level = level + 1
            label = label + "!"
            mc.chat(label)
        """,
    },
    {
        "id": "repeat-text", "title": "Text times a number", "idea": "* repeats a text",
        "numbers": V("n s", (2, "door"), (3, "gap"), (1, "gate")),
        "code": """
            wall = "#" * {n}
            row = wall + "{s}" + wall
            size = len(row)
            mc.chat(row, size)
        """,
    },
    {
        "id": "list", "title": "A list of blocks", "idea": "lists: [0], [-1], append and len",
        "numbers": V("a b", ("glass", "dirt"), ("sand", "wool"), ("clay", "ice")),
        "code": """
            blocks = ["stone", "{a}"]
            blocks.append("{b}")
            first = blocks[0]
            last = blocks[-1]
            count = len(blocks)
            mc.chat(first, last, count)
        """,
    },
    {
        "id": "list-grow", "title": "A loop fills a list", "idea": "append in a loop",
        "numbers": V("n m", (3, 2), (3, 5), (4, 3)),
        "code": """
            heights = []
            for step in range({n}):
                heights.append(step * {m})
            mc.chat(heights)
        """,
    },
    {
        "id": "in", "title": "Is it in the list?", "idea": "in looks for a value",
        "numbers": V("a b c", ("sand", "dirt", "dirt"), ("glass", "wool", "ice"), ("sand", "ice", "stone")),
        "code": """
            blocks = ["stone", "{a}", "{b}"]
            has_sand = "sand" in blocks
            if "{c}" in blocks:
                mc.chat("found {c}")
            else:
                mc.chat("no {c}")
        """,
    },
    {
        "id": "sum-min-max", "title": "The whole list at once", "idea": "sum, min and max",
        "numbers": V("a b c", (4, 9, 6), (7, 3, 8), (12, 5, 9)),
        "code": """
            heights = [{a}, {b}, {c}]
            total = sum(heights)
            low = min(heights)
            high = max(heights)
            mc.chat(total, low, high)
        """,
    },
    {
        "id": "slice", "title": "Take a part", "idea": "[2:4] takes a part of a text or a list",
        "numbers": V("w a b", ("minecraft", 4, 3), ("sunflower", 3, 4), ("snowball", 4, 2)),
        "code": """
            word = "{w}"
            start = word[0:{a}]
            end = word[{a}:]
            blocks = ["stone", "dirt", "sand", "glass"]
            part = blocks[1:{b}]
            mc.chat(start, end)
            mc.chat(part)
        """,
    },
    {
        "id": "split", "title": "Words in a text", "idea": "text has its own commands",
        "numbers": V("s", ("build a tower",), ("dig down now",), ("find two red flowers",)),
        "code": """
            line = "{s}"
            words = line.split()
            first = words[0].upper()
            count = len(words)
            mc.chat(first, count)
        """,
    },
    {
        "id": "stacks", "title": "Stacks of 64", "idea": "// divides and drops the rest, % is the rest",
        "numbers": V("a", (130,), (200,), (75,)),
        "code": """
            blocks = {a}
            stacks = blocks // 64
            rest = blocks % 64
            mc.chat(stacks, "stacks and", rest)
        """,
    },
    {
        "id": "logic", "title": "Two tests at once", "idea": "and, or, not",
        "numbers": V("h r", (70, False), (5, False), (70, True)),
        "code": """
            height = {h}
            raining = {r}
            if height > 60 and not raining:
                mc.chat("build the tower")
            if height < 10 or raining:
                mc.chat("go inside")
        """,
    },
    {
        "id": "break", "title": "Stop the loop early", "idea": "break leaves the loop",
        "numbers": V("a m", (7, 5), (10, 4), (5, 3)),
        "code": """
            found = 0
            for number in range({a}, 20):
                if number % {m} == 0:
                    found = number
                    break
            mc.chat("found", found)
        """,
    },
    {
        "id": "grid", "title": "Rows and columns", "idea": "nested loops add the row number",
        "numbers": V("r c", (3, 2), (4, 2), (3, 3)),
        "code": """
            placed = 0
            for row in range(1, {r}):
                for column in range({c}):
                    placed += row
            mc.chat("blocks", placed)
        """,
    },
    {
        "id": "function", "title": "A function gives back a value", "idea": "def and return",
        "numbers": V("a", (3,), (5,), (4,)),
        "code": """
            def double(number):
                return number * 2

            small = double({a})
            big = double(small)
            mc.chat(small, big)
        """,
    },
    {
        "id": "function-if", "title": "A function that decides", "idea": "return ends the function",
        "numbers": V("x y z", (3, 8, 5), (6, 2, 9), (4, 7, 1)),
        "code": """
            def bigger(a, b):
                if a > b:
                    return a
                return b

            best = bigger({x}, {y})
            best = bigger(best, {z})
            mc.chat("best", best)
        """,
    },
    {
        "id": "named", "title": "Values with names", "idea": "named values in a call",
        "numbers": V("a b c d", (4, 3, 2, 5), (5, 2, 3, 6), (6, 3, 2, 4)),
        "code": """
            def wall(width, height):
                blocks = width * height
                return blocks

            front = wall(width={a}, height={b})
            side = wall(height={c}, width={d})
            mc.chat("blocks", front + side)
        """,
    },
    {
        "id": "default", "title": "A value that is already there", "idea": "default values",
        "numbers": V("a b h", (3, 2, 5), (5, 3, 6), (4, 2, 7)),
        "code": """
            def tower(floors, height=4):
                return floors * height

            low = tower({a})
            high = tower({b}, height={h})
            mc.chat(low, high)
        """,
    },
    {
        "id": "local", "title": "Inside and outside", "idea": "a function has its own variables",
        "numbers": V("a b", (5, 3), (2, 7), (4, 6)),
        "code": """
            count = {a}

            def more_blocks():
                count = {b}
                return count * 2

            result = more_blocks()
            mc.chat(count, result)
        """,
    },
    {
        "id": "recursion", "title": "A function calls itself", "idea": "recursion",
        "numbers": V("n k", (2, 5), (2, 3), (2, 4)),
        "code": """
            def stack(n):
                if n == 0:
                    return 0
                below = stack(n - 1)
                return below + {k}

            mc.chat(stack({n}))
        """,
    },
]


#: A short note for every command the first time a program uses it: (what to look for
#: in the code, the note). ``{0}`` is the piece of code that was found, ``{1}`` is what
#: Python makes of it. The notes are worked out for every number set.
FIRST_USE: list[tuple[str, str]] = [
    (r"mc\.chat\((.*)\)",
     "`mc.chat( )` shows something in the Minecraft chat. With several values, it puts a space between them."),
    (r"\brange\(\w+, \w+\)",
     "`{0}` counts {1}. It starts at the first number and stops just before the second one."),
    (r"\brange\(\w+\)",
     "`{0}` counts {1}. With one number, range starts at 0 and stops just before that number."),
    (r"\brange\(\w+, \w+, \w+\)",
     "`{0}` counts {1}. The third number is the size of the steps."),
    (r"in (\[.*\]):",
     "`{0}` is a list: values in a row. The loop takes them one after the other."),
    (r"\w+ \+= \w+",
     "`{0}` is the short way to write `{2}`."),
    (r"\bstr\(\w+\)",
     "`{0}` turns a number into text, so that + can glue it to other text. `str(3)` is `\"3\"`."),
    (r"\blen\(\w+\)",
     "`len( )` counts. For a text it counts every letter and sign: `len(\"#gap#\")` is 5."),
    (r"\.append\(",
     "`.append( )` adds a value at the end of a list."),
    (r"\w+\[0\]",
     "`{0}` is the first value of the list. The places are counted from 0. `[-1]` is the last value."),
    (r"def (\w+)\(.*\):",
     "`def {0}( ):` makes your own command, a function called `{0}`. Its lines do not run yet. "
     "They run when a later line calls `{0}( )`. Then the values in the brackets go into the function."),
    (r"\w+\(\w+=[^)]*\)",
     "`{0}` gives every value a name. Each value goes into the name in front of it, so the order does not matter."),
    (r"\"\w+\" in \w+",
     "`{0}` is True when the value is in the list, and False when it is not. "
     "It also works with text: `\"ice\" in \"nice\"` is True."),
    (r"\bsum\(\w+\)",
     "`sum( )` adds up all the numbers of a list."),
    (r"\bmin\(\w+\)",
     "`min( )` gives the smallest value of a list, `max( )` the biggest."),
    (r"\w+\[\d*:\d*\]",
     "`{0}` takes a part, like range: from the first number up to just before the second one. "
     "With no first number it starts at the beginning. With no second number it goes to the end. "
     "The places are counted from 0."),
    (r"\.split\(\)",
     "`.split( )` cuts a text at the spaces. It gives a list of the words."),
    (r"\.upper\(\)",
     "`.upper( )` gives the text in capital letters. `.lower( )` gives small letters."),
    (r"def \w+\([^)]*?(\w+=\w+)",
     "`{0}` in the def line is a default value. A call that leaves out this name gets this value."),
    (r"while \w+ > 0:",
     "`{0}` repeats as long as the test is True. Here the number gets smaller every time, so the loop ends."),
    (r"def \w+\(\):\n +(\w+) = ",
     "The `{0}` inside the function is a new variable that belongs to the function, "
     "even though one outside has the same name. When the function is over, Python forgets it."),
    (r"def (\w+)\([^)]*\):(?:\n .*)*?\n .*\b\1\(",
     "`{0}( )` calls itself. Every call has its own `n`, and each one goes back to the line that called it. "
     "The test `n == 0` makes sure it stops."),
    (r"\blen\((blocks)\)",
     "`len( )` also works with a list. Then it counts the values in it."),
]


def seq(values: Any) -> str:
    return ", ".join(str(value) for value in values)


def first_uses(code: str, seen: set[int]) -> tuple[list[str], set[int]]:
    """The notes for what ``code`` uses and no earlier program did, and which ones those are."""

    notes, found = [], set()
    for number, (pattern, note) in enumerate(FIRST_USE):
        match = re.search(pattern, code)
        if not match:
            continue
        found.add(number)
        if number in seen:
            continue
        piece = match.group(match.lastindex or 0)
        made = seq(eval(piece)) if piece.startswith("range(") else ""  # noqa: S307 - our own code
        name, _, amount = piece.partition(" += ")
        notes.append(note.format(piece, made, f"{name} = {name} + {amount}"))
    return notes, found


def show(value: Any) -> str:
    """A value the way a child would type it: 5, True, "night"."""

    return json.dumps(value) if isinstance(value, str) else str(value)


def run_trace(code: str) -> list[dict[str, Any]]:
    """Run a program and note, for every line, what it changed and said."""

    steps: list[dict[str, Any]] = []
    said: list[str] = []

    class Chat:
        @staticmethod
        def chat(*parts: Any) -> None:
            said.append(" ".join(str(part) for part in parts))

    world: dict[str, Any] = {"mc": Chat()}
    state: dict[str, Any] = {"line": None, "before": {}, "frame": None}

    def variables() -> dict[str, Any]:
        """The variables Python has now: the program's own, and inside a function also the function's."""

        frame = state["frame"]
        names = dict(world)
        if frame is not None and frame.f_code.co_name != "<module>":
            names.update(frame.f_locals)
        return {
            name: copy.deepcopy(value) for name, value in names.items()
            if name != "mc" and not name.startswith("_") and isinstance(value, (bool, int, str, list))
        }

    def close(next_line: int | None, jump: str = "", into: Any = None, gives: Any = None) -> None:
        if state["line"] is None:
            return
        now = variables()
        sets = {
            name: show(value) for name, value in now.items()
            if name not in state["before"] or state["before"][name] != value
            or type(state["before"][name]) is not type(value)
        }
        step: dict[str, Any] = {"line": state["line"], "sets": sets, "says": list(said), "next": next_line}
        drops = sorted(name for name in state["before"] if name not in now)
        if drops:
            step["drops"] = drops  # a function is over: Python forgets its variables
        if jump:
            step["jump"] = jump    # "call": into a function, "return": back to the line that called it
        if into is not None:       # a call: the name of the function and the line of its def
            step["into"], step["def"] = into.co_name, into.co_firstlineno
        if isinstance(gives, (bool, int, str, list)):
            step["gives"] = show(gives)  # the value that return brings back
        steps.append(step)
        said.clear()
        state["before"] = now

    def tracer(frame: Any, event: str, argument: Any) -> Any:
        if frame.f_code.co_filename != "<trace>":
            return None
        if event == "line":
            called = state["frame"] is not None and frame is not state["frame"] and frame.f_back is state["frame"]
            state["frame"] = frame     # first, so a function's values count as set by the calling line
            close(frame.f_lineno, "call" if called else "", frame.f_code if called else None)
            state["line"] = frame.f_lineno
        elif event == "return" and frame.f_code.co_name != "<module>":
            # Back to the calling line: what it stores now belongs to that line again.
            close(frame.f_back.f_lineno, "return", gives=argument)
            state["line"] = frame.f_back.f_lineno
            state["frame"] = frame.f_back
        return tracer

    compiled = compile(code, "<trace>", "exec")
    sys.settrace(tracer)
    try:
        exec(compiled, world)
    finally:
        sys.settrace(None)
    close(None)
    return steps


def frame_name(lines: list[str], number: int) -> str:
    """The name of the function that line ``number`` is in: the nearest def above it."""

    for line in reversed(lines[:number]):
        found = re.match(r"\s*def (\w+)\(", line)
        if found:
            return found.group(1)
    raise ValueError(f"line {number} is not in a function")


def call_text(line: str, name: str) -> str:
    """The call of ``name`` in a line, with its brackets: in ``best = bigger(3, 8)`` that is ``bigger(3, 8)``."""

    found = re.search(rf"\b{name}\(", line)
    if not found:
        raise ValueError(f"{name} is not called in {line!r}")
    depth = 0
    for end in range(found.end() - 1, len(line)):
        depth += {"(": 1, ")": -1}.get(line[end], 0)
        if depth == 0:
            return line[found.start(): end + 1]
    raise ValueError(f"the brackets of {name} do not close in {line!r}")


def solve_trace(exercise: dict[str, Any], seen: set[int]) -> dict[str, Any]:
    """``seen``: the notes of FIRST_USE that earlier programs showed. This program's are added."""

    versions = []
    used: set[int] = set()
    for values in exercise["numbers"]:
        lines = program(exercise["code"], values)
        notes, found = first_uses("\n".join(lines), seen)
        used |= found
        steps = []
        callers: list[int] = []  # inside a function: the lines that called, the newest last
        back = False             # the step before was a return: this one is back in the calling line
        got = None               # what the return just brought back, and the call it belongs to
        for step in run_trace("\n".join(lines)):
            text = lines[step["line"] - 1].strip()
            item: dict[str, Any] = {"line": step["line"] + OFFSET, "sets": step["sets"], "says": step["says"]}
            if text.startswith(("if ", "elif ", "while ")):
                item["test"] = text.split(" ", 1)[1].rstrip(":")
                item["inside"] = step["next"] == step["line"] + 1
            elif text.startswith("for ") and not step["sets"]:
                item["ends"] = True  # the loop has no value left and is over
            if step.get("drops"):
                item["drops"] = step["drops"]
            if step.get("into"):
                # A call is asked in two parts. First: which line runs next? It is the def line.
                # Then, on the def line: what are the values the call brought along?
                ask = {"line": item["line"], "sets": {}, "says": [], "jump": step["def"] + OFFSET, "into": step["into"]}
                if callers:
                    ask["from"] = callers[-1]         # a call from inside a function, as in recursion
                if got:
                    ask["got"], got = got, None       # a second call in a line that already got a value
                steps.append(ask)
                callers.append(item["line"])
                item.update(line=step["def"] + OFFSET, into=step["into"])
            elif step.get("jump"):
                item["jump"] = step["next"] + OFFSET  # asked: which line runs next?
                if "gives" in step and text.startswith("return "):
                    item["gives"] = step["gives"]     # asked first: what does return give back?
                    got = {"call": call_text(lines[step["next"] - 1], frame_name(lines, step["line"])), "value": step["gives"]}
                    item["call"] = got["call"]
            if back:
                # Values the line does not store itself are the old ones again: the call had its own.
                target = re.match(r"(\w+) = ", text)
                item["back"] = [name for name in item["sets"] if not target or name != target.group(1)]
            back = False
            if got and "jump" not in item:
                item["got"], got = got, None          # the page shows it under "Python remembers"
            if callers:
                item["from"] = callers[-1]            # the page shows where Python came from
                if "jump" in item:
                    callers.pop()                     # a return: back in the line that called
                    back = True
            steps.append(item)
        asked = sum(len(step["sets"]) + len(step["says"]) + ("test" in step) + ("jump" in step) + ("gives" in step) for step in steps)
        if not 3 <= asked <= 22:
            raise ValueError(f"{exercise['id']} {values}: {asked} questions is too few or too many")
        versions.append({"code": IMPORT + "\n".join(lines), "steps": steps, "new": notes})
    if len({json.dumps(version["steps"], sort_keys=True) for version in versions}) != len(versions):
        raise ValueError(f"{exercise['id']}: two number sets run the same way")
    seen |= used
    return {"id": exercise["id"], "title": exercise["title"], "idea": exercise["idea"], "versions": versions}


def render() -> str:
    seen: set[int] = set()
    data = {
        "bugs": [solve_bug(exercise) for exercise in BUGS] + [solve_brackets(exercise) for exercise in BRACKETS],
        "blanks": [solve_blank(exercise) for exercise in BLANKS],
        "walk": [solve_level(level) for level in LEVELS],
        "trace": [solve_trace(exercise, seen) for exercise in TRACES],
    }
    return (
        "// Generated by scripts/make_code_practice.py. Do not edit by hand.\n"
        "window.CODE_PRACTICE = " + json.dumps(data, separators=(",", ":")) + ";\n"
    )


def main() -> None:
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(render(), encoding="utf-8")
    print(
        f"Wrote {len(BUGS)} broken builds, {len(BRACKETS)} bracket hunts, {len(BLANKS)} programs to finish, {len(LEVELS)} maps "
        f"and {len(TRACES)} programs to follow to {OUTPUT.relative_to(ROOT)}"
    )


if __name__ == "__main__":
    main()
