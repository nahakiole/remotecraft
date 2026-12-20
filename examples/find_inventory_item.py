from remotecraft import RemoteCraft


with RemoteCraft() as mc:
    for slot in mc.find_inventory_item("minecraft:spruce_log"):
        print(slot)
