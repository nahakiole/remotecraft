"""The explorer maps of "Walk to the gold block".

The maps are made in the browser, new for every run. This test lets node make
many of them and run each level's solution in the page's own Python, then runs
the same solution in real Python on the same maps, with the library's own
Position and Block. Both must walk the same way and reach the gold block.
"""

from __future__ import annotations

import json
import shutil
import subprocess
import unittest
from pathlib import Path

from remotecraft.models import Block, Entity, Position

ROOT = Path(__file__).resolve().parents[1]
JS = ROOT / "docs" / "assets" / "js"
MOVES = [(0, -1), (1, 0), (0, 1), (-1, 0)]
FLOORS = {".": "grass_block", "G": "gold_block", "E": "emerald_block", "L": "lava", "~": "water", "P": "oak_planks"}
HEAD = "from remotecraft.easy import mc\n\n"

NODE = """
const pg = require(process.argv[1] + '/playground.js'), ex = require(process.argv[1] + '/walk-explorer.js');
const programs = JSON.parse(process.argv[2]);
const out = [];
for (const level of ex.LEVELS) {
  for (let seed = 1; seed <= Number(process.argv[3]); seed += 1) {
    const made = ex.make(level, seed), row = { id: level.id, seed, map: made.map, start: made.start, count: made.count, chicken: made.chicken || null, catch: Boolean(level.catch), items: made.items || [], door: made.door || null, collect: Boolean(level.collect), build: Boolean(level.build), say: Boolean(level.say), stop: Boolean(level.stop), runs: {} };
    // The same solution once more, with every spot made by mc.offset from where the player stands.
    const viaOffset = level.solution.replace(/mc\\.position_ahead\\(/g, 'mc.offset(mc.position_ahead(0), ');
    const texts = Object.assign({ solution: level.solution, offset: viaOffset }, programs[level.id] || {}, programs['*'] || {});
    for (const name of Object.keys(texts)) {
      const result = ex.simulate(pg.run, level, made, %s + texts[name]);
      if (name === 'solution') { row.trace = result.actions.filter(a => a.step).map(a => a.chicken || null); }
      row.runs[name] = { outcome: result.outcome, player: result.player, said: result.said, steps: result.actions.length,
                         problem: result.problem ? result.problem.text : null };
    }
    row.solution = level.solution;
    row.offset = viaOffset;
    row.lucky = {};
    for (const name of Object.keys(programs[level.id] || {})) { row.lucky[name] = ex.failing(pg.run, level, %s + programs[level.id][name], 60) !== null; }
    out.push(row);
  }
}
console.log(JSON.stringify(out));
""" % (json.dumps(HEAD), json.dumps(HEAD))


class Stop(Exception):
    pass


class PretendExplorer:
    """What the library does on such a map, as far as these programs use it."""

    def __init__(self, row: dict) -> None:
        self.map = [list(line) for line in row["map"]]
        self.items = [dict(item) for item in row["items"]]
        self.door, self.build = row["door"], row["build"]
        self.x, self.y, self.direction = row["start"]["x"], row["start"]["y"], row["start"]["direction"]
        self.stop_on_gold = row["stop"]
        self.said: list[str] = []
        self.outcome: str | None = None
        # The chicken moves as the page moved it: its spot after each step of the player.
        self.chicken, self.trace, self.steps = row.get("chicken"), row.get("trace") or [], 0

    def tile(self, x: int, y: int) -> str:
        return self.map[y][x] if 0 <= y < len(self.map) and 0 <= x < len(self.map[y]) else ""

    def walk_forward(self, blocks: int = 1) -> None:
        for _ in range(blocks):
            x, y = self.x + MOVES[self.direction][0], self.y + MOVES[self.direction][1]
            kind = self.tile(x, y)
            if kind in ("", "#", "~", "D"):
                self.outcome = "bump"
                raise Stop
            self.x, self.y = x, y
            if self.chicken:
                self.chicken = self.trace[self.steps]
                self.steps += 1
                if (self.chicken["x"], self.chicken["y"]) == (x, y):
                    self.outcome = "gold"
                    raise Stop
            for item in [item for item in self.items if (item["x"], item["y"]) == (x, y)]:
                self.items.remove(item)
                if item["item"] == "trial_key" and self.door:
                    self.map[self.door["y"]][self.door["x"]] = "O"
            if kind == "L":
                self.outcome = "lava"
                raise Stop
            if kind == "G" and self.stop_on_gold:
                self.outcome = "gold"
                raise Stop

    def turn_left(self) -> None:
        self.direction = (self.direction - 1) % 4

    def turn_right(self) -> None:
        self.direction = (self.direction + 1) % 4

    def position_ahead(self, forward: int = 1, up: int = 0, right: int = 0) -> Position:
        ahead, side = MOVES[self.direction], MOVES[(self.direction + 1) % 4]
        return Position(self.x + ahead[0] * forward + side[0] * right, up, self.y + ahead[1] * forward + side[1] * right)

    def offset(self, position: Position | Block | Entity, forward: int = 0, up: int = 0, right: int = 0) -> Position:
        spot = position.position if isinstance(position, (Block, Entity)) else position
        ahead, side = MOVES[self.direction], MOVES[(self.direction + 1) % 4]
        return Position(spot.x + ahead[0] * forward + side[0] * right, spot.y + up, spot.z + ahead[1] * forward + side[1] * right)

    def name_of(self, kind: str, up: int) -> str:
        if kind in ("", "#"):
            return "stone" if up <= 1 else "air"
        if kind in ("D", "O"):
            return "stone" if up < 0 else "iron_door" if up <= 1 else "air"
        if up >= 0:
            return "air"
        return FLOORS[kind] if up == -1 else "stone"

    def block(self, x: int, y: int, up: int) -> Block:
        name = self.name_of(self.tile(x, y), up)
        return Block({"id": "minecraft:" + name, "air": name == "air", "x": x, "y": up, "z": y})

    def block_at(self, position: Position) -> Block:
        return self.block(int(position.x), int(position.z), int(position.y))

    def far(self, x: int, y: int) -> int:
        return (x - self.x) ** 2 + (y - self.y) ** 2

    def nearest_block(self, block_id: str) -> Block | None:
        spots = [(x, y, up) for y, line in enumerate(self.map) for x, kind in enumerate(line) for up in (0, -1)
                 if kind != "#" and self.name_of(kind, up) == block_id]
        if not spots:
            return None
        return self.block(*min(spots, key=lambda spot: self.far(spot[0], spot[1])))

    def create_block(self, spot: Position, block: str = "stone") -> None:
        assert self.build and spot.y == -1
        if self.tile(int(spot.x), int(spot.z)) == "~":
            self.map[int(spot.z)][int(spot.x)] = "P"

    def nearest_entity(self, entity_type: str | None = None) -> Entity | None:
        found = []
        if self.chicken and entity_type in (None, "chicken"):
            found.append({"type": "minecraft:chicken", "position": {"x": self.chicken["x"], "y": 0, "z": self.chicken["y"]}})
        if entity_type in (None, "item"):
            found += [{"type": "minecraft:item", "item": "minecraft:" + item["item"], "position": {"x": item["x"], "y": 0, "z": item["y"]}} for item in self.items]
        if not found:
            return None
        return Entity(min(found, key=lambda one: self.far(one["position"]["x"], one["position"]["z"])))

    def look_at(self, target: Entity | Block | Position) -> None:
        spot = target.position if isinstance(target, (Entity, Block)) else target
        dx, dy = spot.x - self.x, spot.z - self.y
        if dx or dy:
            self.direction = (1 if dx > 0 else 3) if abs(dx) >= abs(dy) else (2 if dy > 0 else 0)

    def chat(self, *words: object) -> None:
        self.said.append(" ".join(str(word) for word in words))


@unittest.skipUnless(shutil.which("node"), "node is needed to run the page's JavaScript")
class WalkExplorerTest(unittest.TestCase):
    rows: list[dict]

    @classmethod
    def setUpClass(cls) -> None:
        programs = {
            "explore-hallway": {"counted": "mc.walk_forward(4)", "far": "mc.walk_forward(20)"},
            "explore-lava": {"blind": "while True:\n    if mc.block_at(mc.position_ahead(1)).is_air:\n        mc.walk_forward(1)\n    else:\n        mc.turn_left()"},
            # Walks ahead and turns left at a wall: that only works when the way never branches.
            "explore-maze": {"left": "while True:\n    if mc.block_at(mc.position_ahead(1)).is_air:\n        mc.walk_forward(1)\n    else:\n        mc.turn_left()"},
            "explore-lavamaze": {"blind": "while True:\n    if mc.block_at(mc.position_ahead(0, right=1)).is_air:\n        mc.turn_right()\n        mc.walk_forward(1)\n"
                                          "    elif mc.block_at(mc.position_ahead(1)).is_air:\n        mc.walk_forward(1)\n    else:\n        mc.turn_left()"},
            "explore-chicken": {"once": "chicken = mc.nearest_entity(\"chicken\")\nmc.look_at(chicken)\nwhile mc.block_at(mc.position_ahead(1)).is_air:\n    mc.walk_forward(1)",
                                "cow": "mc.look_at(mc.nearest_entity(\"cow\"))"},
            "explore-collect": {"one": "emerald = mc.nearest_entity(\"item\")\nfor step in range(6):\n    mc.look_at(emerald)\n    mc.walk_forward(1)\n    emerald = mc.nearest_entity(\"item\")",
                                "forever": "while True:\n    mc.look_at(mc.nearest_entity(\"item\"))\n    mc.walk_forward(1)"},
            "explore-key": {"nokey": "door = mc.nearest_block(\"iron_door\")\nwhile True:\n    mc.look_at(door)\n    mc.walk_forward(1)"},
            "explore-bridge": {"dry": "while True:\n    mc.walk_forward(1)"},
            "explore-loops": {"hand": "while True:\n    if mc.block_at(mc.position_ahead(0, right=1)).is_air:\n        mc.turn_right()\n        mc.walk_forward(1)\n"
                                      "    elif mc.block_at(mc.position_ahead(1)).is_air:\n        mc.walk_forward(1)\n    else:\n        mc.turn_left()"},
            "explore-emeralds": {"silent": "while mc.block_at(mc.position_ahead(1)).is_air:\n    mc.walk_forward(1)"},
            "*": {
                "endless": "while True:\n    mc.turn_left()",
                "indent": "while True:\nmc.turn_left()",
                "unknown": "mc.fly()",
            },
        }
        done = subprocess.run(["node", "-e", NODE, str(JS), json.dumps(programs), "60"], capture_output=True, text=True, check=True)
        cls.rows = json.loads(done.stdout)

    def test_there_are_twelve_levels_with_many_maps(self) -> None:
        self.assertEqual(len({row["id"] for row in self.rows}), 12)
        for level in {row["id"] for row in self.rows}:
            maps = {"\n".join(row["map"]) + json.dumps([row["start"], row["chicken"], row["items"]]) for row in self.rows if row["id"] == level}
            self.assertGreater(len(maps), 5, level)

    def test_every_solution_reaches_the_gold_block_on_every_map(self) -> None:
        for row in self.rows:
            self.assertEqual(row["runs"]["solution"]["outcome"], "gold", (row["id"], row["seed"], row["runs"]["solution"]))

    def test_offset_finds_the_same_spots_as_position_ahead(self) -> None:
        for row in self.rows:
            label = (row["id"], row["seed"])
            if "mc.position_ahead(" not in row["solution"]:
                continue
            self.assertIn("mc.offset(", row["offset"], label)
            self.assertEqual(row["runs"]["offset"], row["runs"]["solution"], label)
            mc = PretendExplorer(row)
            try:
                exec(compile(row["offset"], row["id"], "exec"), {"mc": mc})
            except Stop:
                pass
            page = row["runs"]["offset"]
            self.assertEqual((mc.x, mc.y, mc.direction), (page["player"]["x"], page["player"]["y"], page["player"]["direction"]), label)

    def test_real_python_walks_the_same_way(self) -> None:
        for row in self.rows:
            mc = PretendExplorer(row)
            try:
                exec(compile(row["solution"], row["id"], "exec"), {"mc": mc})
            except Stop:
                pass
            page = row["runs"]["solution"]
            label = (row["id"], row["seed"])
            self.assertEqual((mc.x, mc.y, mc.direction), (page["player"]["x"], page["player"]["y"], page["player"]["direction"]), label)
            self.assertEqual(mc.said, page["said"], label)
            if row["collect"]:
                self.assertEqual(mc.items, [], label)
            elif row["catch"]:
                self.assertEqual(mc.outcome, "gold", label)
                self.assertIsNotNone(mc.chicken)
            else:
                self.assertEqual(mc.tile(mc.x, mc.y), "G", label)
            if row["say"]:
                self.assertEqual(mc.said[-1], str(row["count"]), label)

    def test_counting_squares_does_not_work(self) -> None:
        outcomes = {row["runs"]["counted"]["outcome"] for row in self.rows if row["id"] == "explore-hallway"}
        self.assertIn("gold", outcomes)       # right on some maps ...
        self.assertTrue(outcomes - {"gold"})  # ... but not on all of them
        far = {row["runs"]["far"]["outcome"] for row in self.rows if row["id"] == "explore-hallway"}
        self.assertEqual(far, {"bump"})       # and a big number runs into the wall

    def test_mistakes_end_the_run_with_the_right_reason(self) -> None:
        for row in self.rows:
            runs = row["runs"]
            self.assertEqual(runs["endless"]["outcome"], "problem", row["id"])
            self.assertIn("never ends", runs["endless"]["problem"])
            self.assertEqual(runs["indent"]["outcome"], "problem")
            self.assertIn("IndentationError", runs["indent"]["problem"])
            self.assertIn("not mc.fly", runs["unknown"]["problem"])
            if row["id"] == "explore-lava":
                self.assertEqual(runs["blind"]["outcome"], "lava", row["seed"])
            if row["id"] == "explore-lavamaze":
                self.assertEqual(runs["blind"]["outcome"], "lava", row["seed"])
            if row["id"] == "explore-collect":
                self.assertIn("No item is left", runs["forever"]["problem"], row["seed"])
            if row["id"] == "explore-key":
                self.assertIn(runs["nokey"]["outcome"], ("bump", "gold"), row["seed"])  # gold only when the key lies on the way
            if row["id"] == "explore-bridge":
                self.assertEqual(runs["dry"]["outcome"], "bump", row["seed"])
            if row["id"] == "explore-loops":
                self.assertNotEqual(runs["hand"]["outcome"], "gold", row["seed"])
            if row["id"] == "explore-chicken":
                self.assertIn("None", runs["cow"]["problem"])
            if row["id"] == "explore-emeralds":
                self.assertEqual(runs["silent"]["outcome"], "chat", row["seed"])

    def test_a_program_that_is_only_sometimes_right_is_found_out(self) -> None:
        """The page tries a program on 60 hidden maps before it shows three."""

        for row in self.rows:
            for name, fails in row["lucky"].items():
                self.assertTrue(fails, (row["id"], name))
        left = {row["runs"]["left"]["outcome"] for row in self.rows if row["id"] == "explore-maze"}
        once = {row["runs"]["once"]["outcome"] for row in self.rows if row["id"] == "explore-chicken"}
        self.assertTrue(left - {"gold"})
        self.assertTrue(once - {"gold"})

    def test_no_solution_fails_on_a_hidden_map(self) -> None:
        done = subprocess.run(["node", "-e", HIDDEN, str(JS)], capture_output=True, text=True, check=True)
        self.assertEqual(json.loads(done.stdout), [])

    def test_every_example_of_the_lookup_runs(self) -> None:
        done = subprocess.run(["node", "-e", LOOKUP, str(JS)], capture_output=True, text=True, check=True)
        count, failed = json.loads(done.stdout)
        self.assertGreater(count, 20)
        self.assertEqual(failed, [])


LOOKUP = """
const pg = require(process.argv[1] + '/playground.js');
const entries = pg.LOOKUP;
const failed = entries.filter(entry => pg.run(%s + entry[2]).problem).map(entry => entry[0]);
console.log(JSON.stringify([entries.length, failed]));
""" % json.dumps(HEAD)

HIDDEN = """
const pg = require(process.argv[1] + '/playground.js'), ex = require(process.argv[1] + '/walk-explorer.js');
console.log(JSON.stringify(ex.LEVELS.filter(level => ex.failing(pg.run, level, %s + level.solution, 300)).map(level => level.id)));
""" % json.dumps(HEAD)


if __name__ == "__main__":
    unittest.main()
