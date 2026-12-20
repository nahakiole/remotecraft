from remotecraft import RemoteCraft


with RemoteCraft() as mc:
    print(mc.release_all())
