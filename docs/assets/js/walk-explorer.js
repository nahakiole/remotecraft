/* The explorer maps of "Walk to the gold block". Their maps are made new for every run,
   so a program cannot count squares: it has to look at the blocks around the player
   with mc.block_at( ). The programs are run by the playground's Python (playground.js).

   In a map: "." grass, "#" stone, "G" the gold block, "E" an emerald block in the
   floor, "L" lava in the floor, "~" water in the floor, "P" planks over the water, "D" a locked door. */
(function () {
  "use strict";

  var MOVES = [[0, -1], [1, 0], [0, 1], [-1, 0]];        // up, right, down, left on the picture
  var MAX_ACTIONS = 1500;
  var FLOORS = { ".": "grass_block", "G": "gold_block", "E": "emerald_block", "L": "lava", "~": "water", "P": "oak_planks" };

  /* Random numbers from a seed: the same seed always gives the same map. */
  function random(seed) {
    var state = seed >>> 0;
    return function () {
      state = (state + 0x6D2B79F5) >>> 0;
      var mixed = Math.imul(state ^ (state >>> 15), 1 | state);
      mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
      return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
    };
  }
  function between(rng, low, high) { return low + Math.floor(rng() * (high - low + 1)); }
  function shuffled(rng, list) {
    var copy = list.slice();
    for (var index = copy.length - 1; index > 0; index -= 1) {
      var other = Math.floor(rng() * (index + 1)), kept = copy[index];
      copy[index] = copy[other]; copy[other] = kept;
    }
    return copy;
  }
  function grid(width, height, fill) {
    var rows = [];
    for (var y = 0; y < height; y += 1) { rows.push(new Array(width + 1).join(fill).split("")); }
    return rows;
  }
  function board(rows, x, y, direction, more) {
    var result = { map: rows.map(function (row) { return row.join(""); }), start: { x: x, y: y, direction: direction } };
    Object.keys(more || {}).forEach(function (key) { result[key] = more[key]; });
    return result;
  }

  /* A hallway of unknown length. With emeralds: some floor squares are emerald blocks. */
  function hallway(rng, low, high, emeralds) {
    var steps = between(rng, low, high), rows = grid(3, steps + 3, "#"), count = 0;
    for (var y = 1; y <= steps + 1; y += 1) { rows[y][1] = "."; }
    rows[1][1] = "G";
    if (emeralds) {
      for (var at = 2; at <= steps; at += 1) { if (rng() < 0.45) { rows[at][1] = "E"; count += 1; } }
      if (!count) { rows[between(rng, 2, steps)][1] = "E"; count = 1; }
    }
    return board(rows, 1, steps + 1, 0, { count: count });
  }

  /* A wall with one gap, somewhere along it. The gold block lies behind the gap. */
  function gap(rng) {
    var width = between(rng, 6, 9), rows = grid(width + 2, 6, "#"), hole = between(rng, 1, width);
    for (var x = 1; x <= width; x += 1) { rows[4][x] = "."; rows[2][x] = "."; rows[1][x] = "."; }
    rows[3][hole] = "."; rows[1][hole] = "G";
    return board(rows, 1, 4, 1);
  }

  /* A winding path without side ways, cut into `wall`. Rooms lie on every second square. */
  function path(rng, wall) {
    for (;;) {
      var rows = grid(9, 9, wall), x = 1, y = 7, been = { "1,7": true }, rooms = 1, first = null;
      rows[y][x] = ".";
      for (;;) {
        var ways = shuffled(rng, [0, 1, 2, 3]).filter(function (way) {
          var nx = x + MOVES[way][0] * 2, ny = y + MOVES[way][1] * 2;
          return nx >= 1 && nx <= 7 && ny >= 1 && ny <= 7 && !been[nx + "," + ny];
        });
        if (!ways.length || rooms >= 11) { break; }
        var way = ways[0];
        if (first === null) { first = way; }
        rows[y + MOVES[way][1]][x + MOVES[way][0]] = ".";
        x += MOVES[way][0] * 2; y += MOVES[way][1] * 2;
        rows[y][x] = "."; been[x + "," + y] = true; rooms += 1;
      }
      if (rooms < 7) { continue; }                       // too short: make another one
      rows[y][x] = "G";
      return board(rows, 1, 7, between(rng, 0, 3));
    }
  }

  /* A maze where every room can be reached, and there is only one way between two rooms. */
  function maze(rng) {
    var rows = grid(9, 9, "#"), been = {}, far = { x: 1, y: 7, steps: 0 };
    (function dig(x, y, steps) {
      been[x + "," + y] = true; rows[y][x] = ".";
      if (steps > far.steps) { far = { x: x, y: y, steps: steps }; }
      shuffled(rng, [0, 1, 2, 3]).forEach(function (way) {
        var nx = x + MOVES[way][0] * 2, ny = y + MOVES[way][1] * 2;
        if (nx < 1 || nx > 7 || ny < 1 || ny > 7 || been[nx + "," + ny]) { return; }
        rows[y + MOVES[way][1]][x + MOVES[way][0]] = ".";
        dig(nx, ny, steps + 2);
      });
    })(1, 7, 0);
    rows[far.y][far.x] = "G";
    return board(rows, 1, 7, 0);
  }

  /* A bigger maze. Some of its walls are not stone but lava in the floor: they look free. */
  function lavaMaze(rng) {
    var rows = grid(11, 11, "#"), been = {}, far = { x: 1, y: 9, steps: 0 }, lava = 0;
    (function dig(x, y, steps) {
      been[x + "," + y] = true; rows[y][x] = ".";
      if (steps > far.steps) { far = { x: x, y: y, steps: steps }; }
      shuffled(rng, [0, 1, 2, 3]).forEach(function (way) {
        var nx = x + MOVES[way][0] * 2, ny = y + MOVES[way][1] * 2;
        if (nx < 1 || nx > 9 || ny < 1 || ny > 9 || been[nx + "," + ny]) { return; }
        rows[y + MOVES[way][1]][x + MOVES[way][0]] = ".";
        dig(nx, ny, steps + 2);
      });
    })(1, 9, 0);
    rows[far.y][far.x] = "G";
    for (var y = 1; y <= 9; y += 1) {
      for (var x = 1; x <= 9; x += 1) { if (rows[y][x] === "#" && rng() < 0.5) { rows[y][x] = "L"; lava += 1; } }
    }
    // Lava right beside the start, so a program that does not look at the floor never gets far.
    [[2, 9], [1, 8]].forEach(function (spot) { if (rows[spot[1]][spot[0]] === "#") { rows[spot[1]][spot[0]] = "L"; } });
    return board(rows, 1, 9, 0);
  }

  /* A meadow with a chicken in it. The chicken runs around while the program runs. */
  function meadow(rng) {
    var rows = grid(9, 9, "#"), x, y;
    for (y = 1; y <= 7; y += 1) { for (x = 1; x <= 7; x += 1) { rows[y][x] = "."; } }
    var px = between(rng, 1, 7), py = between(rng, 5, 7), cx, cy;
    do { cx = between(rng, 1, 7); cy = between(rng, 1, 7); } while (Math.abs(cx - px) + Math.abs(cy - py) < 4);
    return board(rows, px, py, between(rng, 0, 3), { chicken: { x: cx, y: cy }, seed: between(rng, 1, 2000000000) });
  }

  /* A meadow with emeralds lying around. */
  function treasure(rng) {
    var field = meadow(rng), items = [], count = between(rng, 3, 5);
    while (items.length < count) {
      var x = between(rng, 1, 7), y = between(rng, 1, 7);
      var taken = (x === field.start.x && y === field.start.y) || items.some(function (item) { return item.x === x && item.y === y; });
      if (!taken) { items.push({ x: x, y: y, item: "emerald" }); }
    }
    delete field.chicken;
    field.items = items;
    return field;
  }

  /* A meadow, a wall with a locked door, and the gold block behind the door. The key lies in the meadow. */
  function locked(rng) {
    var rows = grid(9, 10, "#"), x, y, door = between(rng, 1, 7);
    for (y = 3; y <= 8; y += 1) { for (x = 1; x <= 7; x += 1) { rows[y][x] = "."; } }
    rows[2][door] = "D"; rows[1][door] = "G";
    var px = between(rng, 1, 7), py = between(rng, 6, 8), kx, ky;
    do { kx = between(rng, 1, 7); ky = between(rng, 3, 8); } while (Math.abs(kx - px) + Math.abs(ky - py) < 3);
    return board(rows, px, py, between(rng, 0, 3), { door: { x: door, y: 2 }, items: [{ x: kx, y: ky, item: "trial_key" }] });
  }

  /* A hallway with water in the floor, in other places every time. */
  function river(rng) {
    var steps = between(rng, 6, 10), rows = grid(3, steps + 3, "#"), water = 0;
    for (var y = 1; y <= steps + 1; y += 1) { rows[y][1] = "."; }
    rows[1][1] = "G";
    for (var at = 2; at <= steps; at += 1) { if (rng() < 0.45) { rows[at][1] = "~"; water += 1; } }
    if (water < 2) { rows[2][1] = "~"; rows[steps][1] = "~"; }
    return board(rows, 1, steps + 1, 0);
  }

  /* A maze with ways that go round in a circle, and an open room in the middle with the gold block.
     A hand on the wall never gets there: the gold block touches no wall. */
  function loops(rng) {
    var made = maze(rng), rows = made.map.map(function (row) { return row.replace("G", ".").split(""); }), x, y;
    for (y = 3; y <= 5; y += 1) { for (x = 3; x <= 5; x += 1) { rows[y][x] = "."; } }
    rows[4][4] = "G";
    var walls = [];
    for (y = 1; y <= 7; y += 1) { for (x = 1; x <= 7; x += 1) { if (rows[y][x] === "#" && (x + y) % 2 === 1) { walls.push([x, y]); } } }
    shuffled(rng, walls).slice(0, 3).forEach(function (wall) { rows[wall[1]][wall[0]] = "."; });
    return board(rows, 1, 7, 0);
  }

  var AHEAD = "mc.block_at(mc.position_ahead(1)).is_air";
  var LEVELS = [
    {
      id: "explore-hallway", title: "How far?", idea: "while and looking ahead",
      text: "The hallway has a different length every time, so you cannot count the squares. Walk while the square ahead is free.",
      hint: AHEAD + " is True when the square ahead is free. Write while and that line with a colon, and under it mc.walk_forward(1). A big number like mc.walk_forward(20) runs into the wall.",
      solution: "while " + AHEAD + ":\n    mc.walk_forward(1)",
      make: function (rng) { return hallway(rng, 3, 9, false); },
    },
    {
      id: "explore-gap", title: "The gap in the wall", idea: "looking to the side, and not",
      text: "The wall on your left has one gap, in a different place every time. Walk along the wall until the gap is beside you. " +
        "The gold block lies 3 squares behind the gap.",
      hint: "mc.position_ahead(0, right=-1) is the square on your left. Walk while it is not free: while not mc.block_at(...).is_air: " +
        "Then turn left and walk 3. Your program must end on the gold block.",
      solution: "while not mc.block_at(mc.position_ahead(0, right=-1)).is_air:\n    mc.walk_forward(1)\nmc.turn_left()\nmc.walk_forward(3)",
      make: gap,
    },
    {
      id: "explore-path", title: "Follow the path", idea: "if, elif and else",
      text: "The path winds left and right, and it is new every time. If the square ahead is free, walk. If not, turn to the side that is free.",
      hint: "Use while True: and under it three cases. if the square ahead is free: walk 1. elif the square on your right, " +
        "mc.position_ahead(0, right=1), is free: turn right. else: turn left. The run stops by itself on the gold block.",
      solution: "while True:\n    if " + AHEAD + ":\n        mc.walk_forward(1)\n" +
        "    elif mc.block_at(mc.position_ahead(0, right=1)).is_air:\n        mc.turn_right()\n    else:\n        mc.turn_left()",
      make: function (rng) { return path(rng, "#"); },
      stop: true,
    },
    {
      id: "explore-maze", title: "The maze", idea: "the right-hand rule",
      text: "A new maze every time. Here is a trick that solves every maze of this kind: keep your right hand on the wall. " +
        "If the square on your right is free, turn right and walk. If not, walk ahead if you can. If not, turn left.",
      hint: "while True: and under it: if the square on your right, mc.position_ahead(0, right=1), is free: turn right and walk 1. " +
        "elif the square ahead is free: walk 1. else: turn left.",
      solution: "while True:\n    if mc.block_at(mc.position_ahead(0, right=1)).is_air:\n        mc.turn_right()\n        mc.walk_forward(1)\n" +
        "    elif " + AHEAD + ":\n        mc.walk_forward(1)\n    else:\n        mc.turn_left()",
      make: maze,
      stop: true,
    },
    {
      id: "explore-emeralds", title: "Count the emeralds", idea: "counting with a variable",
      text: "Some squares of the hallway are emerald blocks. Walk to the gold block and count the emerald blocks you step on. " +
        "At the end, tell the number with mc.chat( ).",
      hint: "Start with `count = 0`. After every step, look at the block under you: mc.block_at(mc.position_ahead(0, up=-1)).name " +
        "If it `== \"emerald_block\"`, add 1 to count. After the loop: mc.chat(count)",
      solution: "count = 0\nwhile " + AHEAD + ":\n    mc.walk_forward(1)\n" +
        "    if mc.block_at(mc.position_ahead(0, up=-1)).name == \"emerald_block\":\n        count = count + 1\nmc.chat(count)",
      make: function (rng) { return hallway(rng, 5, 10, true); },
      say: true,
    },
    {
      id: "explore-lava", title: "Across the lava", idea: "looking at the floor",
      text: "The path leads through lava, and nothing stands in your way: every square looks free. Look at the floor before you step. " +
        "Walk only when the floor ahead is not lava.",
      hint: "The floor ahead is mc.block_at(mc.position_ahead(1, up=-1)). Its `.name` is `\"lava\"` or not. Use the three cases of the path map: " +
        "ahead, then right with mc.position_ahead(0, up=-1, right=1), else turn left.",
      solution: "while True:\n    if mc.block_at(mc.position_ahead(1, up=-1)).name != \"lava\":\n        mc.walk_forward(1)\n" +
        "    elif mc.block_at(mc.position_ahead(0, up=-1, right=1)).name != \"lava\":\n        mc.turn_right()\n    else:\n        mc.turn_left()",
      make: function (rng) { return path(rng, "L"); },
      stop: true,
    },
    {
      id: "explore-lavamaze", title: "The lava maze", idea: "your own function with def",
      text: "A bigger maze, and some of its walls are lava in the floor: they look free. A square is only safe when it is free " +
        "and its floor is not lava. Write that check once as your own function, then use the right-hand rule.",
      hint: "Start with def free(spot): and under it return mc.block_at(spot).is_air and mc.block_at(spot.down()).name != \"lava\" " +
        "Then the maze program, with free(mc.position_ahead(0, right=1)) and free(mc.position_ahead(1)) as the two questions.",
      solution: "def free(spot):\n    return mc.block_at(spot).is_air and mc.block_at(spot.down()).name != \"lava\"\n\n" +
        "while True:\n    if free(mc.position_ahead(0, right=1)):\n        mc.turn_right()\n        mc.walk_forward(1)\n" +
        "    elif free(mc.position_ahead(1)):\n        mc.walk_forward(1)\n    else:\n        mc.turn_left()",
      make: lavaMaze,
      stop: true,
    },
    {
      id: "explore-chicken", title: "Catch the chicken", idea: "asking again and again",
      text: "No gold block here: catch the chicken! It runs away while you walk, so one look is not enough. " +
        "Ask where it is, turn to it, walk 1 step, and then ask again.",
      hint: "`chicken = mc.nearest_entity(\"chicken\")` finds it. mc.look_at(chicken) turns your player to it. Put both and " +
        "mc.walk_forward(1) under while True: so your program asks again after every step. The run stops by itself when you have it.",
      solution: "while True:\n    chicken = mc.nearest_entity(\"chicken\")\n    mc.look_at(chicken)\n    mc.walk_forward(1)",
      make: meadow,
      stop: true, catch: true,
      inserts: [["mc.walk_forward(1)", "walk"], ["while True:", "while True"], ["chicken = mc.nearest_entity(\"chicken\")", "find the chicken"], ["mc.look_at(chicken)", "look at it"]],
    },
    {
      id: "explore-collect", title: "Collect the emeralds", idea: "None: when nothing is left",
      text: "Emeralds lie in the meadow, 3 to 5 of them. Walk over every one to pick it up. When none is left, your program must end.",
      hint: "`emerald = mc.nearest_entity(\"item\")` finds the closest one. When none is left it gives None. " +
        "So: `while emerald != None:` and under it mc.look_at(emerald), mc.walk_forward(1), and then ask again with the first line.",
      solution: "emerald = mc.nearest_entity(\"item\")\nwhile emerald != None:\n    mc.look_at(emerald)\n    mc.walk_forward(1)\n    emerald = mc.nearest_entity(\"item\")",
      make: treasure,
      collect: true,
      inserts: [["mc.walk_forward(1)", "walk"], ["emerald = mc.nearest_entity(\"item\")", "find an emerald"], ["while emerald != None:", "while there is one"], ["mc.look_at(emerald)", "look at it"]],
    },
    {
      id: "explore-key", title: "The key and the door", idea: "one function, used twice",
      text: "The gold block lies behind a locked door. Fetch the key first: walk over it. Then walk to the door, and one step more.",
      hint: "Write def walk_to(spot): with `while mc.position_ahead(0) != spot:` and under it mc.look_at(spot) and mc.walk_forward(1). " +
        "mc.position_ahead(0) is where you stand. Then `walk_to(mc.nearest_entity(\"item\").position)` for the key and " +
        "`walk_to(mc.nearest_block(\"iron_door\").position)` for the door.",
      solution: "def walk_to(spot):\n    while mc.position_ahead(0) != spot:\n        mc.look_at(spot)\n        mc.walk_forward(1)\n\n" +
        "walk_to(mc.nearest_entity(\"item\").position)\nwalk_to(mc.nearest_block(\"iron_door\").position)\nmc.walk_forward(1)",
      make: locked,
      stop: true,
      inserts: [["mc.walk_forward(1)", "walk"], ["def walk_to(spot):", "def walk_to"], ["mc.look_at(spot)", "look at the spot"],
        ["key = mc.nearest_entity(\"item\")", "find the key"], ["door = mc.nearest_block(\"iron_door\")", "find the door"]],
    },
    {
      id: "explore-bridge", title: "Build a bridge", idea: "changing the world",
      text: "Water lies in the hallway, in other places every time. You cannot walk through water. " +
        "Look at the floor ahead: if it is water, put a block there, then walk.",
      hint: "`floor = mc.position_ahead(1, up=-1)` is the floor ahead. If `mc.block_at(floor).name == \"water\"` then " +
        "`mc.create_block(floor, block=\"oak_planks\")`. After that mc.walk_forward(1). All of it under while True:",
      solution: "while True:\n    floor = mc.position_ahead(1, up=-1)\n    if mc.block_at(floor).name == \"water\":\n" +
        "        mc.create_block(floor, block=\"oak_planks\")\n    mc.walk_forward(1)",
      make: river,
      stop: true, build: true,
      inserts: [["mc.walk_forward(1)", "walk"], ["while True:", "while True"], ["floor = mc.position_ahead(1, up=-1)", "the floor ahead"],
        ["if mc.block_at(floor).name == \"water\":", "if it is water"], ["mc.create_block(floor, block=\"oak_planks\")", "put a block"]],
    },
    {
      id: "explore-loops", title: "The maze that goes in circles", idea: "remembering with a list",
      text: "The hardest map. The gold block lies in an open room and touches no wall, so a hand on the wall walks in circles forever. " +
        "Remember every square you have been on in a list, and only walk to squares that are not in it. In a dead end, go back the way you came.",
      hint: "Keep two lists: seen, with every square you were on, and way, with the squares that lead back. Look to all four sides with " +
        "for side in range(4): if the square ahead is free and `ahead not in seen`, put where you stand into way with `way.append(mc.position_ahead(0))`, " +
        "walk, put ahead into seen and break. If no side was new, go back: `mc.look_at(way.pop())` and walk 1.",
      solution: "seen = [mc.position_ahead(0)]\nway = []\nwhile True:\n    moved = False\n    for side in range(4):\n        ahead = mc.position_ahead(1)\n" +
        "        if mc.block_at(ahead).is_air and ahead not in seen:\n            way.append(mc.position_ahead(0))\n            mc.walk_forward(1)\n" +
        "            seen.append(ahead)\n            moved = True\n            break\n        mc.turn_right()\n" +
        "    if not moved:\n        mc.look_at(way.pop())\n        mc.walk_forward(1)",
      make: loops,
      stop: true,
    },
  ];
  /* stop: the run ends by itself on the gold block, so the program may be a while True loop.
     On the other maps the program has to end on the gold block, not walk on into the wall. */
  LEVELS.forEach(function (level) { level.explore = true; level.runs = 3; });

  function tile(map, x, y) {
    var row = map[y];
    return row && x >= 0 && x < row.length ? row[x] : "";
  }

  /* The name of the block of one kind of square. up = 0 is where the player's feet are. */
  function nameOf(kind, up) {
    if (kind === "" || kind === "#") { return up <= 1 ? "stone" : "air"; }
    if (kind === "D" || kind === "O") { return up < 0 ? "stone" : up <= 1 ? "iron_door" : "air"; }
    if (up >= 0) { return "air"; }
    return up === -1 ? FLOORS[kind] : "stone";
  }
  function blockName(map, x, y, up) { return nameOf(tile(map, x, y), up); }
  function copy(thing) { return { x: thing.x, y: thing.y, item: thing.item }; }

  /* Run a program on a map. `run` is the playground's run(text, host). The answer lists
     every step and turn, and how it ended:
     "gold" (solved), "bump", "lava", "end" (over, but not there), "chat" (there, wrong number), "problem". */
  function simulate(run, level, made, text) {
    var map = made.map.map(function (row) { return row.split(""); });
    var player = { x: made.start.x, y: made.start.y, direction: made.start.direction };
    var actions = [], outcome = null, tools = null;
    var items = (made.items || []).map(copy), open = false, built = [];
    // The chicken: it moves after every second step of the player, mostly away from the player.
    var critter = made.chicken ? { x: made.chicken.x, y: made.chicken.y } : null, flee = random(made.seed || 1), stepped = 0;
    function chickenMoves() {
      var away = Math.abs(critter.x - player.x) + Math.abs(critter.y - player.y);
      var free = MOVES.map(function (way) { return { x: critter.x + way[0], y: critter.y + way[1] }; }).filter(function (spot) {
        return tile(map, spot.x, spot.y) === "." && !(spot.x === player.x && spot.y === player.y);
      });
      var farther = free.filter(function (spot) { return Math.abs(spot.x - player.x) + Math.abs(spot.y - player.y) > away; });
      var pick = farther.length && flee() < 0.7 ? farther : free;
      if (pick.length) { critter = pick[Math.floor(flee() * pick.length)]; }
    }
    function stop(how) { outcome = how; throw { walkStop: true }; }
    function variables() {                                // the variables at this moment, for step by step
      var names = {};
      for (var name in host.names || {}) {
        var value = host.names[name];
        if (name.charAt(0) !== "\u0000" && !(value && value.func) && tools) { names[name] = typeof value === "string" ? JSON.stringify(value) : tools.show(value); }
      }
      return names;
    }
    function add(action, line) {
      if (actions.length >= MAX_ACTIONS) { throw new tools.Problem(line, "That is a very long walk. Is there a loop that never ends?"); }
      action.line = line;
      action.names = variables();
      if (critter) { action.chicken = { x: critter.x, y: critter.y }; }
      if (made.items) { action.items = items.map(copy); }
      if (made.door) { action.open = open; }
      if (level.build) { action.built = built.slice(); }
      actions.push(action);
    }
    function far(spot) { return (spot.x - player.x) * (spot.x - player.x) + (spot.y - player.y) * (spot.y - player.y); }
    function nearest(list) {                              // the closest one; of two equally close ones the first
      var best = null;
      list.forEach(function (one) { if (!best || far(one) < far(best)) { best = one; } });
      return best;
    }
    function blockAt(x, y, up) {
      var block = nameOf(tile(map, x, y), up);
      return { isBlock: true, name: block, id: "minecraft:" + block, is_air: block === "air", position: { spot: true, r: x, f: y, u: up } };
    }
    var host = {
      command: function (name, given, line) {
        tools = host.tools;
        var values, way;
        if (name === "walk_forward") {
          values = tools.take(given, ["blocks"], name, line);
          var count = "blocks" in values ? tools.whole(values.blocks, "mc.walk_forward", line) : 1;
          if (count < 0) { throw new tools.Problem(line, "mc.walk_forward needs 0 or more. To go back, turn around first."); }
          for (var walked = 0; walked < count; walked += 1) {
            var x = player.x + MOVES[player.direction][0], y = player.y + MOVES[player.direction][1], kind = tile(map, x, y);
            if (kind === "" || kind === "#" || kind === "~" || kind === "D") {
              add({ bump: kind === "" ? "the edge of the map" : kind === "~" ? "the water" : kind === "D" ? "the locked door" : "a stone block" }, line);
              stop("bump");
            }
            player.x = x; player.y = y;
            if (critter) {
              stepped += 1;
              if (critter.x !== x || critter.y !== y) { if (stepped % 2 === 0) { chickenMoves(); } }
              if (critter.x === x && critter.y === y) { add({ step: true }, line); stop("gold"); }
            }
            items.slice().forEach(function (item) {       // walking over an item picks it up
              if (item.x !== x || item.y !== y) { return; }
              items.splice(items.indexOf(item), 1);
              if (item.item === "trial_key" && made.door) { open = true; map[made.door.y][made.door.x] = "O"; }
            });
            add({ step: true }, line);
            if (kind === "L") { stop("lava"); }
            if (kind === "G" && level.stop) { stop("gold"); }
          }
          return null;
        }
        if (name === "turn_left" || name === "turn_right" || name === "turn_around") {
          values = tools.take(given, name === "turn_around" ? [] : ["degrees"], name, line);
          var degrees = name === "turn_around" ? 180 : "degrees" in values ? tools.whole(values.degrees, "mc." + name, line) : 90;
          if (degrees % 90 !== 0) { throw new tools.Problem(line, "On this map you can only turn by 90 or 180 degrees."); }
          var turn = (name === "turn_left" ? -1 : 1) * degrees / 90;
          player.direction = ((player.direction + turn) % 4 + 4) % 4;
          add({ turn: turn }, line);
          return null;
        }
        if (name === "position_ahead") {
          values = tools.take(given, ["forward", "up", "right"], name, line);
          var ahead = "forward" in values ? tools.whole(values.forward, "mc.position_ahead", line) : 1;
          var up = "up" in values ? tools.whole(values.up, "up", line) : 0, right = "right" in values ? tools.whole(values.right, "right", line) : 0;
          way = MOVES[player.direction]; var side = MOVES[(player.direction + 1) % 4];
          return { spot: true, r: player.x + way[0] * ahead + side[0] * right, f: player.y + way[1] * ahead + side[1] * right, u: up };
        }
        if (name === "offset") {
          // Like position_ahead, but from any spot, block or animal: forward, up and right the way you look.
          values = tools.take(given, ["position", "forward", "up", "right"], name, line);
          var start = values.position && (values.position.isEntity || values.position.isBlock) ? values.position.position : values.position;
          if (!start || !start.spot) {
            throw new tools.Problem(line, "mc.offset needs a spot first, like this: mc.offset(mc.position_ahead(1), right=1)");
          }
          var further = "forward" in values ? tools.whole(values.forward, "forward", line) : 0;
          var higher = "up" in values ? tools.whole(values.up, "up", line) : 0, across = "right" in values ? tools.whole(values.right, "right", line) : 0;
          way = MOVES[player.direction]; var beside = MOVES[(player.direction + 1) % 4];
          return { spot: true, r: start.r + way[0] * further + beside[0] * across, f: start.f + way[1] * further + beside[1] * across, u: start.u + higher };
        }
        if (name === "block_at") {
          values = tools.take(given, ["position"], name, line);
          if (!values.position || !values.position.spot) {
            throw new tools.Problem(line, "mc.block_at needs a spot, like this: mc.block_at(mc.position_ahead(1))");
          }
          return blockAt(values.position.r, values.position.f, values.position.u);
        }
        if (name === "nearest_entity") {
          values = tools.take(given, ["entity_type", "radius"], name, line);
          var wanted = "entity_type" in values ? values.entity_type : null;
          if (wanted !== null && typeof wanted !== "string") { throw new tools.Problem(line, "mc.nearest_entity needs a name in quotes, like this: mc.nearest_entity(\"chicken\")"); }
          if (wanted !== null) { wanted = wanted.replace(/^minecraft:/, ""); }
          var all = [];
          if (critter && (wanted === null || wanted === "chicken")) { all.push({ x: critter.x, y: critter.y, name: "chicken" }); }
          if (wanted === null || wanted === "item") { items.forEach(function (item) { all.push({ x: item.x, y: item.y, name: "item", item: item.item }); }); }
          var found = nearest(all);
          return found ? { isEntity: true, name: found.name, type: "minecraft:" + found.name, item: found.item || "",
            position: { spot: true, r: found.x, f: found.y, u: 0 } } : null;
        }
        if (name === "nearest_block") {
          values = tools.take(given, ["block_id", "radius"], name, line);
          if (typeof values.block_id !== "string") { throw new tools.Problem(line, "mc.nearest_block needs a block name in quotes, like this: mc.nearest_block(\"gold_block\")"); }
          var block = values.block_id.replace(/^minecraft:/, ""), spots = [];
          map.forEach(function (row, my) {
            row.forEach(function (kind, mx) {
              [0, -1].forEach(function (level) { if (kind !== "#" && nameOf(kind, level) === block) { spots.push({ x: mx, y: my, up: level }); } });
            });
          });
          var close = nearest(spots);
          return close ? blockAt(close.x, close.y, close.up) : null;
        }
        if (name === "look_at") {
          values = tools.take(given, ["x"], name, line);
          var target = values.x && (values.x.isEntity || values.x.isBlock) ? values.x.position : values.x;
          if (!target || !target.spot) {
            throw new tools.Problem(line, target === null && "x" in values
              ? "mc.look_at got None: nothing was found. " + (level.collect ? "No item is left. End the loop when mc.nearest_entity gives None."
                : critter ? "On this map lives a \"chicken\"." : "Is the name right?")
              : "mc.look_at needs an animal, a block or a spot, like this: mc.look_at(chicken)");
          }
          var dx = target.r - player.x, dy = target.f - player.y, facing = player.direction;
          if (dx || dy) { facing = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0); }
          var quarter = ((facing - player.direction) % 4 + 4) % 4;
          player.direction = facing;
          add({ turn: quarter === 3 ? -1 : quarter, look: true }, line);
          return null;
        }
        if ((name === "create_block" || name === "place_block") && level.build) {
          values = tools.take(given, ["spot", "block", "replace"], name, line);
          if (!values.spot || !values.spot.spot) { throw new tools.Problem(line, "mc." + name + " needs a spot, like this: mc." + name + "(mc.position_ahead(1, up=-1), block=\"oak_planks\")"); }
          var into = tile(map, values.spot.r, values.spot.f);
          if (values.spot.u !== -1) { throw new tools.Problem(line, "On this map blocks go into the floor. The floor ahead is mc.position_ahead(1, up=-1)."); }
          if (into === "~") { map[values.spot.f][values.spot.r] = "P"; built.push(values.spot.r + "," + values.spot.f); }
          else if (into !== "." && into !== "P") { throw new tools.Problem(line, "No block can go there. Put blocks where the water is."); }
          add({ place: true }, line);
          return null;
        }
        if (name === "chat") {
          var words = given.list.map(tools.show).join(" ");
          tools.say(words);
          add({ say: words }, line);
          return null;
        }
        throw new tools.Problem(line, "On this map I know mc.walk_forward, mc.turn_left, mc.turn_right, mc.turn_around, mc.position_ahead, mc.offset, mc.block_at, " +
          "mc.nearest_entity, mc.nearest_block, mc.look_at" + (level.build ? ", mc.create_block" : "") + " and mc.chat, not mc." + name + ".");
      },
    };
    var result = run(text, host), said = result.said || [];
    if (result.problem) { outcome = "problem"; }
    if (!outcome) {
      if (level.collect) { outcome = items.length ? "end" : "gold"; }
      else if (level.catch || tile(map, player.x, player.y) !== "G") { outcome = "end"; }
      else if (level.say && said[said.length - 1] !== String(made.count)) { outcome = "chat"; }
      else { outcome = "gold"; }
    }
    return { names: variables(), actions: actions, outcome: outcome, problem: result.problem, said: said, player: player, left: items.length };
  }

  var api = {
    LEVELS: LEVELS,
    make: function (level, seed) { return level.make(random(seed)); },
    simulate: simulate,
    /* Try a program on many maps. Gives back the first map it does not solve, or null. */
    failing: function (run, level, text, count) {
      for (var seed = 1; seed <= count; seed += 1) {
        var made = level.make(random(seed * 7919));
        if (simulate(run, level, made, text).outcome !== "gold") { return made; }
      }
      return null;
    },
    blockName: blockName,
  };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; }
  if (typeof window !== "undefined") { window.WALK_EXPLORER = api; }
})();
