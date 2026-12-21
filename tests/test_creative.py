import unittest
from unittest.mock import PropertyMock, patch

from remotecraft import RemoteCraft, RemoteCraftNavigationError, RemoteCraftTargetError
from remotecraft.models import Block
from remotecraft.creative import _split_box, merge_into_boxes


def cells_of(boxes):
    cells = []
    for (x0, y0, z0), (x1, y1, z1) in boxes:
        cells += [(x, y, z) for x in range(x0, x1 + 1) for y in range(y0, y1 + 1) for z in range(z0, z1 + 1)]
    return cells


class ShapeTests(unittest.TestCase):
    def test_box_and_hollow_box(self) -> None:
        self.assertEqual(len(RemoteCraft.box((0, 0, 0), (3, 2, 1))), 24)
        self.assertEqual(len(RemoteCraft.box((0, 0, 0), (4, 4, 4), hollow=True)), 125 - 27)
        self.assertEqual(RemoteCraft.box((2, 5, 2), (2, 5, 2)), [(2, 5, 2)])

    def test_line_is_connected_and_ends_at_both_points(self) -> None:
        line = RemoteCraft.line((0, 64, 0), (7, 67, -3))
        self.assertEqual((line[0], line[-1]), ((0, 64, 0), (7, 67, -3)))
        for a, b in zip(line, line[1:]):
            self.assertLessEqual(max(abs(a[i] - b[i]) for i in range(3)), 1)

    def test_round_shapes(self) -> None:
        ball = set(RemoteCraft.sphere((0, 64, 0), 4))
        shell = set(RemoteCraft.sphere((0, 64, 0), 4, hollow=True))
        self.assertIn((4, 64, 0), ball)
        self.assertNotIn((4, 64, 4), ball)
        self.assertLess(shell, ball)
        self.assertNotIn((0, 64, 0), shell)
        self.assertEqual({y for _, y, _ in RemoteCraft.circle((0, 64, 0), 3)}, {64})
        self.assertEqual(min(y for _, y, _ in RemoteCraft.dome((0, 64, 0), 3)), 64)
        self.assertEqual(len(RemoteCraft.cylinder((0, 64, 0), 2, 5)), 5 * len(RemoteCraft.circle((0, 64, 0), 2)))
        self.assertEqual(RemoteCraft.sphere((1, 2, 3), 0), [(1, 2, 3)])

    def test_pyramid(self) -> None:
        self.assertEqual(len(RemoteCraft.pyramid((0, 64, 0), 3)), 25 + 9 + 1)
        self.assertIn((0, 66, 0), RemoteCraft.pyramid((0, 64, 0), 3, hollow=True))

    def test_merging_covers_every_position_exactly_once(self) -> None:
        for shape in (
            RemoteCraft.sphere((0, 64, 0), 5), RemoteCraft.sphere((0, 64, 0), 5, hollow=True),
            RemoteCraft.pyramid((3, 70, -2), 6), RemoteCraft.line((0, 0, 0), (9, 4, 2)),
        ):
            covered = cells_of(merge_into_boxes(shape))
            self.assertEqual(len(covered), len(set(covered)))
            self.assertEqual(set(covered), set(shape))
        self.assertEqual(len(merge_into_boxes(RemoteCraft.box((0, 0, 0), (9, 9, 9)))), 1)

    def test_big_boxes_are_split_for_the_fill_limit(self) -> None:
        pieces = _split_box((0, 0, 0), (99, 49, 99))
        self.assertGreater(len(pieces), 1)
        covered = cells_of(pieces)
        self.assertEqual(len(covered), 100 * 50 * 100)
        for (x0, y0, z0), (x1, y1, z1) in pieces:
            self.assertLessEqual((x1 - x0 + 1) * (y1 - y0 + 1) * (z1 - z0 + 1), 32768)


class CreativeCommandTests(unittest.TestCase):
    def run_with(self, action, answer="Successfully filled 1 block(s)"):
        client = RemoteCraft(step_aside=False)
        sent = []
        waiting = []

        def call(method, **params):
            self.assertEqual(method, "command")
            sent.append(params["command"])
            waiting.append(answer)
            return {}

        def new_lines(quiet=True):
            lines = list(waiting)
            waiting.clear()
            return lines

        with (
            patch.object(RemoteCraft, "call", side_effect=call),
            patch.object(RemoteCraft, "_chat_new_lines", side_effect=new_lines),
        ):
            result = action(client)
        return result, sent

    def test_goes_on_when_command_answers_are_switched_off(self) -> None:
        client = RemoteCraft(step_aside=False)
        with (
            patch.object(RemoteCraft, "call", return_value={}) as call,
            patch.object(RemoteCraft, "_chat_new_lines", return_value=[]),
            patch("remotecraft.creative._FIRST_ANSWER_WAIT", 0.05),
        ):
            self.assertEqual(client.fill((0, 0, 0), (1, 1, 1), "stone"), 8)
        call.assert_called_once()

    def test_create_and_remove_one_block(self) -> None:
        result, sent = self.run_with(lambda mc: mc.create_block((1, 64, -2), block="Glowstone"))
        self.assertEqual((result, sent), ((1, 64, -2), ["setblock 1 64 -2 glowstone"]))
        _, sent = self.run_with(lambda mc: mc.create_block(1, 64, -2, block="stone", replace=False))
        self.assertEqual(sent, ["setblock 1 64 -2 stone keep"])
        _, sent = self.run_with(lambda mc: mc.remove_block(1, 64, -2))
        self.assertEqual(sent, ["setblock 1 64 -2 air"])

    def test_blocks_can_be_turned(self) -> None:
        _, sent = self.run_with(lambda mc: mc.create_block(1, 64, -2, block="oak_stairs", facing="North"))
        self.assertEqual(sent, ["setblock 1 64 -2 oak_stairs[facing=north]"])
        _, sent = self.run_with(lambda mc: mc.create_block(1, 64, -2, block="oak_stairs", facing="east", upside_down=True))
        self.assertEqual(sent, ["setblock 1 64 -2 oak_stairs[facing=east,half=top]"])
        _, sent = self.run_with(lambda mc: mc.fill((0, 64, 0), (5, 64, 0), "oak_log", facing="west"))
        self.assertEqual(sent, ["fill 0 64 0 5 64 0 oak_log[axis=x]"])
        _, sent = self.run_with(lambda mc: mc.create_blocks([(0, 64, 0), (1, 64, 0)], "stone_slab", upside_down=True))
        self.assertEqual(sent, ["fill 0 64 0 1 64 0 stone_slab[type=top]"])
        _, sent = self.run_with(
            lambda mc: mc.create_block(1, 64, -2, block="minecraft:oak_fence_gate[open=true]", facing="south")
        )
        self.assertEqual(sent, ["setblock 1 64 -2 minecraft:oak_fence_gate[open=true,facing=south]"])
        _, sent = self.run_with(lambda mc: mc.create_block(1, 64, -2, block="smooth_basalt", facing="up"))
        self.assertEqual(sent, ["setblock 1 64 -2 smooth_basalt[facing=up]"])

    def test_facing_can_count_from_the_way_the_player_looks(self) -> None:
        state = {"block_x": 0, "block_y": 64, "block_z": 0, "yaw": 180.0, "pitch": 0.0}  # looking north
        with patch.object(RemoteCraft, "state", return_value=state):
            for word, compass in (("forward", "north"), ("right", "east"), ("back", "south"), ("left", "west")):
                _, sent = self.run_with(lambda mc: mc.create_block(1, 64, -2, block="oak_stairs", facing=word))
                self.assertEqual(sent, [f"setblock 1 64 -2 oak_stairs[facing={compass}]"])

    def test_a_wrong_facing_is_explained(self) -> None:
        with self.assertRaisesRegex(RemoteCraftTargetError, "not a direction"):
            self.run_with(lambda mc: mc.create_block(0, 64, 0, block="oak_stairs", facing="sideways"))
        with self.assertRaisesRegex(RemoteCraftTargetError, "cannot be turned"):
            self.run_with(
                lambda mc: mc.create_block(0, 64, 0, block="stone", facing="north"),
                answer="Block minecraft:stone does not have property 'facing'",
            )

    def test_fill_clear_and_replace_an_area(self) -> None:
        count, sent = self.run_with(lambda mc: mc.fill((5, 70, 5), (0, 64, 0), "stone"))
        self.assertEqual((count, sent), (6 * 7 * 6, ["fill 0 64 0 5 70 5 stone"]))
        _, sent = self.run_with(lambda mc: mc.fill((0, 64, 0), (5, 70, 5), "stone", replace=False))
        self.assertEqual(sent, ["fill 0 64 0 5 70 5 stone keep"])
        _, sent = self.run_with(lambda mc: mc.fill((0, 64, 0), (5, 70, 5), "glass", hollow=True))
        self.assertEqual(sent, ["fill 0 64 0 5 70 5 glass", "fill 1 65 1 4 69 4 air"])
        _, sent = self.run_with(lambda mc: mc.clear_area((0, 64, 0), (5, 70, 5)))
        self.assertEqual(sent, ["fill 0 64 0 5 70 5 air"])
        _, sent = self.run_with(lambda mc: mc.replace_blocks((0, 64, 0), (5, 70, 5), "grass_block", "sand"))
        self.assertEqual(sent, ["fill 0 64 0 5 70 5 sand replace grass_block"])

    def test_replace_blocks_understands_a_star(self) -> None:
        client = RemoteCraft(step_aside=False)
        sent, asked = [], []

        def call(method, **params):
            if method == "block_ids":
                asked.append(params["ids"])
                return {"ids": ["minecraft:birch_log", "minecraft:oak_log"]}
            sent.append(params["command"])
            return {}

        with (
            patch.object(RemoteCraft, "call", side_effect=call),
            patch.object(RemoteCraft, "_chat_new_lines", return_value=["Successfully filled 1 block(s)"] * 3),
        ):
            client.replace_blocks((0, 64, 0), (5, 70, 5), "*_log", "gold_block")
            self.assertEqual(asked, [["minecraft:*_log"]])
            self.assertEqual(sent, ["fill 0 64 0 5 70 5 gold_block replace birch_log",
                                    "fill 0 64 0 5 70 5 gold_block replace oak_log"])
            sent.clear()
            client.replace_blocks((0, 64, 0), (5, 70, 5), ["dirt", "*_log"], "sand")
            self.assertEqual(sent[0], "fill 0 64 0 5 70 5 sand replace dirt")
            self.assertEqual(len(sent), 3)

    def test_replace_blocks_explains_a_star_that_finds_nothing(self) -> None:
        client = RemoteCraft(step_aside=False)
        with patch.object(RemoteCraft, "call", return_value={"ids": []}):
            with self.assertRaisesRegex(RemoteCraftTargetError, 'No block matches "\\*_logg"'):
                client.replace_blocks((0, 64, 0), (1, 64, 1), "*_logg", "stone")
        with self.assertRaisesRegex(RemoteCraftTargetError, "does not look like a block name"):
            client.replace_blocks((0, 64, 0), (1, 64, 1), "*_log; kill", "stone")

    def test_create_blocks_uses_few_commands(self) -> None:
        count, sent = self.run_with(lambda mc: mc.create_blocks(mc.box((0, 64, 0), (3, 66, 3)), "stone"))
        self.assertEqual((count, sent), (48, ["fill 0 64 0 3 66 3 stone"]))
        count, sent = self.run_with(lambda mc: mc.create_blocks(mc.sphere((0, 80, 0), 6), "glass"))
        self.assertEqual(count, len(RemoteCraft.sphere((0, 80, 0), 6)))
        self.assertLess(len(sent), count / 8)
        _, sent = self.run_with(lambda mc: mc.remove_blocks([(1, 2, 3)]))
        self.assertEqual(sent, ["setblock 1 2 3 air"])

    def test_problems_are_explained(self) -> None:
        with self.assertRaisesRegex(RemoteCraftTargetError, "cheats"):
            self.run_with(lambda mc: mc.create_block(0, 64, 0), answer="Unknown or incomplete command")
        with self.assertRaisesRegex(RemoteCraftTargetError, "not loaded"):
            self.run_with(lambda mc: mc.fill((0, 0, 0), (1, 1, 1)), answer="That position is not loaded")
        with self.assertRaisesRegex(RemoteCraftTargetError, "safety limit"):
            self.run_with(lambda mc: mc.fill((0, 0, 0), (99, 99, 99)))
        with self.assertRaisesRegex(RemoteCraftTargetError, "does not look like a block name"):
            self.run_with(lambda mc: mc.create_block(0, 64, 0, block="stone; kill @e"))


class StepAsideTests(unittest.TestCase):
    """Creative building must not bury the player."""

    GROUND = [Block({"id": "minecraft:stone", "x": x, "y": 63, "z": z}) for x in range(-9, 10) for z in range(-9, 10)]

    def build(self, action, position=(0.5, 64.0, 0.5), walk_works=True):
        client = RemoteCraft()
        where = [position]
        commands = []

        def walk(x, y, z, **options):
            if not walk_works:
                raise RemoteCraftNavigationError("no way")
            where[0] = (x + 0.5, float(y), z + 0.5)

        def call(method, **params):
            commands.append(params.get("command", method))
            return {}

        with (
            patch.object(RemoteCraft, "player_position", new_callable=PropertyMock, side_effect=lambda: where[0]),
            patch.object(RemoteCraft, "scan_blocks", return_value=self.GROUND),
            patch.object(RemoteCraft, "walk_to_block", side_effect=walk) as walked,
            patch.object(RemoteCraft, "call", side_effect=call),
            patch.object(RemoteCraft, "_chat_new_lines", return_value=[]),
            patch("remotecraft.creative._FIRST_ANSWER_WAIT", 0.01),
            patch("remotecraft.creative.time.sleep"),
        ):
            action(client)
        return where[0], walked, commands

    def test_player_walks_out_of_a_box_before_it_is_filled(self) -> None:
        where, walked, commands = self.build(lambda mc: mc.fill((-2, 64, -2), (2, 66, 2), "stone"))
        walked.assert_called_once()
        self.assertGreater(max(abs(where[0] - 0.5), abs(where[2] - 0.5)), 2.5)
        self.assertEqual(commands, ["fill -2 64 -2 2 66 2 stone"])

    def test_player_is_left_alone_when_not_in_the_way(self) -> None:
        for action in (
            lambda mc: mc.fill((5, 64, 5), (8, 66, 8), "stone"),
            lambda mc: mc.fill((-3, 63, -3), (3, 68, 3), "stone", hollow=True),     # inside a hollow box
            lambda mc: mc.create_blocks([(0, 64, 0), (0, 65, 0)], "air"),           # removing is harmless
            lambda mc: mc.create_block(0, 64, 0, block="torch"),
        ):
            _, walked, _ = self.build(action)
            walked.assert_not_called()

    def test_player_is_moved_when_walking_fails(self) -> None:
        _, walked, commands = self.build(lambda mc: mc.create_blocks(mc.sphere((0, 65, 0), 3), "glass"), walk_works=False)
        self.assertEqual(walked.call_count, 3)
        self.assertTrue(commands[0].startswith("tp @s "))

    def test_can_be_switched_off(self) -> None:
        client = RemoteCraft(step_aside=False)
        with (
            patch.object(RemoteCraft, "call", return_value={}),
            patch.object(RemoteCraft, "_chat_new_lines", return_value=[]),
            patch.object(RemoteCraft, "walk_to_block") as walked,
            patch("remotecraft.creative._FIRST_ANSWER_WAIT", 0.01),
        ):
            client.fill((-2, 64, -2), (2, 66, 2), "stone")
        walked.assert_not_called()


class PlacingLooksTests(unittest.TestCase):
    def test_place_block_looks_at_the_spot_and_turns_back(self) -> None:
        client = RemoteCraft(place_seconds=0.01)
        order = []

        def call(method, **params):
            order.append((method, None))
            return {"yaw": 90.0, "pitch": 5.0} if method == "state" else {"placed": True}

        with (
            patch.object(RemoteCraft, "look_at", side_effect=lambda *a, **k: order.append(("look", a[:3]))),
            patch.object(RemoteCraft, "set_look", side_effect=lambda yaw, pitch, **k: order.append(("back", (yaw, pitch)))),
            patch.object(RemoteCraft, "call", side_effect=call),
        ):
            client.place_block(3, 64, -2)
        # Facing the old way again keeps position_ahead() in a loop pointing the same way.
        self.assertEqual(order, [("state", None), ("look", (3, 64, -2)), ("place_block", None), ("back", (90.0, 5.0))])

    def test_facing_looks_that_way_while_placing_and_turns_back(self) -> None:
        for seconds in (0.01, 0):  # facing turns the player even when placing is instant
            client = RemoteCraft(place_seconds=seconds)
            order = []

            def call(method, **params):
                order.append((method, None))
                return {"yaw": 90.0, "pitch": 5.0} if method == "state" else {"placed": True}

            with (
                patch.object(RemoteCraft, "look_at") as look_at,
                patch.object(RemoteCraft, "set_look", side_effect=lambda yaw, pitch, **k: order.append(("look", yaw))),
                patch.object(RemoteCraft, "call", side_effect=call),
                patch("remotecraft.client._LOOK_SETTLE_SECONDS", 0),
            ):
                client.place_block(3, 64, -2, facing="north")
            look_at.assert_not_called()
            self.assertEqual(order, [("state", None), ("look", 180.0), ("place_block", None), ("look", 90.0)])
        with self.assertRaisesRegex(RemoteCraftTargetError, "not a direction"):
            RemoteCraft().place_block(3, 64, -2, facing="up")

    def test_instant_placing_does_not_turn_at_all(self) -> None:
        client = RemoteCraft(place_seconds=0)
        with (
            patch.object(RemoteCraft, "look_at") as look,
            patch.object(RemoteCraft, "set_look") as back,
            patch.object(RemoteCraft, "call", return_value={"placed": True}) as call,
        ):
            client.place_block(3, 64, -2)
        look.assert_not_called()
        back.assert_not_called()
        self.assertEqual(call.call_count, 1)

    def test_replace_mines_the_block_in_the_way(self) -> None:
        client = RemoteCraft(place_seconds=0)
        results = iter([
            {"id": "minecraft:dirt", "air": False},
            {"placed": False, "reason": "occupied", "id": "minecraft:dirt"},
            {"placed": True},
        ])
        with (
            patch.object(RemoteCraft, "call", side_effect=lambda m, **k: next(results)),
            patch.object(RemoteCraft, "hold") as hold,
            patch.object(RemoteCraft, "mine_block") as mine,
        ):
            client.place_block(3, 64, -2, block="stone", replace=True)
        mine.assert_called_once_with(3, 64, -2)
        self.assertEqual(hold.call_count, 2)

    def test_replace_leaves_a_block_that_is_already_right(self) -> None:
        client = RemoteCraft(place_seconds=0)
        with (
            patch.object(RemoteCraft, "call", return_value={"id": "minecraft:stone", "air": False}),
            patch.object(RemoteCraft, "hold") as hold,
            patch.object(RemoteCraft, "mine_block") as mine,
        ):
            result = client.place_block(3, 64, -2, block="stone", replace=True)
        mine.assert_not_called()
        hold.assert_not_called()  # Works even with none of that block left.
        self.assertTrue(result["already_there"])


if __name__ == "__main__":
    unittest.main()
