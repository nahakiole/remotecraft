import sys

from remotecraft import RemoteCraft


message = " ".join(sys.argv[1:]) or "Hello from remotecraft"

with RemoteCraft() as mc:
    mc.resume_game()
    print(mc.chat(message))
