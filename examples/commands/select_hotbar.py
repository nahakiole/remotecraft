import argparse
from pprint import pprint

from remotecraft import RemoteCraft


parser = argparse.ArgumentParser()
parser.add_argument("slot", type=int, nargs="?", default=0)
args = parser.parse_args()

with RemoteCraft() as mc:
    mc.resume_game()
    pprint(mc.select_hotbar(args.slot))
