from __future__ import annotations

import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))

import make_code_practice  # noqa: E402


class CodePracticeTests(unittest.TestCase):
    def test_the_exercises_on_the_site_are_up_to_date(self) -> None:
        # render() also runs every program and checks every answer.
        self.assertEqual(
            make_code_practice.OUTPUT.read_text(encoding="utf-8"),
            make_code_practice.render(),
            "Run: uv run python scripts/make_code_practice.py",
        )

    def test_a_run_notes_what_every_line_changes_and_says(self) -> None:
        steps = make_code_practice.run_trace('n = 1\nfor i in range(2):\n    n = n + i\nmc.chat("n", n)')
        self.assertEqual([step["line"] for step in steps], [1, 2, 3, 2, 3, 2, 4])
        self.assertEqual(steps[1]["sets"], {"i": "0"})
        self.assertEqual(steps[2]["sets"], {})  # 1 + 0 is still 1
        self.assertEqual(steps[4]["sets"], {"n": "2"})
        self.assertEqual(steps[-1]["says"], ["n 2"])

    def test_a_command_is_explained_in_the_first_program_that_uses_it(self) -> None:
        seen: set[int] = set()
        notes, found = make_code_practice.first_uses("for step in range(2, 11, 4):\n    total += step", seen)
        self.assertEqual(len(notes), 2)
        self.assertIn("`range(2, 11, 4)` counts 2, 6, 10.", notes[0])
        self.assertIn("`total = total + step`", notes[1])
        # A later program gets no note for the same commands.
        self.assertEqual(make_code_practice.first_uses("for n in range(0, 9, 3):\n    pass", seen | found)[0], [])

    def test_every_command_of_the_programs_is_explained_once(self) -> None:
        seen: set[int] = set()
        traces = [make_code_practice.solve_trace(exercise, seen) for exercise in make_code_practice.TRACES]
        self.assertEqual(seen, set(range(len(make_code_practice.FIRST_USE))))
        for number in range(3):
            notes = [note for trace in traces for note in trace["versions"][number]["new"]]
            self.assertEqual(len(notes), len(make_code_practice.FIRST_USE))

    def test_a_return_is_asked_and_its_value_stands_for_the_call(self) -> None:
        seen: set[int] = set()
        for exercise in make_code_practice.TRACES:
            for version in make_code_practice.solve_trace(exercise, seen)["versions"]:
                lines = version["code"].split("\n")
                steps = version["steps"]
                for index, step in enumerate(steps):
                    if lines[step["line"] - 1].strip().startswith("return "):
                        with self.subTest(exercise=exercise["id"], line=step["line"]):
                            self.assertIn("gives", step)
                            after = steps[index + 1]
                            self.assertEqual(after["got"], {"call": step["call"], "value": step["gives"]})
                            self.assertIn(step["call"], lines[after["line"] - 1] if "into" not in after else lines[after["line"] - 1] + lines[step["jump"] - 1])
        self.assertEqual(make_code_practice.call_text("best = bigger(min(3, 4), 8) + 1", "bigger"), "bigger(min(3, 4), 8)")

    def test_brackets_are_paired_from_the_inside_out(self) -> None:
        marks, pairs, alone = make_code_practice.find_brackets('mc.chat(str(len([1, 2])), "(")')
        self.assertEqual("".join(mark[2] for mark in marks), "((([])))")   # the ( inside the text does not count
        self.assertEqual(sorted(pairs), [[0, 7], [1, 6], [2, 5], [3, 4]])
        self.assertIsNone(alone)
        self.assertEqual(make_code_practice.find_brackets("f(g(1)")[2], 0)
        self.assertEqual(make_code_practice.find_brackets("f(1))")[2], 2)


if __name__ == "__main__":
    unittest.main()
