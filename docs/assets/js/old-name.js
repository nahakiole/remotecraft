/* This project used to be called Minecraft Remote. Practice answers, scores and
   playground code that a browser saved under the old name move to the new one,
   once. This file has to load before the scripts that read them. */
(function () {
  "use strict";
  var OLD = "minecraft-remote-", NEW = "remotecraft-";
  try {
    var store = window.localStorage;
    Object.keys(store).forEach(function (key) {
      if (key.indexOf(OLD) !== 0) { return; }
      var name = NEW + key.slice(OLD.length);
      if (store.getItem(name) === null) {
        store.setItem(name, store.getItem(key)
          .replace(/minecraft-remote-/g, NEW).replace(/minecraft_remote/g, "remotecraft").replace(/MinecraftRemote/g, "RemoteCraft"));
      }
      store.removeItem(key);
    });
  } catch (error) { /* private mode: nothing is kept */ }
})();
