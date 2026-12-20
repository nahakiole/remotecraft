from pprint import pprint

from remotecraft import RemoteCraft


with RemoteCraft() as mc:
    pprint(mc.container())
