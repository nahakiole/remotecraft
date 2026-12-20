from remotecraft.easy import mc

BLOCK = "cobblestone"

mc.resume_game()
mc.chat("Building a fence around me")

for up in range(0, 2):
    for forward in range(-2, 3):
        for right in range(-2, 3):
            on_the_edge = abs(forward) == 2 or abs(right) == 2
            is_the_gate = forward == 2 and right == 0
            if on_the_edge and not is_the_gate:
                mc.place_block(mc.position_ahead(forward, right=right,up=up), block=BLOCK)

mc.chat("Done. The gap in front of you is the way out")