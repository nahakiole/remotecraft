/* The playground: type a Python program and see at once which blocks it
   places. A small Python lives in this file (variables, maths, if, for,
   while, lists) together with a pretend Minecraft that remembers the blocks.
   Nothing is sent anywhere and no game is needed. */
(function () {
  "use strict";

  /* ---------------------------------------------------------------- */
  /* A small Python                                                   */
  /* ---------------------------------------------------------------- */
  /* kind: true (or "indent") for an indentation mistake, "colon" for a colon in the wrong place or missing. */
  function Problem(line, text, kind) { this.line = line; this.text = text; this.indent = kind === true || kind === "indent"; this.colon = kind === "colon"; }
  function Jump(kind) { this.kind = kind; }             // break and continue
  function Return(value) { this.value = value; }        // return, on its way out of a function

  var MAX_STEPS = 20000, MAX_BLOCKS = 4000, MAX_SAID = 40;
  var COMMANDS = "position_ahead, offset, place_block, create_block, remove_block, build, create_blocks, remove_blocks, fill, clear_area, " +
    "replace_blocks, the shapes box, line, sphere, dome, circle, cylinder and pyramid, walk_forward, walk_back, turn_left, turn_right, turn_around and chat";
  /* Top colour of every block the playground can draw. */
  var BLOCKS = {
    stone: "#a9a9a9", cobblestone: "#8a8a8a", dirt: "#8d6748", grass_block: "#6fae4e", sand: "#e3d6a2",
    oak_planks: "#d0aa6c", oak_log: "#7a5a34", bricks: "#a8553f", glass: "rgba(200,236,250,.6)",
    gold_block: "#f9da55", diamond_block: "#6fe3dc", iron_block: "#dedede", obsidian: "#2a2238", snow_block: "#f4f8f8",
    white_wool: "#ececec", red_wool: "#c0392b", orange_wool: "#f08a1d", yellow_wool: "#f5cf2e", lime_wool: "#7ac62a",
    green_wool: "#4f7a22", blue_wool: "#3558c9", light_blue_wool: "#56b6e6", purple_wool: "#8e3fc4", pink_wool: "#f08fb0",
    black_wool: "#1f1f24", stone_bricks: "#7d7d7d", mossy_cobblestone: "#6f8a5c", birch_planks: "#d9c98c", spruce_planks: "#7a5a34",
    birch_log: "#dcd9cf", oak_leaves: "rgba(72,140,52,.88)", clay: "#a4a8b8", terracotta: "#9a5a44", netherrack: "#7a2f2f",
    quartz_block: "#efebe4", emerald_block: "#3fd06c", redstone_block: "#b51d0f", lapis_block: "#27469c", glowstone: "#f0c060",
    ice: "rgba(150,190,255,.7)", water: "rgba(52,100,220,.6)", lava: "#f06a12", tnt: "#d03a2a", pumpkin: "#e08a1c", melon: "#7ba82a",
    hay_block: "#d4b21c", bookshelf: "#a07a45", crafting_table: "#b5894f"
  };
  /* Things that are not a whole cube: each part is [right, forward, up, wide, deep, tall, colour],
     measured inside the block's square while the player looks forward. Doors, panes, fences and
     the like turn with the player, as in the game. */
  var SHAPES = {
    oak_door: [[0, 0.4, 0, 1, 0.2, 1, "#b08a50"], [0, 0.4, 1, 1, 0.2, 1, "#b08a50"], [0.2, 0.38, 1.25, 0.6, 0.24, 0.5, "rgba(200,236,250,.75)"]],
    iron_door: [[0, 0.4, 0, 1, 0.2, 1, "#d6d6d6"], [0, 0.4, 1, 1, 0.2, 1, "#d6d6d6"], [0.2, 0.38, 1.25, 0.6, 0.24, 0.5, "rgba(200,236,250,.75)"]],
    torch: [[0.43, 0.43, 0, 0.14, 0.14, 0.55, "#8a6234"], [0.41, 0.41, 0.55, 0.18, 0.18, 0.16, "#ffd23c"]],
    lantern: [[0.33, 0.33, 0, 0.34, 0.34, 0.4, "#ffc94a"], [0.4, 0.4, 0.4, 0.2, 0.2, 0.1, "#4a4a52"]],
    oak_fence: [[0.38, 0.38, 0, 0.24, 0.24, 1, "#b08a50"], [0, 0.44, 0.4, 1, 0.12, 0.18, "#b08a50"], [0, 0.44, 0.75, 1, 0.12, 0.18, "#b08a50"]],
    glass_pane: [[0, 0.44, 0, 1, 0.12, 1, "rgba(200,236,250,.6)"]],
    iron_bars: [[0, 0.45, 0, 1, 0.1, 1, "rgba(120,120,128,.8)"]],
    ladder: [[0, 0.88, 0, 1, 0.12, 1, "#a07a45"]],
    oak_slab: [[0, 0, 0, 1, 1, 0.5, "#d0aa6c"]],
    stone_slab: [[0, 0, 0, 1, 1, 0.5, "#a9a9a9"]],
    red_carpet: [[0, 0, 0, 1, 1, 0.07, "#c0392b"]],
    white_carpet: [[0, 0, 0, 1, 1, 0.07, "#ececec"]],
    chest: [[0.07, 0.07, 0, 0.86, 0.86, 0.6, "#a8742c"], [0.07, 0.07, 0.6, 0.86, 0.86, 0.26, "#8c5e20"], [0.44, 0.02, 0.5, 0.12, 0.06, 0.2, "#d9d9d9"]],
    red_bed: [[0, 0, 0, 1, 1, 0.2, "#8a6234"], [0, 0, 0.2, 1, 0.7, 0.3, "#c0392b"], [0, 0.7, 0.2, 1, 0.3, 0.34, "#f4f4f4"]],
    poppy: [[0.46, 0.46, 0, 0.08, 0.08, 0.4, "#4f8a2c"], [0.36, 0.36, 0.4, 0.28, 0.28, 0.16, "#d32f2f"]],
    dandelion: [[0.46, 0.46, 0, 0.08, 0.08, 0.35, "#4f8a2c"], [0.38, 0.38, 0.35, 0.24, 0.24, 0.14, "#fdd835"]],
    oak_sapling: [[0.46, 0.46, 0, 0.08, 0.08, 0.35, "#7a5a34"], [0.28, 0.28, 0.35, 0.44, 0.44, 0.4, "#4c9a38"]],
    cactus: [[0.1, 0.1, 0, 0.8, 0.8, 1, "#4f8f2f"]],
    cake: [[0.08, 0.08, 0, 0.84, 0.84, 0.35, "#b5651d"], [0.08, 0.08, 0.35, 0.84, 0.84, 0.12, "#fafafa"]]
  };
  function known(block) { return block in BLOCKS || block in SHAPES; }

  function tokens(text, line) {
    var list = [], pattern = /\s+|(\d+\.\d+|\d+)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|([A-Za-z_]\w*)|(==|!=|<=|>=|\/\/|\*\*|[-+*\/%<>()\[\],.=:])|(.)/g, found;
    while ((found = pattern.exec(text)) !== null) {
      if (found[1] !== undefined) { list.push({ kind: "number", value: Number(found[1]) }); }
      else if (found[2] !== undefined) { list.push({ kind: "text", value: found[2].slice(1, -1).replace(/\\n/g, "\n").replace(/\\(.)/g, "$1") }); }
      else if (found[3] !== undefined) { list.push({ kind: "name", value: found[3] }); }
      else if (found[4] !== undefined) { list.push({ kind: "sign", value: found[4] }); }
      else if (found[5] !== undefined) {
        if (found[5] === '"' || found[5] === "'") { throw new Problem(line, "A text is not closed. It needs a quote at both ends, \"like this\"."); }
        throw new Problem(line, "I cannot read the sign " + found[5] + " here.");
      }
    }
    return list;
  }

  function show(value) {                                 // as print shows it
    if (value === null) { return "None"; }
    if (value === true) { return "True"; }
    if (value === false) { return "False"; }
    if (Array.isArray(value)) {
      var inner = value.map(function (one) { return typeof one === "string" ? "'" + one + "'" : show(one); }).join(", ");
      return value.tuple ? "(" + inner + (value.length === 1 ? "," : "") + ")" : "[" + inner + "]";
    }
    if (value && value.spot) { return "spot(right=" + value.r + ", forward=" + value.f + ", up=" + value.u + ")"; }
    if (value && value.isBlock) { return value.name; }
    if (value && value.isEntity) { return value.name; }
    if (value && value.func) { return "<function " + value.name + ">"; }
    return String(value);
  }
  function kind(value) {
    if (value === null) { return "None"; }
    if (typeof value === "boolean") { return "True or False"; }
    if (typeof value === "number") { return "a number"; }
    if (typeof value === "string") { return "a text"; }
    if (Array.isArray(value)) { return "a list"; }
    if (value && value.isBlock) { return "a block"; }
    if (value && value.isEntity) { return "an animal"; }
    if (value && value.func) { return "a function"; }
    return "a spot";
  }
  function truthy(value) {
    return !(value === null || value === false || value === 0 || value === "" || (Array.isArray(value) && !value.length));
  }

  /* Work out the value of what is written in `list`, starting at `at`. */
  function Reader(list, line, world, names) {
    var at = 0;
    function peek(sign) { return at < list.length && list[at].kind === "sign" && list[at].value === sign; }
    function word(name) { return at < list.length && list[at].kind === "name" && list[at].value === name; }
    function need(sign, why) { if (!peek(sign)) { throw new Problem(line, why); } at += 1; }
    function numberOf(value, what) {
      if (typeof value === "boolean") { return value ? 1 : 0; }
      if (typeof value !== "number") { throw new Problem(line, what + " needs a number, but it got " + kind(value) + "."); }
      return value;
    }

    function callArguments() {                           // after the opening bracket
      var given = { list: [], named: {} };
      while (!peek(")")) {
        if (at >= list.length) { throw new Problem(line, "A closing bracket ) is missing."); }
        if (list[at].kind === "name" && at + 1 < list.length && list[at + 1].kind === "sign" && list[at + 1].value === "=") {
          var name = list[at].value; at += 2;
          given.named[name] = or();
        } else {
          if (Object.keys(given.named).length) { throw new Problem(line, "Values with a name, like up=1, come last in the brackets."); }
          given.list.push(or());
        }
        if (peek(",")) { at += 1; } else if (!peek(")")) { throw new Problem(line, "A comma or a closing bracket ) is missing."); }
      }
      at += 1;
      return given;
    }

    function builtin(name, given) {
      var values = given.list;
      function count(low, high) {
        if (values.length < low || values.length > high || Object.keys(given.named).length) {
          throw new Problem(line, name + " needs " + (low === high ? low : low + " to " + high) + " value" + (high === 1 ? "" : "s") + " in its brackets.");
        }
      }
      if (name === "range") {
        count(1, 3);
        var numbers = values.map(function (value) {
          value = numberOf(value, "range");
          if (!Number.isInteger(value)) { throw new Problem(line, "range needs whole numbers."); }
          return value;
        });
        var from = numbers.length > 1 ? numbers[0] : 0, to = numbers.length > 1 ? numbers[1] : numbers[0], step = numbers.length > 2 ? numbers[2] : 1;
        if (step === 0) { throw new Problem(line, "The third number of range cannot be 0."); }
        var result = [];
        for (var value = from; step > 0 ? value < to : value > to; value += step) {
          if (result.length > MAX_STEPS) { throw new Problem(line, "This range is far too long for the playground."); }
          result.push(value);
        }
        return result;
      }
      if (name === "len") {
        count(1, 1);
        if (typeof values[0] !== "string" && !Array.isArray(values[0])) { throw new Problem(line, "len counts the things in a text or a list, not in " + kind(values[0]) + "."); }
        return values[0].length;
      }
      if (name === "int") {
        count(1, 1);
        if (typeof values[0] === "string") {
          if (!/^\s*-?\d+\s*$/.test(values[0])) { throw new Problem(line, "int cannot turn the text \"" + values[0] + "\" into a number."); }
          return Number(values[0]);
        }
        return Math.trunc(numberOf(values[0], "int"));
      }
      if (name === "str") { count(1, 1); return show(values[0]); }
      if (name === "abs") { count(1, 1); return Math.abs(numberOf(values[0], "abs")); }
      if (name === "min" || name === "max") {
        var many = values.length === 1 && Array.isArray(values[0]) ? values[0] : values;
        if (!many.length) { throw new Problem(line, name + " needs at least one number."); }
        return Math[name].apply(null, many.map(function (value) { return numberOf(value, name); }));
      }
      if (name === "print") { world.say(values.map(show).join(" ")); return null; }
      throw new Problem(line, "I do not know the command " + name + "( ). Commands for your player start with mc.");
    }

    /* Maths with spots, as in the game: spot + (1, 2, 3), spot - other, spot * 2, -spot.
       The three numbers are x, y and z. In the playground x is to the left of the start. */
    function three(value, sign) {                        // x, y, z of a spot or of three numbers, or null
      if (value && value.spot) { return [-value.r, value.u, value.f]; }
      if (Array.isArray(value)) {
        if (value.length !== 3 || !value.every(function (one) { return typeof one === "number"; })) {
          throw new Problem(line, "TypeError: a spot needs three numbers for " + sign + ", like this: spot " + sign + " (1, 0, 0)");
        }
        return value;
      }
      return null;
    }
    function spotFrom(x, y, z) { return { spot: true, r: -x || 0, f: z, u: y }; }
    function atom() {
      var token = list[at++];
      if (token === undefined) { throw new Problem(line, "Something is missing at the end of this line."); }
      if (token.kind === "number" || token.kind === "text") { return token.value; }
      if (token.kind === "sign" && token.value === "(") {
        var inner = or();
        if (peek(",")) {                                  // (1, 2, 3): a tuple, a list that cannot change
          var group = [inner];
          while (peek(",")) { at += 1; if (!peek(")")) { group.push(or()); } }
          need(")", "A closing bracket ) is missing.");
          group.tuple = true;
          return group;
        }
        need(")", "A closing bracket ) is missing.");
        return inner;
      }
      if (token.kind === "sign" && token.value === "[") {
        var things = [];
        while (!peek("]")) {
          if (at >= list.length) { throw new Problem(line, "A closing bracket ] is missing."); }
          things.push(or());
          if (peek(",")) { at += 1; } else if (!peek("]")) { throw new Problem(line, "A comma or a closing bracket ] is missing."); }
        }
        at += 1;
        return things;
      }
      if (token.kind === "name") {
        if (token.value === "True") { return true; }
        if (token.value === "False") { return false; }
        if (token.value === "None") { return null; }
        if (token.value === "mc") {
          need(".", "After mc comes a dot and a command, like mc.create_block(...)");
          var command = list[at++];
          if (!command || command.kind !== "name") { throw new Problem(line, "After mc. comes the name of a command."); }
          need("(", "mc." + command.value + " needs brackets: mc." + command.value + "( )");
          return world.command(command.value, callArguments(), line);
        }
        if (peek("(")) {
          at += 1;
          var given = callArguments();
          if (token.value in names) {                       // your own function, made with def
            if (!names[token.value] || !names[token.value].func) { throw new Problem(line, "TypeError: " + token.value + " is " + kind(names[token.value]) + ", not a function. Only a function has brackets behind its name."); }
            return world.call(names[token.value], given, line);
          }
          return builtin(token.value, given);
        }
        if (!(token.value in names)) {
          throw new Problem(line, "I do not know the name " + token.value + ". Give it a value first, like this: " + token.value + " = 3");
        }
        return names[token.value];
      }
      throw new Problem(line, "I do not understand the sign " + token.value + " here.");
    }
    /* spot.up(2), spot.north(), spot.offset(x=1) and spot.x: the playground's player starts
       looking south, so east is to its left, as in the game. */
    function spotPart(value, name) {
      if (value && value.isBlock) {                      // what mc.block_at( ) gives back
        if (peek("(")) { throw new Problem(line, "." + name + " has no brackets. Write it like this: block." + name); }
        if (name === "is_air" || name === "name" || name === "id" || (name === "position" && value.position)) { return value[name]; }
        throw new Problem(line, "A block has .is_air, .name, .id and .position, not ." + name + ".");
      }
      if (value && value.isEntity) {                     // what mc.nearest_entity( ) gives back
        if (peek("(")) { throw new Problem(line, "." + name + " has no brackets. Write it like this: chicken." + name); }
        if (name === "position" || name === "name" || name === "type" || name === "item") { return value[name]; }
        throw new Problem(line, "An animal or item has .position, .name, .type and .item, not ." + name + ".");
      }
      if (Array.isArray(value) && !value.tuple) {        // list.append(value) and list.pop()
        if (name !== "append" && name !== "pop") { throw new Problem(line, "A list has .append(value) and .pop(), not ." + name + "."); }
        if (!peek("(")) { throw new Problem(line, "." + name + " needs brackets: ." + name + "()"); }
        at += 1;
        var taken = callArguments();
        if (name === "append") {
          if (taken.list.length !== 1) { throw new Problem(line, ".append needs one value in its brackets."); }
          value.push(taken.list[0]);
          return null;
        }
        if (!value.length) { throw new Problem(line, "IndexError: .pop() on an empty list. Nothing is left to take."); }
        if (!taken.list.length) { return value.pop(); }
        var place = taken.list[0] < 0 ? value.length + taken.list[0] : taken.list[0];
        if (!Number.isInteger(place) || place < 0 || place >= value.length) { throw new Problem(line, "IndexError: the list has no place " + show(taken.list[0]) + "."); }
        return value.splice(place, 1)[0];
      }
      if (value === null) { throw new Problem(line, "This is None: nothing was found, so it has no ." + name + "."); }
      if (!value || !value.spot) { throw new Problem(line, "Only a spot has ." + name + ". Make a spot with mc.position_ahead(2) first."); }
      if (!peek("(")) {
        if (name === "x") { return -value.r; }
        if (name === "y") { return value.u; }
        if (name === "z") { return value.f; }
        if (name === "length") { return Math.sqrt(value.r * value.r + value.f * value.f + value.u * value.u); }
        if (name === "block") { return spotFrom(Math.floor(-value.r), Math.floor(value.u), Math.floor(value.f)); }
        throw new Problem(line, "A spot has .x, .y, .z, .length and .block, and commands like .up(1). I do not know ." + name + " without brackets.");
      }
      at += 1;
      var given = callArguments(), moves = { up: [0, 0, 1], down: [0, 0, -1], south: [0, 1, 0], north: [0, -1, 0], west: [1, 0, 0], east: [-1, 0, 0] };
      function steps(amount, what) {
        amount = numberOf(amount, what);
        if (!Number.isInteger(amount)) { throw new Problem(line, what + " needs a whole number."); }
        return amount;
      }
      if (name in moves) {
        var keys = Object.keys(given.named);
        if (given.list.length > 1 || keys.length > 1 || (keys.length && (keys[0] !== "blocks" || given.list.length))) {
          throw new Problem(line, "." + name + "( ) takes one number: how many blocks.");
        }
        var far = steps(given.list.length ? given.list[0] : keys.length ? given.named.blocks : 1, "." + name + "( )");
        return { spot: true, r: value.r + moves[name][0] * far, f: value.f + moves[name][1] * far, u: value.u + moves[name][2] * far };
      }
      if (name === "offset") {
        var by = { x: 0, y: 0, z: 0 };
        if (given.list.length > 3) { throw new Problem(line, ".offset( ) takes x, y and z."); }
        given.list.forEach(function (amount, index) { by["xyz".charAt(index)] = steps(amount, ".offset( )"); });
        Object.keys(given.named).forEach(function (key) {
          if (!(key in by)) { throw new Problem(line, ".offset( ) knows x, y and z, not " + key + "."); }
          by[key] = steps(given.named[key], ".offset( )");
        });
        return { spot: true, r: value.r - by.x, f: value.f + by.z, u: value.u + by.y };
      }
      if (name === "distance_to") {
        var goal = given.list.length === 1 && !Object.keys(given.named).length ? three(given.list[0], "distance_to") : null;
        if (!goal) { throw new Problem(line, ".distance_to( ) takes one spot."); }
        return Math.sqrt(Math.pow(goal[0] + value.r, 2) + Math.pow(goal[1] - value.u, 2) + Math.pow(goal[2] - value.f, 2));
      }
      throw new Problem(line, "A spot knows .up, .down, .north, .south, .east, .west, .offset and .distance_to, not ." + name + ".");
    }
    function postfix() {
      var value = atom();
      while (peek("[") || peek(".")) {
        if (peek(".")) {
          at += 1;
          var part = list[at++];
          if (!part || part.kind !== "name") { throw new Problem(line, "After the dot comes a name, like spot.up(1)."); }
          value = spotPart(value, part.value);
          continue;
        }
        at += 1;
        var index = or();
        need("]", "A closing bracket ] is missing.");
        if (value && value.spot) { value = three(value); value.tuple = true; }     // spot[0] is x, spot[1] is y, spot[2] is z
        if (typeof value !== "string" && !Array.isArray(value)) { throw new Problem(line, "Only a list or a text has places like [0]."); }
        index = numberOf(index, "A place in a list");
        if (index < 0) { index += value.length; }
        if (!Number.isInteger(index) || index < 0 || index >= value.length) {
          throw new Problem(line, "IndexError: there are only " + value.length + " things, at [0] to [" + (value.length - 1) + "].");
        }
        value = value[index];
      }
      return value;
    }
    function power() {
      var value = postfix();
      if (peek("**")) { at += 1; value = Math.pow(numberOf(value, "**"), numberOf(unary(), "**")); }
      return value;
    }
    function unary() {
      if (peek("-")) {
        at += 1;
        var turned = unary();
        if (turned && turned.spot) { return spotFrom(turned.r, -turned.u, -turned.f); }
        return -numberOf(turned, "The minus sign");
      }
      if (peek("+")) { at += 1; return numberOf(unary(), "The plus sign"); }
      return power();
    }
    function product() {
      var value = unary();
      while (peek("*") || peek("/") || peek("//") || peek("%")) {
        var sign = list[at++].value, other = unary();
        if (sign === "*" && ((value && value.spot) || (other && other.spot))) {
          var arrow = value && value.spot ? value : other, by = value && value.spot ? other : value;
          if (typeof by !== "number") { throw new Problem(line, "TypeError: a spot can only be multiplied by a number, like this: spot * 2"); }
          value = spotFrom(-arrow.r * by, arrow.u * by, arrow.f * by);
          continue;
        }
        if (sign === "*" && (typeof value === "string" || Array.isArray(value)) !== (typeof other === "string" || Array.isArray(other))) {
          var many = typeof value === "number" ? other : value, times = numberOf(typeof value === "number" ? value : other, "*");
          var copies = typeof many === "string" ? "" : [];
          for (var index = 0; index < times && index < MAX_STEPS; index += 1) { copies = copies.concat(many); }
          value = copies;
          continue;
        }
        value = numberOf(value, sign); other = numberOf(other, sign);
        if (sign !== "*" && other === 0) { throw new Problem(line, "ZeroDivisionError: nobody can divide by 0."); }
        if (sign === "*") { value = value * other; }
        else if (sign === "/") { value = value / other; }
        else if (sign === "//") { value = Math.floor(value / other); }
        else { value = value - other * Math.floor(value / other); }
      }
      return value;
    }
    function sum() {
      var value = product();
      while (peek("+") || peek("-")) {
        var sign = list[at++].value, other = product();
        if ((value && value.spot) || (other && other.spot)) {
          var one = three(value, sign), two = three(other, sign);
          if (!one || !two) { throw new Problem(line, "TypeError: a spot and " + kind(one ? other : value) + " cannot be put together with " + sign + ". Use three numbers: spot " + sign + " (1, 0, 0)"); }
          value = sign === "+" ? spotFrom(one[0] + two[0], one[1] + two[1], one[2] + two[2]) : spotFrom(one[0] - two[0], one[1] - two[1], one[2] - two[2]);
        }
        else if (sign === "+" && typeof value === "string" && typeof other === "string") { value += other; }
        else if (sign === "+" && Array.isArray(value) && Array.isArray(other)) { value = value.concat(other); }
        else if (typeof value === "string" || typeof other === "string") {
          throw new Problem(line, "TypeError: a text and a number cannot be put together with " + sign + ". Use str( ) or int( ) first.");
        } else { value = sign === "+" ? numberOf(value, "+") + numberOf(other, "+") : numberOf(value, "-") - numberOf(other, "-"); }
      }
      return value;
    }
    function same(one, other) {
      if (Array.isArray(one) && Array.isArray(other)) {
        return one.length === other.length && one.every(function (value, index) { return same(value, other[index]); });
      }
      if (one && other && one.spot && other.spot) { return one.r === other.r && one.f === other.f && one.u === other.u; }
      if (one && one.spot && Array.isArray(other)) { return same([-one.r, one.u, one.f], other); }
      if (other && other.spot && Array.isArray(one)) { return same(one, [-other.r, other.u, other.f]); }
      if (typeof one === "boolean") { one = one ? 1 : 0; }
      if (typeof other === "boolean") { other = other ? 1 : 0; }
      return one === other;
    }
    function compare() {
      var value = sum(), result = true, any = false;
      for (;;) {
        var sign = null;
        if (at < list.length && list[at].kind === "sign" && ["==", "!=", "<", ">", "<=", ">="].indexOf(list[at].value) >= 0) { sign = list[at++].value; }
        else if (word("in")) { at += 1; sign = "in"; }
        else if (word("is")) { at += 1; sign = "=="; if (word("not")) { at += 1; sign = "!="; } }      // x is None, x is not None
        else if (word("not") && at + 1 < list.length && list[at + 1].kind === "name" && list[at + 1].value === "in") { at += 2; sign = "not in"; }
        else if (peek("=")) { throw new Problem(line, "To compare two values write two equal signs: =="); }
        if (!sign) { break; }
        var other = sum(), answer;
        if (sign === "==") { answer = same(value, other); }
        else if (sign === "!=") { answer = !same(value, other); }
        else if (sign === "in" || sign === "not in") {
          if (typeof other === "string") {
            if (typeof value !== "string") { throw new Problem(line, "Only a text can be inside a text."); }
            answer = other.indexOf(value) >= 0;
          } else if (Array.isArray(other)) { answer = other.some(function (one) { return same(one, value); }); }
          else { throw new Problem(line, "in looks into a list or a text, not into " + kind(other) + "."); }
          if (sign === "not in") { answer = !answer; }
        } else {
          if (typeof value === "string" && typeof other === "string") { /* texts compare by the alphabet */ }
          else { value = numberOf(value, sign); other = numberOf(other, sign); }
          answer = sign === "<" ? value < other : sign === ">" ? value > other : sign === "<=" ? value <= other : value >= other;
        }
        result = result && answer; any = true; value = other;
      }
      return any ? result : value;
    }
    function not() {
      if (word("not")) { at += 1; return !truthy(not()); }
      return compare();
    }
    function and() {
      var value = not();
      while (word("and")) { at += 1; var other = not(); value = truthy(value) ? other : value; }
      return value;
    }
    function or() {
      var value = and();
      while (word("or")) { at += 1; var other = and(); value = truthy(value) ? value : other; }
      return value;
    }
    /* many: a line like  a, b = 1, 2  or  return x, y  has values with commas and no brackets. */
    this.value = function (many) {
      var result = or();
      if (many && peek(",")) {
        result = [result];
        while (peek(",")) { at += 1; if (at < list.length) { result.push(or()); } }
        result.tuple = true;
      }
      if (at < list.length) {
        var left = list[at];
        throw new Problem(line, left.kind === "sign" && left.value === ":" ? "A colon only stands at the end of a for, while, if, elif or else line."
          : "I do not understand " + (left.kind === "text" ? "the text \"" + left.value + "\"" : String(left.value)) + " here. Is a sign or a comma missing?", left.kind === "sign" && left.value === ":" ? "colon" : false);
      }
      return result;
    };
  }

  var RESERVED = ["mc", "True", "False", "None", "for", "if", "elif", "else", "in", "is", "and", "or", "not", "while", "def", "return", "break", "continue", "pass"];
  /* Turn the typed text into a tree: every line, with the lines indented under it. */
  function parse(text) {
    var root = { body: [], inner: 0 }, stack = [root], opened = null;
    text.split("\n").forEach(function (raw, index) {
      var line = index + 1, code = raw.replace(/\s+$/, "");
      var hash = code.search(/#(?=(?:[^"']|"[^"]*"|'[^']*')*$)/);
      if (hash >= 0) { code = code.slice(0, hash).replace(/\s+$/, ""); }
      if (!code.trim()) { return; }
      if (/^\s*(from\s+[\w.]+\s+import\s+[\w, *]+|import\s+[\w., ]+)$/.test(code)) { return; }
      if (/\t/.test(code)) { throw new Problem(line, "This line has a tab in it. Use spaces to indent."); }
      var indent = code.length - code.replace(/^ +/, "").length, body = code.trim(), top;
      if (opened) {
        if (indent <= opened.indent) { throw new Problem(line, "IndentationError: the line after a colon must be moved in. Put 4 spaces in front of it.", true); }
        opened.inner = indent; stack.push(opened); opened = null;
      } else {
        while (stack.length > 1 && indent < stack[stack.length - 1].inner) { stack.pop(); }
        if (indent !== stack[stack.length - 1].inner) {
          throw new Problem(line, indent > stack[stack.length - 1].inner
            ? "IndentationError: this line is moved in too far. Only lines under a for, while or if line are moved in."
            : "IndentationError: the spaces in front of this line do not match the lines above it.", true);
        }
      }
      top = stack[stack.length - 1];
      var head = /^(for|while|if|elif|else|def|class|try|with)\b(.*)$/.exec(body), node;
      if (head) {
        if (head[1] === "class" || head[1] === "try" || head[1] === "with") {
          throw new Problem(line, "The playground does not know " + head[1] + " yet. It knows variables, if, for, while and def.");
        }
        if (!/:$/.test(body)) { throw new Problem(line, "SyntaxError: a " + head[1] + " line ends with a colon :", "colon"); }
        var rest = head[2].replace(/:$/, "").trim();
        node = { kind: head[1], line: line, body: [], indent: indent };
        if (head[1] === "for") {
          var loop = /^([A-Za-z_]\w*(?:\s*,\s*[A-Za-z_]\w*)*)\s+in\s+(.+)$/.exec(rest);
          if (!loop) { throw new Problem(line, "A for line looks like this: for step in range(3):"); }
          node.names = loop[1].split(/\s*,\s*/); node.name = node.names[0]; node.code = tokens(loop[2], line);
        } else if (head[1] === "def") {
          // def wall(width, height=3):
          var made = /^([A-Za-z_]\w*)\s*\((.*)\)$/.exec(rest);
          if (!made) { throw new Problem(line, "A def line looks like this: def wall(width, height):"); }
          if (RESERVED.indexOf(made[1]) >= 0) { throw new Problem(line, made[1] + " is taken. Pick another name for your function."); }
          node.name = made[1]; node.params = [];
          var parts = [[]], depth = 0;
          tokens(made[2], line).forEach(function (token) {
            if (token.kind === "sign" && (token.value === "(" || token.value === "[")) { depth += 1; }
            if (token.kind === "sign" && (token.value === ")" || token.value === "]")) { depth -= 1; }
            if (token.kind === "sign" && token.value === "," && !depth) { parts.push([]); } else { parts[parts.length - 1].push(token); }
          });
          parts.forEach(function (part, index) {
            if (!part.length && (parts.length === 1 || index === parts.length - 1)) { return; }
            var fine = part.length && part[0].kind === "name" && (part.length === 1 || (part.length > 2 && part[1].kind === "sign" && part[1].value === "="));
            if (!fine || RESERVED.indexOf(part[0].value) >= 0) { throw new Problem(line, "In the brackets of def stand names with commas between them, like this: def wall(width, height=3):"); }
            if (part.length === 1 && node.params.some(function (one) { return one.code; })) { throw new Problem(line, "SyntaxError: a name with a value, like height=3, comes after the names without one."); }
            node.params.push({ name: part[0].value, code: part.length > 1 ? part.slice(2) : null });
          });
        } else if (head[1] === "else") {
          if (rest) { throw new Problem(line, "else has no test. Write only else:"); }
        } else {
          if (!rest) { throw new Problem(line, "After " + head[1] + " comes a test, like: " + head[1] + " x > 3:"); }
          node.code = tokens(rest, line);
        }
        if (head[1] === "elif" || head[1] === "else") {
          var before = top.body[top.body.length - 1];
          if (!before || !(before.kind === "if" || (head[1] === "else" && (before.kind === "for" || before.kind === "while")))) {
            throw new Problem(line, head[1] + " needs an if above it, at the same distance from the left.");
          }
          if (before.kind !== "if") { throw new Problem(line, "The playground only knows else after an if."); }
          if (before.otherwise) { throw new Problem(line, "Nothing can come after else in the same if."); }
          if (head[1] === "elif") { before.branches.push(node); } else { before.otherwise = node; }
        } else {
          if (head[1] === "if") { node.branches = [node]; }
          top.body.push(node);
        }
        if (head[1] === "def") { node.kind = "def"; }
        opened = node;
        return;
      }
      if (/:$/.test(body)) { throw new Problem(line, "SyntaxError: only for, while, if, elif, else and def lines end with a colon.", "colon"); }
      var back = /^return\b\s*(.*)$/.exec(body);
      if (back) { top.body.push({ kind: "return", line: line, code: back[1] ? tokens(back[1], line) : null }); return; }
      // a, b = 1, 2   and   x, y, z = spot
      var several = /^([A-Za-z_]\w*(?:\s*,\s*[A-Za-z_]\w*)+)\s*=(?!=)\s*(.*)$/.exec(body);
      if (several) {
        if (!several[2]) { throw new Problem(line, "A value is missing after the = sign."); }
        var targets = several[1].split(/\s*,\s*/);
        targets.forEach(function (name) { if (RESERVED.indexOf(name) >= 0) { throw new Problem(line, name + " is taken. Pick another name for your variable."); } });
        top.body.push({ kind: "unpack", line: line, names: targets, code: tokens(several[2], line) });
        return;
      }
      if (body === "pass") { return; }
      if (body === "break" || body === "continue") { top.body.push({ kind: body, line: line }); return; }
      var assign = /^([A-Za-z_]\w*)\s*(\+|-|\*|\/\/|\/|%)?=(?!=)\s*(.*)$/.exec(body);
      if (assign) {
        if (!assign[3]) { throw new Problem(line, "A value is missing after the = sign."); }
        if (RESERVED.indexOf(assign[1]) >= 0) {
          throw new Problem(line, assign[1] + " is taken. Pick another name for your variable.");
        }
        top.body.push({ kind: "set", line: line, name: assign[1], sign: assign[2] || "", code: tokens(assign[3], line) });
        return;
      }
      top.body.push({ kind: "do", line: line, code: tokens(body, line) });
    });
    if (opened) { throw new Problem(opened.line, "Nothing is under this line. Add a line below it that is moved in by 4 spaces.", true); }
    return root.body;
  }

  /* The pretend Minecraft: a player and the blocks around it. */
  function World() {
    var FORWARD = [[0, 1], [1, 0], [0, -1], [-1, 0]];    // [right, forward] for each way the player can look
    var world = this;
    this.blocks = {};                                    // "right,forward,up" -> block name
    this.ways = {};                                      // the same spot -> where the player looked while placing it
    this.player = { r: 0, f: 0, way: 0 };
    this.said = [];
    this.say = function (text) { if (world.said.length < MAX_SAID) { world.said.push(String(text)); } };
    this.tools = function () { return { Problem: Problem, take: take, whole: whole, show: show, say: world.say }; };

    function whole(value, what, line) {
      if (typeof value === "boolean") { value = value ? 1 : 0; }
      if (typeof value !== "number") { throw new Problem(line, what + " needs a number, but it got " + kind(value) + "."); }
      if (!Number.isInteger(value)) { throw new Problem(line, what + " needs a whole number, not " + value + "."); }
      return value;
    }
    function take(given, order, name, line) {            // values by place or by name
      var result = {};
      if (given.list.length > order.length) { throw new Problem(line, "mc." + name + " has too many values in its brackets."); }
      given.list.forEach(function (value, index) { result[order[index]] = value; });
      Object.keys(given.named).forEach(function (key) {
        if (order.indexOf(key) < 0) { throw new Problem(line, "mc." + name + " has nothing called " + key + ". It knows: " + order.join(", ") + "."); }
        if (key in result) { throw new Problem(line, "mc." + name + " got " + key + " twice."); }
        result[key] = given.named[key];
      });
      return result;
    }
    function spotOf(value, name, line) {
      if (Array.isArray(value) && value.some(function (one) { return (one && one.spot) || Array.isArray(one); })) {
        // mc.create_block(mc.sphere(center, 4)): many spots where one is needed.
        var many = { create_block: 'mc.create_blocks(spots, "stone")', remove_block: "mc.remove_blocks(spots)", place_block: 'mc.build(spots, block="stone")' }[name];
        throw new Problem(line, "mc." + name + " needs one spot, but this is a list of " + value.length + " spots. " +
          (many ? "For many blocks at once use " + many + "." : "Take one spot out of the list, like this: spots[0]"));
      }
      var numbers = fromNumbers(value);
      if (numbers) { return numbers; }
      if (!value || !value.spot) {
        throw new Problem(line, "mc." + name + " needs a spot first. Make one with mc.position_ahead(2) and put it in the brackets.");
      }
      return value;
    }
    /* Three numbers are a spot too, as in the game: (x, y, z). The playground's player
       starts at (0, 0, 0) and looks along z, so x is to its left. */
    function fromNumbers(value) {
      if (!Array.isArray(value) || value.length !== 3 || !value.every(function (one) { return typeof one === "number"; })) { return null; }
      return { spot: true, r: -Math.floor(value[0]) || 0, f: Math.floor(value[2]), u: Math.floor(value[1]) };
    }
    function put(spot, block, line) {
      var key = spot.r + "," + spot.f + "," + spot.u;
      if (block === "air") { delete world.blocks[key]; delete world.ways[key]; return; }
      if (typeof block !== "string") { throw new Problem(line, "The block is a text in quotes, like block=\"stone\"."); }
      block = block.replace(/^minecraft:/, "");
      if (!known(block)) {
        throw new Problem(line, "The playground has no block called \"" + block + "\". Try stone, oak_planks, bricks, glass, red_wool, oak_door, torch or chest. The whole list is under \"Good to know\".");
      }
      if (spot.r === world.player.r && spot.f === world.player.f && (spot.u === 0 || spot.u === 1)) {
        throw new Problem(line, "Your player stands on that spot. A block cannot go where your player is.");
      }
      if (!(key in world.blocks) && Object.keys(world.blocks).length >= MAX_BLOCKS) {
        throw new Problem(line, "That is more than " + MAX_BLOCKS + " blocks. The playground stops here.");
      }
      world.blocks[key] = block;
      world.ways[key] = world.player.way;
    }
    function blockName(block, line) {
      if (typeof block !== "string") { throw new Problem(line, "The block is a text in quotes, like \"stone\"."); }
      block = block.replace(/^minecraft:/, "");
      if (block !== "air" && !known(block)) {
        throw new Problem(line, "The playground has no block called \"" + block + "\". Try stone, oak_planks, bricks, glass, red_wool, oak_door, torch or chest. The whole list is under \"Good to know\".");
      }
      return block;
    }
    /* The blocks replace_blocks swaps out: one name, a name with * in it ("*_log"), or a list of names. */
    function oldBlocks(blocks, line) {
      var names = Array.isArray(blocks) ? blocks : [blocks];
      if (!names.length) { throw new Problem(line, "Name at least one block to replace, like \"grass_block\" or \"*_log\"."); }
      var tests = names.map(function (block) {
        if (typeof block !== "string" || !/[*?]/.test(block)) {
          var exact = blockName(block, line);
          return function (name) { return name === exact; };
        }
        var plain = block.replace(/^minecraft:/, "").toLowerCase();
        var pattern = new RegExp("^" + plain.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".") + "$");
        if (!Object.keys(BLOCKS).concat(Object.keys(SHAPES)).some(function (name) { return pattern.test(name); })) {
          throw new Problem(line, "No block in the playground matches \"" + block + "\". Try \"*_log\", \"*_planks\" or \"*_wool\".");
        }
        return function (name) { return pattern.test(name); };
      });
      return function (name) { return name !== undefined && tests.some(function (test) { return test(name); }); };
    }
    /* Many blocks at once, like the creative commands: nothing is in the way, not even the player. */
    function putMany(spots, block, keep, line) {
      block = blockName(block, line);
      var seen = {}, count = 0;
      spots.forEach(function (spot) {
        var key = spot.r + "," + spot.f + "," + spot.u;
        if (!seen[key]) { seen[key] = true; count += 1; }
        if (keep && key in world.blocks) { return; }
        if (block === "air") { delete world.blocks[key]; delete world.ways[key]; return; }
        world.blocks[key] = block;
        world.ways[key] = world.player.way;
      });
      if (Object.keys(world.blocks).length > MAX_BLOCKS) {
        throw new Problem(line, "That is more than " + MAX_BLOCKS + " blocks. The playground stops here. Make the shape smaller, or hollow.");
      }
      return count;
    }
    function spotList(value, name, line) {
      if (value && value.spot) { return [value]; }
      if (fromNumbers(value) && value.tuple) { return [fromNumbers(value)]; }
      var spots = Array.isArray(value) ? value.map(function (one) { return one && one.spot ? one : fromNumbers(one); }) : null;
      if (!spots || !spots.every(Boolean)) {
        throw new Problem(line, "mc." + name + " needs a list of spots, for example from mc.box( ) or mc.sphere( ).");
      }
      return spots;
    }
    function truth(value) { return !(value === null || value === false || value === 0 || value === undefined); }
    function make(r, f, u) { return { spot: true, r: r, f: f, u: u }; }
    function boxOf(first, second, hollow, line) {
      var low = [Math.min(first.r, second.r), Math.min(first.f, second.f), Math.min(first.u, second.u)];
      var high = [Math.max(first.r, second.r), Math.max(first.f, second.f), Math.max(first.u, second.u)];
      var size = (high[0] - low[0] + 1) * (high[1] - low[1] + 1) * (high[2] - low[2] + 1), cells = [];
      if (size > 60000) { throw new Problem(line, "That box has " + size + " blocks. It is far too big for the playground."); }
      for (var u = low[2]; u <= high[2]; u += 1) {
        for (var f = low[1]; f <= high[1]; f += 1) {
          for (var r = low[0]; r <= high[0]; r += 1) {
            if (!hollow || r === low[0] || r === high[0] || f === low[1] || f === high[1] || u === low[2] || u === high[2]) { cells.push(make(r, f, u)); }
          }
        }
      }
      return { cells: cells, size: size, low: low, high: high };
    }
    function round(center, radius, hollow, flat, dome, line) {
      if (typeof radius !== "number") { throw new Problem(line, "The radius is a number, like 4."); }
      if (radius < 0) { throw new Problem(line, "The radius must be 0 or more."); }
      if (radius > 30) { throw new Problem(line, "A radius of " + radius + " is far too big for the playground."); }
      var reach = Math.ceil(radius), outer = Math.pow(radius + 0.5, 2), inner = Math.pow(radius - 0.5, 2), cells = [];
      for (var du = flat ? 0 : dome ? 0 : -reach; du <= (flat ? 0 : reach); du += 1) {
        for (var df = -reach; df <= reach; df += 1) {
          for (var dr = -reach; dr <= reach; dr += 1) {
            var distance = dr * dr + du * du + df * df;
            if (distance < outer && (!hollow || distance >= inner)) { cells.push(make(center.r + dr, center.f + df, center.u + du)); }
          }
        }
      }
      return cells;
    }
    function halfEven(value) {                           // rounds like Python: 2.5 -> 2, 3.5 -> 4
      var floor = Math.floor(value), rest = value - floor;
      return rest < 0.5 ? floor : rest > 0.5 ? floor + 1 : floor % 2 === 0 ? floor : floor + 1;
    }
    this.command = function (name, given, line) {
      var player = world.player, values, way;
      if (name === "position_ahead") {
        values = take(given, ["forward", "up", "right"], name, line);
        var ahead = "forward" in values ? whole(values.forward, "mc.position_ahead", line) : 1;
        var up = "up" in values ? whole(values.up, "up", line) : 0, right = "right" in values ? whole(values.right, "right", line) : 0;
        way = FORWARD[player.way]; var side = FORWARD[(player.way + 1) % 4];
        return { spot: true, r: player.r + way[0] * ahead + side[0] * right, f: player.f + way[1] * ahead + side[1] * right, u: up };
      }
      if (name === "offset") {
        values = take(given, ["position", "forward", "up", "right"], name, line);
        var from = spotOf(values.position, name, line);
        var further = "forward" in values ? whole(values.forward, "forward", line) : 0;
        var higher = "up" in values ? whole(values.up, "up", line) : 0, across = "right" in values ? whole(values.right, "right", line) : 0;
        way = FORWARD[player.way]; var beside = FORWARD[(player.way + 1) % 4];
        return make(from.r + way[0] * further + beside[0] * across, from.f + way[1] * further + beside[1] * across, from.u + higher);
      }
      if (name === "box") {
        values = take(given, ["corner", "other_corner", "hollow"], name, line);
        return boxOf(spotOf(values.corner, name, line), spotOf(values.other_corner, name, line), truth(values.hollow), line).cells;
      }
      if (name === "line") {
        values = take(given, ["start", "end"], name, line);
        var a = spotOf(values.start, name, line), b = spotOf(values.end, name, line);
        var length = Math.max(Math.abs(b.r - a.r), Math.abs(b.f - a.f), Math.abs(b.u - a.u)), points = [], had = {};
        if (length > 400) { throw new Problem(line, "That line is far too long for the playground."); }
        for (var step = 0; step <= length; step += 1) {
          var part = length ? step / length : 0;
          var point = length ? make(halfEven(a.r + (b.r - a.r) * step / length), halfEven(a.f + (b.f - a.f) * step / length), halfEven(a.u + (b.u - a.u) * step / length)) : make(a.r, a.f, a.u);
          var id = point.r + "," + point.f + "," + point.u;
          if (!had[id]) { had[id] = true; points.push(point); }
          if (!part && !length) { break; }
        }
        return points;
      }
      if (name === "sphere" || name === "dome" || name === "circle") {
        values = take(given, ["center", "radius", "hollow"], name, line);
        if (!("radius" in values)) { throw new Problem(line, "mc." + name + " needs a radius: how big is it?"); }
        var shell = "hollow" in values ? truth(values.hollow) : name === "dome";
        return round(spotOf(values.center, name, line), values.radius, shell, name === "circle", name === "dome", line);
      }
      if (name === "cylinder") {
        values = take(given, ["center", "radius", "height", "hollow"], name, line);
        if (!("radius" in values) || !("height" in values)) { throw new Problem(line, "mc.cylinder needs a radius and a height."); }
        var base = round(spotOf(values.center, name, line), values.radius, truth(values.hollow), true, false, line), tower = [];
        var levels = Math.max(0, whole(values.height, "The height", line));
        if (levels * base.length > 60000) { throw new Problem(line, "That cylinder is far too big for the playground."); }
        for (var level = 0; level < levels; level += 1) { base.forEach(function (cell) { tower.push(make(cell.r, cell.f, cell.u + level)); }); }
        return tower;
      }
      if (name === "pyramid") {
        values = take(given, ["center", "height", "hollow"], name, line);
        if (!("height" in values)) { throw new Problem(line, "mc.pyramid needs a height."); }
        var tip = spotOf(values.center, name, line), tall = Math.max(0, whole(values.height, "The height", line)), stones = [];
        if (tall > 40) { throw new Problem(line, "A pyramid " + tall + " blocks tall is far too big for the playground."); }
        for (var floor = 0; floor < tall; floor += 1) {
          var half = tall - 1 - floor;
          for (var pf = -half; pf <= half; pf += 1) {
            for (var pr = -half; pr <= half; pr += 1) {
              if (!truth(values.hollow) || Math.max(Math.abs(pr), Math.abs(pf)) === half) { stones.push(make(tip.r + pr, tip.f + pf, tip.u + floor)); }
            }
          }
        }
        return stones;
      }
      if (name === "create_blocks" || name === "build") {
        values = take(given, ["positions", "block", "replace"], name, line);
        var keep = name === "build" ? !truth(values.replace) : "replace" in values && !truth(values.replace);
        var before = Object.keys(world.blocks).length;
        var set = putMany(spotList(values.positions, name, line), "block" in values ? values.block : "stone", keep, line);
        return name === "build" ? Object.keys(world.blocks).length - before : set;
      }
      if (name === "remove_blocks") {
        values = take(given, ["positions"], name, line);
        return putMany(spotList(values.positions, name, line), "air", false, line);
      }
      if (name === "fill" || name === "clear_area") {
        values = take(given, name === "fill" ? ["corner", "other_corner", "block", "hollow", "replace"] : ["corner", "other_corner"], name, line);
        var material = name === "clear_area" ? "air" : "block" in values ? values.block : "stone";
        var keeps = "replace" in values && !truth(values.replace), empty = truth(values.hollow);
        var whole_box = boxOf(spotOf(values.corner, name, line), spotOf(values.other_corner, name, line), false, line);
        blockName(material, line);
        if (empty) {
          putMany(whole_box.cells.filter(function (cell) {
            return [cell.r, cell.f, cell.u].some(function (number, index) { return number === whole_box.low[index] || number === whole_box.high[index]; });
          }), material, keeps, line);
          if (!keeps) {
            putMany(whole_box.cells.filter(function (cell) {
              return [cell.r, cell.f, cell.u].every(function (number, index) { return number !== whole_box.low[index] && number !== whole_box.high[index]; });
            }), "air", false, line);
          }
        } else { putMany(whole_box.cells, material, keeps, line); }
        return whole_box.size;
      }
      if (name === "replace_blocks") {
        values = take(given, ["corner", "other_corner", "old_block", "new_block"], name, line);
        if (!("old_block" in values) || !("new_block" in values)) { throw new Problem(line, "mc.replace_blocks needs two corners, the old block and the new block."); }
        var area = boxOf(spotOf(values.corner, name, line), spotOf(values.other_corner, name, line), false, line);
        var isOld = oldBlocks(values.old_block, line);
        putMany(area.cells.filter(function (cell) { return isOld(world.blocks[cell.r + "," + cell.f + "," + cell.u]); }), values.new_block, false, line);
        return area.size;
      }
      if (name === "place_block" || name === "create_block") {
        values = take(given, name === "create_block" ? ["spot", "block", "replace"] : ["spot", "block"], name, line);
        var where = spotOf(values.spot, name, line);
        // create_block replaces what is there. With replace=False a block that is already there stays.
        if ("replace" in values && !truth(values.replace) && (where.r + "," + where.f + "," + where.u) in world.blocks) { return null; }
        put(where, "block" in values ? values.block : "stone", line);
        return null;
      }
      if (name === "remove_block" || name === "mine_block") {
        values = take(given, ["spot"], name, line);
        put(spotOf(values.spot, name, line), "air", line);
        return null;
      }
      if (name === "walk_forward" || name === "walk_back") {
        values = take(given, ["blocks"], name, line);
        if (!("blocks" in values)) { throw new Problem(line, "mc." + name + " needs a number: how many blocks?"); }
        var far = whole(values.blocks, "mc." + name, line) * (name === "walk_back" ? -1 : 1);
        way = FORWARD[player.way];
        player.r += way[0] * far; player.f += way[1] * far;
        return null;
      }
      if (name === "turn_left" || name === "turn_right" || name === "turn_around") {
        values = take(given, name === "turn_around" ? [] : ["degrees"], name, line);
        var degrees = name === "turn_around" ? 180 : "degrees" in values ? whole(values.degrees, "mc." + name, line) : 90;
        if (degrees % 90 !== 0) { throw new Problem(line, "In the playground your player can only turn by 90, 180 or 270 degrees."); }
        player.way = (((player.way + (name === "turn_left" ? -1 : 1) * degrees / 90) % 4) + 4) % 4;
        return null;
      }
      if (name === "chat") { world.say(given.list.map(show).join(" ")); return null; }
      throw new Problem(line, "The playground does not know mc." + name + ". It knows " + COMMANDS + ".");
    };
  }

  /* Run a program. Returns the world, and the problem that stopped it (or null). */
  /* With a host, the commands of mc go to host.command(name, given, line) instead of the
     playground's own world: Walk to the gold block runs its explorer maps this way. A host
     ends the program early by throwing { walkStop: true }. */
  /* Is this condition true for these variables? "row == 2" for example. A condition
     that cannot be worked out yet (a name that does not exist so far) counts as not true. */
  function holds(text, names) {
    try { return truthy(new Reader(tokens(text, 0), 0, new World(), Object.assign({}, names)).value()); } catch (error) { return false; }
  }

  /* pause, if given, is { at: n }: the run halts before the step after step n. It then
     holds the line that would run next and the variables. pause.count counts the steps. */
  function run(text, host, pause) {
    var world = new World(), steps = 0, problem = null, inWhile = 0;
    if (pause) { pause.count = 0; pause.line = 0; pause.names = null; }
    function stop(line, names) {
      if (!pause) { return; }
      if (pause.count >= pause.at) {
        pause.line = line; pause.names = {};
        Object.keys(names).forEach(function (name) { if (name.charAt(0) !== "\u0000") { pause.names[name] = names[name]; } });
        throw { walkStop: true };
      }
      pause.count += 1;
    }
    if (host) {
      host.tools = world.tools();
      world.command = function (name, given, line) { return host.command(name, given, line); };
    }
    function tick(line) {
      steps += 1;
      if (steps > MAX_STEPS) { throw new Problem(inWhile || line, "This program runs for a very long time. Is there a while loop that never ends?"); }
    }
    function value(node, names, many) { return new Reader(node.code, node.line, world, names).value(many); }
    /* a, b = ...: hand the values on the right to the names on the left. */
    function unpack(targets, values, names, line) {
      if (values && values.spot) { values = [-values.r || 0, values.u, values.f]; }
      if (typeof values === "string") { values = values.split(""); }
      if (!Array.isArray(values)) { throw new Problem(line, "TypeError: " + kind(values) + " cannot be shared out over " + targets.length + " names. On the right must be a list, a spot or values with commas."); }
      if (values.length !== targets.length) {
        throw new Problem(line, "ValueError: there are " + targets.length + " names on the left, but " + values.length + " value" + (values.length === 1 ? "" : "s") + " on the right.");
      }
      targets.forEach(function (name, index) { names[name] = values[index]; });
    }
    /* Call a function made with def. It gets its own variables; it can read the ones outside. */
    var depth = 0;
    world.call = function (made, given, line) {
      var own = Object.create(made.outer), filled = {};
      if (given.list.length > made.params.length) {
        throw new Problem(line, "TypeError: " + made.name + "( ) takes " + made.params.length + " value" + (made.params.length === 1 ? "" : "s") + ", but " + given.list.length + " were given.");
      }
      given.list.forEach(function (one, index) { own[made.params[index].name] = one; filled[made.params[index].name] = true; });
      Object.keys(given.named).forEach(function (name) {
        if (!made.params.some(function (one) { return one.name === name; })) { throw new Problem(line, "TypeError: " + made.name + "( ) has no value called " + name + "."); }
        if (filled[name]) { throw new Problem(line, "TypeError: " + made.name + "( ) got " + name + " twice."); }
        own[name] = given.named[name]; filled[name] = true;
      });
      made.params.forEach(function (one) {
        if (filled[one.name]) { return; }
        if (!("preset" in one)) { throw new Problem(line, "TypeError: " + made.name + "( ) needs a value for " + one.name + "."); }
        own[one.name] = one.preset;
      });
      depth += 1;
      if (depth > 80) { throw new Problem(line, "RecursionError: " + made.name + "( ) calls itself again and again without an end."); }
      try { block(made.body, own); } catch (out) {
        if (out instanceof Return) { return out.value; }
        if (out instanceof Jump) { throw new Problem(made.line, out.kind + " only works inside a for or while loop."); }
        throw out;
      } finally { depth -= 1; }
      return null;
    };
    function block(body, names) {
      for (var index = 0; index < body.length; index += 1) {
        var node = body[index];
        tick(node.line);
        if (host) { host.names = names; }                 // a host may want to show the variables
        stop(node.line, names);
        if (node.kind === "do") { value(node, names); }
        else if (node.kind === "unpack") { unpack(node.names, value(node, names, true), names, node.line); }
        else if (node.kind === "return") { throw new Return(node.code ? value(node, names, true) : null); }
        else if (node.kind === "def") {
          names[node.name] = { func: true, name: node.name, line: node.line, body: node.body, outer: names,
            params: node.params.map(function (one) {
              var param = { name: one.name };
              if (one.code) { param.preset = new Reader(one.code, node.line, world, names).value(); }   // worked out once, like Python
              return param;
            }) };
        }
        else if (node.kind === "set") {
          var result = value(node, names, !node.sign);
          if (node.sign) {
            if (!(node.name in names)) { throw new Problem(node.line, "I do not know the name " + node.name + ". Give it a value first, like this: " + node.name + " = 0"); }
            names["\u0000old"] = names[node.name]; names["\u0000new"] = result;
            result = new Reader([{ kind: "name", value: "\u0000old" }, { kind: "sign", value: node.sign }, { kind: "name", value: "\u0000new" }], node.line, world, names).value();
            delete names["\u0000old"]; delete names["\u0000new"];
          }
          names[node.name] = result;
        } else if (node.kind === "if") {
          var taken = null;
          for (var branch = 0; branch < node.branches.length && !taken; branch += 1) {
            if (truthy(value(node.branches[branch], names))) { taken = node.branches[branch]; }
          }
          if (!taken) { taken = node.otherwise; }
          if (taken) { block(taken.body, names); }
        } else if (node.kind === "for") {
          var things = value(node, names);
          if (typeof things === "string") { things = things.split(""); }
          if (!Array.isArray(things)) { throw new Problem(node.line, "A for loop walks through range( ), a list or a text, not through " + kind(things) + "."); }
          for (var place = 0; place < things.length; place += 1) {
            if (node.names.length > 1) { unpack(node.names, things[place], names, node.line); } else { names[node.name] = things[place]; }
            tick(node.line);
            if (place > 0) { stop(node.line, names); }      // every new turn of the loop is a step
            try { block(node.body, names); } catch (jump) {
              if (!(jump instanceof Jump)) { throw jump; }
              if (jump.kind === "break") { break; }
            }
          }
        } else if (node.kind === "while") {
          var outer = inWhile, turns = 0;
          while (truthy(value(node, names))) {
            inWhile = node.line;                         // if the program never ends, this is the line to look at
            tick(node.line);
            if (turns > 0) { stop(node.line, names); }
            turns += 1;
            try { block(node.body, names); } catch (jump) {
              if (!(jump instanceof Jump)) { throw jump; }
              if (jump.kind === "break") { break; }
            }
          }
          inWhile = outer;
        } else { throw new Jump(node.kind); }
      }
    }
    try {
      var top = Object.create(null);                       // no hidden names like "constructor"
      if (pause) { pause.top = top; }
      try { block(parse(text), top); } catch (jump) {
        if (jump instanceof Return) { throw new Problem(0, "return only works inside a function, under a def line."); }
        if (!(jump instanceof Jump)) { throw jump; }
        throw new Problem(0, jump.kind + " only works inside a for or while loop.");
      }
    } catch (error) {
      if (error && error.walkStop) { problem = null; }
      else if (!(error instanceof Problem)) { throw error; }
      else { problem = error; }
    }
    if (pause && !pause.line && pause.top) {
      pause.names = {};
      Object.keys(pause.top).forEach(function (name) { if (name.charAt(0) !== "\u0000") { pause.names[name] = pause.top[name]; } });
    }
    return { blocks: world.blocks, ways: world.ways, player: world.player, said: world.said, problem: problem };
  }

  /* ---------------------------------------------------------------- */
  /* The page                                                         */
  /* ---------------------------------------------------------------- */
  var STORE = "remotecraft-playground-code";
  var START = "from remotecraft.easy import mc\n\n";
  var EXAMPLES = [
    { name: "Wall", code: 'from remotecraft.easy import mc\n\nfor row in range(3):\n    for column in range(5):\n        spot = mc.position_ahead(3, up=row, right=column)\n        mc.create_block(spot, block="stone")' },
    { name: "Stairs", code: 'from remotecraft.easy import mc\n\nfor step in range(6):\n    spot = mc.position_ahead(step + 1, up=step)\n    mc.create_block(spot, block="oak_planks")' },
    { name: "Checkerboard", code: 'from remotecraft.easy import mc\n\nfor row in range(6):\n    for column in range(6):\n        spot = mc.position_ahead(row + 2, right=column - 3)\n        if (row + column) % 2 == 0:\n            mc.create_block(spot, block="white_wool")\n        else:\n            mc.create_block(spot, block="black_wool")' },
    { name: "Pyramid", code: 'from remotecraft.easy import mc\n\nsize = 7\nfor level in range(4):\n    for row in range(level, size - level):\n        for column in range(level, size - level):\n            spot = mc.position_ahead(row + 2, up=level, right=column - 3)\n            mc.create_block(spot, block="sand")' },
    { name: "House", code: 'from remotecraft.easy import mc\n\n# four walls, 3 blocks high\nfor height in range(3):\n    for side in range(5):\n        for wall in [0, 4]:\n            spot = mc.position_ahead(2 + wall, up=height, right=side - 2)\n            mc.create_block(spot, block="bricks")\n            spot = mc.position_ahead(2 + side, up=height, right=wall - 2)\n            mc.create_block(spot, block="bricks")\n\n# the door, with a torch on each side\nmc.remove_block(mc.position_ahead(2, up=1))\nmc.create_block(mc.position_ahead(2), block="oak_door")\nmc.create_block(mc.position_ahead(1, right=-1), block="torch")\nmc.create_block(mc.position_ahead(1, right=1), block="torch")\n\n# the roof\nfor row in range(5):\n    for column in range(5):\n        spot = mc.position_ahead(2 + row, up=3, right=column - 2)\n        mc.create_block(spot, block="oak_planks")' },
    { name: "Shapes", code: 'from remotecraft.easy import mc\n\n# a glass ball with a golden middle\ncenter = mc.position_ahead(8, up=6)\nmc.create_blocks(mc.sphere(center, 5, hollow=True), "glass")\nmc.create_blocks(mc.sphere(center, 2), "gold_block")\n\n# a pyramid and a round tower\nmc.create_blocks(mc.pyramid(mc.position_ahead(6, right=10), 5), "sand")\ntower = mc.position_ahead(6, right=-10)\nmc.create_blocks(mc.cylinder(tower, 3, 6, hollow=True), "stone_bricks")\nmc.create_blocks(mc.dome(tower.up(6), 3), "red_wool")\n\n# a rope from the tower to the ball\nmc.create_blocks(mc.line(tower.up(9), center.up(6)), "oak_fence")' },
    { name: "Walk and build", code: 'from remotecraft.easy import mc\n\ncolours = ["red_wool", "yellow_wool", "lime_wool", "blue_wool"]\nfor side in range(4):\n    for step in range(4):\n        mc.create_block(mc.position_ahead(1, right=-1), block=colours[side])\n        mc.walk_forward(1)\n    mc.turn_right()' }
  ];

  /* Challenges: a build to copy. The solution is run to get the target, so the two always fit. */
  var CHALLENGES = [
    { id: "row", title: "A row", text: "Put 5 stone blocks in a row, 2 blocks in front of you. The middle one is straight ahead.",
      hint: "Use a for loop with range(5). `right=i - 2` goes from -2 to 2.",
      solution: "from remotecraft.easy import mc\n\nfor i in range(5):\n    mc.create_block(mc.position_ahead(2, right=i - 2), block=\"stone\")" },
    { id: "tower", title: "A tower", text: "Build a tower of cobblestone, 4 blocks high, 2 blocks in front of you.",
      hint: "The loop variable is the height: up=height.",
      solution: "from remotecraft.easy import mc\n\nfor height in range(4):\n    mc.create_block(mc.position_ahead(2, up=height), block=\"cobblestone\")" },
    { id: "snowman", title: "A snowman", text: "Build a snowman 3 blocks ahead: two snow_block on top of each other, with a pumpkin on top as its head. Its arms are oak_fence, one on each side of the upper snow_block.",
      hint: "`spot.up(1)` is the spot one block above spot. The arms are at `right=-1` and `right=1`.",
      solution: "from remotecraft.easy import mc\n\nspot = mc.position_ahead(3)\nmc.create_block(spot, block=\"snow_block\")\nmc.create_block(spot.up(1), block=\"snow_block\")\nmc.create_block(spot.up(2), block=\"pumpkin\")\nfor side in [-1, 1]:\n    mc.create_block(mc.position_ahead(3, up=1, right=side), block=\"oak_fence\")" },
    { id: "gate", title: "A gate", text: "Build a gate of quartz_block 3 blocks ahead. It has two pillars, 3 blocks high, one 2 blocks to your left and one 2 blocks to your right. On top, a beam from the left pillar to the right one joins them.",
      hint: "A list in a for loop: `for side in [-2, 2]:`. The beam is one more loop, at `up=3`.",
      solution: "from remotecraft.easy import mc\n\nfor side in [-2, 2]:\n    for height in range(3):\n        mc.create_block(mc.position_ahead(3, up=height, right=side), block=\"quartz_block\")\nfor side in range(-2, 3):\n    mc.create_block(mc.position_ahead(3, up=3, right=side), block=\"quartz_block\")" },
    { id: "wall", title: "A wall", text: "Build a wall of bricks, 4 wide and 3 high. It stands 3 blocks ahead and starts straight in front of you, going to the right.",
      hint: "Two loops inside each other: one for the rows (up), one for the columns (right).",
      solution: "from remotecraft.easy import mc\n\nfor row in range(3):\n    for column in range(4):\n        mc.create_block(mc.position_ahead(3, up=row, right=column), block=\"bricks\")" },
    { id: "floor", title: "A floor", text: "Lay a floor of oak_planks, 5 by 5, from 2 to 6 blocks ahead and from 2 to your left to 2 to your right. In its middle lies a glowstone instead.",
      hint: "mc.fill(corner, other_corner, block) fills everything between two corners. Put the glowstone last, so it replaces the plank.",
      solution: "from remotecraft.easy import mc\n\nmc.fill(mc.position_ahead(2, right=-2), mc.position_ahead(6, right=2), \"oak_planks\")\nmc.create_block(mc.position_ahead(4), block=\"glowstone\")" },
    { id: "stairs", title: "Stairs", text: "Build stairs of oak_planks with 5 steps. The first step is 2 blocks ahead on the ground. Every step is one further and one higher.",
      hint: "One loop is enough: position_ahead(step + 2, up=step).",
      solution: "from remotecraft.easy import mc\n\nfor step in range(5):\n    mc.create_block(mc.position_ahead(step + 2, up=step), block=\"oak_planks\")" },
    { id: "checker", title: "A checkerboard", text: "Lay a floor of 4 by 4 blocks, 2 blocks ahead, 2 to the left and 2 to the right of you. White and black wool take turns. The corner closest to you on the left is white_wool.",
      hint: "`(row + column) % 2 == 0` is True for every second square.",
      solution: "from remotecraft.easy import mc\n\nfor row in range(4):\n    for column in range(4):\n        spot = mc.position_ahead(row + 2, right=column - 2)\n        if (row + column) % 2 == 0:\n            mc.create_block(spot, block=\"white_wool\")\n        else:\n            mc.create_block(spot, block=\"black_wool\")" },
    { id: "pen", title: "A pen", text: "Build a pen of oak_fence around a square from 2 to 6 blocks ahead and from 2 to your left to 2 to your right. The fence runs only along the edge. Leave a gap straight in front of you as the way in. In the middle lies a hay_block.",
      hint: "Go over every spot of the square with two loops. A spot is on the edge when forward is 2 or 6, or right is -2 or 2. The gap is at forward 2, right 0.",
      solution: "from remotecraft.easy import mc\n\nfor forward in range(2, 7):\n    for right in range(-2, 3):\n        on_the_edge = forward == 2 or forward == 6 or right == -2 or right == 2\n        is_the_gap = forward == 2 and right == 0\n        if on_the_edge and not is_the_gap:\n            mc.create_block(mc.position_ahead(forward, right=right), block=\"oak_fence\")\nmc.create_block(mc.position_ahead(4), block=\"hay_block\")" },
    { id: "rainbow", title: "A rainbow", text: "Put 6 wool blocks in a row, 3 blocks ahead, from left to right: red, orange, yellow, lime, blue, purple. The row starts 3 blocks to your left.",
      hint: "Make a list of the names, like `colours = [\"red_wool\", \"orange_wool\", ...]`, and use `colours[i]`.",
      solution: "from remotecraft.easy import mc\n\ncolours = [\"red_wool\", \"orange_wool\", \"yellow_wool\", \"lime_wool\", \"blue_wool\", \"purple_wool\"]\nfor i in range(len(colours)):\n    mc.create_block(mc.position_ahead(3, right=i - 3), block=colours[i])" },
    { id: "flag", title: "A flag", text: "Put up a flag pole of oak_fence, 6 blocks high, 4 blocks ahead. The flag hangs at the top, to the right of the pole: 4 wide and 3 high. Its top row is red_wool, its middle row white_wool and its bottom row red_wool again. The top row is level with the top of the pole.",
      hint: "mc.line(spot, spot.up(5)) is the pole. Make a list of the three colours from the top down, and use `colours[row]` with `up=5 - row`.",
      solution: "from remotecraft.easy import mc\n\npole = mc.position_ahead(4)\nmc.create_blocks(mc.line(pole, pole.up(5)), \"oak_fence\")\ncolours = [\"red_wool\", \"white_wool\", \"red_wool\"]\nfor row in range(3):\n    for column in range(1, 5):\n        mc.create_block(mc.position_ahead(4, up=5 - row, right=column), block=colours[row])" },
    { id: "window", title: "A wall with a window", text: "Build a wall of stone_bricks, 5 wide and 4 high, 3 blocks ahead with its middle straight in front of you. In its middle is a window of glass, 3 wide and 2 high.",
      hint: "Build the whole wall first. Then put glass over the middle: rows 1 and 2, right from -1 to 1.",
      solution: "from remotecraft.easy import mc\n\nfor row in range(4):\n    for column in range(-2, 3):\n        mc.create_block(mc.position_ahead(3, up=row, right=column), block=\"stone_bricks\")\nfor row in range(1, 3):\n    for column in range(-1, 2):\n        mc.create_block(mc.position_ahead(3, up=row, right=column), block=\"glass\")" },
    { id: "pyramid", title: "A pyramid", text: "Build a pyramid of sand, 4 blocks tall. Its tip is above the spot 6 blocks ahead of you.",
      hint: "mc.pyramid(spot, 4) gives all the spots. mc.create_blocks(spots, \"sand\") fills them.",
      solution: "from remotecraft.easy import mc\n\nmc.create_blocks(mc.pyramid(mc.position_ahead(6), 4), \"sand\")" },
    { id: "heart", title: "A heart picture", text: "Draw a heart of red_wool on a wall 5 blocks ahead. Copy it from the goal picture, row by row. The top row is 6 blocks up and the bottom row 1 block up. The middle column is straight ahead.",
      hint: "Write the heart as a list of words, one for each row, from the top: `\".##.##.\"`. Then go over the rows and their letters with two loops and place a block where the letter is \"#\". `picture[row][column]` is one letter.",
      solution: "from remotecraft.easy import mc\n\npicture = [\".##.##.\", \"#######\", \"#######\", \".#####.\", \"..###..\", \"...#...\"]\nfor row in range(len(picture)):\n    for column in range(len(picture[row])):\n        if picture[row][column] == \"#\":\n            mc.create_block(mc.position_ahead(5, up=6 - row, right=column - 3), block=\"red_wool\")" },
    { id: "ball", title: "A glass ball", text: "Build a hollow ball of glass with a radius of 4. Its middle is 7 blocks ahead and 5 blocks up.",
      hint: "mc.sphere(center, 4, hollow=True) gives only the shell.",
      solution: "from remotecraft.easy import mc\n\ncenter = mc.position_ahead(7, up=5)\nmc.create_blocks(mc.sphere(center, 4, hollow=True), \"glass\")" },
    { id: "tree", title: "A tree", text: "Plant a tree 4 blocks ahead: a trunk of oak_log, 4 blocks high, and a ball of oak_leaves with a radius of 2 around the spot 5 blocks up. The trunk goes up into the leaves.",
      hint: "Make the leaves first with mc.sphere, then the trunk, so the trunk is not covered by leaves.",
      solution: "from remotecraft.easy import mc\n\ntrunk = mc.position_ahead(4)\nmc.create_blocks(mc.sphere(trunk.up(5), 2), \"oak_leaves\")\nmc.create_blocks(mc.line(trunk, trunk.up(3)), \"oak_log\")" },
    { id: "house", title: "A house", text: "Build a house: a hollow box of bricks, 5 wide, 5 deep and 5 high, from 2 to 6 blocks ahead, with its middle straight in front of you. In the front wall, straight ahead, is an oak_door. Each side wall has a window of glass in its middle, 2 blocks up. On top sits a pyramid roof of oak_planks, 3 blocks tall.",
      hint: "mc.fill(corner, other_corner, \"bricks\", hollow=True) makes a box with only walls, floor and ceiling. A door is 2 blocks tall: take away the brick above it with mc.remove_block. The roof is mc.pyramid(spot, 3) over the middle.",
      solution: "from remotecraft.easy import mc\n\na = mc.position_ahead(2, right=-2)\nb = mc.position_ahead(6, up=4, right=2)\nmc.fill(a, b, \"bricks\", hollow=True)\nmc.remove_block(mc.position_ahead(2, up=1))\nmc.create_block(mc.position_ahead(2), block=\"oak_door\")\nfor side in [-2, 2]:\n    mc.create_block(mc.position_ahead(4, up=2, right=side), block=\"glass\")\nmc.create_blocks(mc.pyramid(mc.position_ahead(4, up=5), 3), \"oak_planks\")" },
    { id: "well", title: "A well", text: "Build a well. A square of cobblestone, 3 by 3, lies on the ground from 3 to 5 blocks ahead. Its middle is water. On each corner stands an oak_fence, 2 blocks high. On top is a roof of oak_slab, 3 by 3.",
      hint: "mc.fill(a, b, block) fills a box between two corners. `a.up(3)` is the spot 3 blocks above a.",
      solution: "from remotecraft.easy import mc\n\na = mc.position_ahead(3, right=-1)\nb = mc.position_ahead(5, right=1)\nmc.fill(a, b, \"cobblestone\")\nmc.create_block(mc.position_ahead(4), block=\"water\")\nfor forward in [3, 5]:\n    for side in [-1, 1]:\n        for height in [1, 2]:\n            mc.create_block(mc.position_ahead(forward, up=height, right=side), block=\"oak_fence\")\nmc.fill(a.up(3), b.up(3), \"oak_slab\")" },
    { id: "igloo", title: "An igloo", text: "Build an igloo: a hollow dome of snow_block with a radius of 4 around the spot 7 blocks ahead. Cut a doorway, 1 wide and 2 high, through its front wall straight ahead of you. In the middle of the igloo stands a lantern.",
      hint: "mc.dome(center, 4) is the shell of half a ball. mc.clear_area(corner, other_corner) cuts the doorway: from 2 to 5 blocks ahead is enough to get through the wall.",
      solution: "from remotecraft.easy import mc\n\ncenter = mc.position_ahead(7)\nmc.create_blocks(mc.dome(center, 4), \"snow_block\")\nmc.clear_area(mc.position_ahead(2), mc.position_ahead(5, up=1))\nmc.create_block(center, block=\"lantern\")" },
    { id: "fountain", title: "A fountain", text: "Build a fountain around the spot 7 blocks ahead. A round pool of water with a radius of 4 lies on the ground, and its edge is a ring of stone_bricks. In the middle stands a pillar of quartz_block, 3 blocks high, with one block of water on top.",
      hint: "mc.circle(center, 4) is the whole disc. mc.circle(center, 4, hollow=True) is only the ring. Put the water first and the ring over it.",
      solution: "from remotecraft.easy import mc\n\ncenter = mc.position_ahead(7)\nmc.create_blocks(mc.circle(center, 4), \"water\")\nmc.create_blocks(mc.circle(center, 4, hollow=True), \"stone_bricks\")\nmc.create_blocks(mc.line(center, center.up(2)), \"quartz_block\")\nmc.create_block(center.up(3), block=\"water\")" },
    { id: "bridge", title: "A bridge", text: "Build a bridge. Its deck of oak_planks is 3 wide and 9 long, 3 blocks up, from 3 to 11 blocks ahead. On both edges of the deck runs a rail of oak_fence. Under the four corners stand pillars of cobblestone from the ground up to the deck.",
      hint: "Fill the deck with mc.fill. A rail is a line: mc.line(start, end). Each pillar is 3 blocks high.",
      solution: "from remotecraft.easy import mc\n\nmc.fill(mc.position_ahead(3, up=3, right=-1), mc.position_ahead(11, up=3, right=1), \"oak_planks\")\nfor side in [-1, 1]:\n    rail = mc.line(mc.position_ahead(3, up=4, right=side), mc.position_ahead(11, up=4, right=side))\n    mc.create_blocks(rail, \"oak_fence\")\n    for forward in [3, 11]:\n        pillar = mc.position_ahead(forward, right=side)\n        mc.create_blocks(mc.line(pillar, pillar.up(2)), \"cobblestone\")" },
    { id: "street", title: "A street", text: "Build a street of four huts, 4 blocks ahead. Each hut is a hollow box of spruce_planks, 3 wide, 3 deep and 3 high, with an oak_door in the middle of its front wall and a lantern on the middle of its roof. The doors are 6 and 2 blocks to your left and 2 and 6 blocks to your right.",
      hint: "Write a function that builds one hut: `def hut(front):`, where front is the spot of its door. Then call it four times in a loop. `mc.offset(spot, forward=2, up=2, right=1)` moves from a spot the way you look.",
      solution: "from remotecraft.easy import mc\n\ndef hut(front):\n    corner = mc.offset(front, right=-1)\n    other = mc.offset(front, forward=2, up=2, right=1)\n    mc.fill(corner, other, \"spruce_planks\", hollow=True)\n    mc.remove_block(front.up(1))\n    mc.create_block(front, block=\"oak_door\")\n    mc.create_block(mc.offset(front, forward=1, up=3), block=\"lantern\")\n\nfor right in [-6, -2, 2, 6]:\n    hut(mc.position_ahead(4, right=right))" },
    { id: "rocket", title: "A rocket", text: "Build a rocket around the spot 7 blocks ahead. Its body is a hollow round tube of white_wool with a radius of 2, from 1 to 9 blocks up. On top sits a pointed roof of red_wool, 3 blocks tall. On the side of the body facing you, 6 blocks up, is a window of glass. Four fins of red_wool, 3 blocks high, stand on the ground 3 blocks from the middle: in front, behind, left and right. Under the body, in the middle, burns a block of lava.",
      hint: "`mc.cylinder(center.up(1), 2, 9, hollow=True)` is the body. For the fins, loop over pairs: `for forward, right in [(-3, 0), (3, 0), (0, -3), (0, 3)]:` and use mc.offset(center, forward=forward, right=right).",
      solution: "from remotecraft.easy import mc\n\ncenter = mc.position_ahead(7)\nmc.create_block(center, block=\"lava\")\nmc.create_blocks(mc.cylinder(center.up(1), 2, 9, hollow=True), \"white_wool\")\nmc.create_blocks(mc.pyramid(center.up(10), 3), \"red_wool\")\nmc.create_block(mc.position_ahead(5, up=6), block=\"glass\")\nfor forward, right in [(-3, 0), (3, 0), (0, -3), (0, 3)]:\n    fin = mc.offset(center, forward=forward, right=right)\n    mc.create_blocks(mc.line(fin, fin.up(2)), \"red_wool\")" },
    { id: "lighthouse", title: "A lighthouse", text: "Build a lighthouse around the spot 6 blocks ahead: a hollow round tower with a radius of 2, 8 blocks high. The first two rings are red_wool, the next two white_wool, and so on. On top of the tower lies a glowstone in the middle, and above it a round roof of red_wool with a radius of 2.",
      hint: "Build ring by ring: mc.circle(center.up(level), 2, hollow=True). `level // 2 % 2 == 0` is True for levels 0, 1, 4, 5.",
      solution: "from remotecraft.easy import mc\n\ncenter = mc.position_ahead(6)\nfor level in range(8):\n    colour = \"white_wool\"\n    if level // 2 % 2 == 0:\n        colour = \"red_wool\"\n    mc.create_blocks(mc.circle(center.up(level), 2, hollow=True), colour)\nmc.create_block(center.up(8), block=\"glowstone\")\nmc.create_blocks(mc.circle(center.up(9), 2), \"red_wool\")" },
    { id: "spiral", title: "A spiral staircase", text: "Build a spiral staircase around a pillar of stone_bricks, 12 blocks high, 6 blocks ahead, with a lantern on top. The 12 steps are oak_planks. The first step lies on the ground just in front of the pillar, on your side. Each next step is one block higher and one place further round the pillar, going to the right, so 8 steps go once round.",
      hint: "Write the 8 places around the pillar as a list of (forward, right) pairs, starting with (-1, 0), then (-1, 1), (0, 1) and so on. `step % 8` starts again at 0 after 7, so `around[step % 8]` goes round and round.",
      solution: "from remotecraft.easy import mc\n\ncenter = mc.position_ahead(6)\nmc.create_blocks(mc.line(center, center.up(11)), \"stone_bricks\")\nmc.create_block(center.up(12), block=\"lantern\")\naround = [(-1, 0), (-1, 1), (0, 1), (1, 1), (1, 0), (1, -1), (0, -1), (-1, -1)]\nfor step in range(12):\n    forward, right = around[step % 8]\n    mc.create_block(mc.offset(center, forward=forward, up=step, right=right), block=\"oak_planks\")" },
    { id: "castle", title: "A castle", text: "Build a castle. Its walls of stone_bricks are 4 blocks high and stand around a yard from 4 to 14 blocks ahead and from 5 to the left to 5 to the right. On top of the walls, between the towers, are battlements: one more stone_bricks on every second block. The front and back wall have them at -2, 0 and 2 to the right, the side walls at 7, 9 and 11 blocks ahead. In the front wall is a gate, 1 wide and 2 high, straight ahead of you. On each of the four corners stands a round tower of cobblestone with a radius of 2, 6 blocks high, with a pointed roof of red_wool, 3 blocks tall.",
      hint: "Fill the whole box with stone_bricks, then empty its inside with mc.clear_area, one block in from every side. For the battlements use range(-2, 3, 2) and range(7, 12, 2) at `up=4`. A tower is mc.cylinder(corner, 2, 6), its roof is mc.pyramid(corner.up(6), 3).",
      solution: "from remotecraft.easy import mc\n\na = mc.position_ahead(4, right=-5)\nb = mc.position_ahead(14, up=3, right=5)\nmc.fill(a, b, \"stone_bricks\")\nmc.clear_area(mc.position_ahead(5, right=-4), mc.position_ahead(13, up=3, right=4))\nmc.clear_area(mc.position_ahead(4), mc.position_ahead(4, up=1))\nfor side in range(-2, 3, 2):\n    mc.create_block(mc.position_ahead(4, up=4, right=side), block=\"stone_bricks\")\n    mc.create_block(mc.position_ahead(14, up=4, right=side), block=\"stone_bricks\")\nfor forward in range(7, 12, 2):\n    mc.create_block(mc.position_ahead(forward, up=4, right=-5), block=\"stone_bricks\")\n    mc.create_block(mc.position_ahead(forward, up=4, right=5), block=\"stone_bricks\")\nfor forward in [4, 14]:\n    for side in [-5, 5]:\n        corner = mc.position_ahead(forward, right=side)\n        mc.create_blocks(mc.cylinder(corner, 2, 6), \"cobblestone\")\n        mc.create_blocks(mc.pyramid(corner.up(6), 3), \"red_wool\")" }
  ];

  /* For the tests, which run this file without a page. */
  /* Look it up: every command with a piece of code to copy. */
  var LOOKUP = [
    ["One block", "create_block place put set block", "mc.create_block(mc.position_ahead(3), block=\"stone\")"],
    ["A spot ahead of you", "position_ahead spot where forward up right left", "spot = mc.position_ahead(3, up=1, right=2)"],
    ["A spot from three numbers", "spot numbers x y z tuple coordinates", "mc.create_block((2, 0, 3), block=\"gold_block\")"],
    ["Move a spot", "up down north south east west offset move higher lower plus add", "spot = mc.position_ahead(3)\nmc.create_block(spot.up(2), block=\"glass\")\nmc.create_block(spot + (1, 0, 0), block=\"stone\")"],
    ["Ball", "sphere ball round globe", "center = mc.position_ahead(6, up=4)\nmc.create_blocks(mc.sphere(center, 4), \"glass\")"],
    ["Hollow ball", "sphere hollow ball shell empty inside", "center = mc.position_ahead(6, up=4)\nmc.create_blocks(mc.sphere(center, 4, hollow=True), \"glass\")"],
    ["Dome", "dome half ball sphere roof igloo", "center = mc.position_ahead(6)\nmc.create_blocks(mc.dome(center, 4), \"snow_block\")"],
    ["Pyramid", "pyramid triangle egypt", "center = mc.position_ahead(6)\nmc.create_blocks(mc.pyramid(center, 5), \"gold_block\")"],
    ["Circle", "circle ring round disc", "center = mc.position_ahead(6)\nmc.create_blocks(mc.circle(center, 4), \"red_wool\")"],
    ["Round tower", "cylinder tower round pillar tube", "center = mc.position_ahead(6)\nmc.create_blocks(mc.cylinder(center, 3, 6, hollow=True), \"stone_bricks\")"],
    ["Line", "line row straight between two spots", "a = mc.position_ahead(2)\nb = mc.position_ahead(8, up=4)\nmc.create_blocks(mc.line(a, b), \"oak_planks\")"],
    ["Box of spots", "box cube room house walls hollow", "a = mc.position_ahead(3)\nb = mc.position_ahead(7, up=3, right=4)\nmc.create_blocks(mc.box(a, b, hollow=True), \"bricks\")"],
    ["Fill a whole box", "fill box solid area between", "a = mc.position_ahead(3)\nb = mc.position_ahead(6, up=2, right=3)\nmc.fill(a, b, \"stone\")"],
    ["Empty a box", "clear_area remove empty delete air box", "a = mc.position_ahead(3)\nb = mc.position_ahead(6, up=2, right=3)\nmc.clear_area(a, b)"],
    ["Take blocks away", "remove_block remove_blocks delete break take away", "spot = mc.position_ahead(3)\nmc.remove_block(spot)\nmc.remove_blocks(mc.sphere(spot, 2))"],
    ["Keep what is there", "replace keep build existing overwrite", "spots = mc.sphere(mc.position_ahead(6, up=4), 4)\nmc.create_blocks(spots, \"glass\", replace=False)"],
    ["Say something", "chat say print show text message", "mc.chat(\"Hello!\")"],
    ["Repeat", "for loop range repeat times", "for step in range(5):\n    mc.create_block(mc.position_ahead(2 + step), block=\"stone\")"],
    ["A wall with two loops", "wall loop in loop nested rows columns", "for height in range(3):\n    for side in range(5):\n        mc.create_block(mc.position_ahead(3, up=height, right=side), block=\"bricks\")"],
    ["Stairs", "stairs steps diagonal up", "for step in range(6):\n    mc.create_block(mc.position_ahead(2 + step, up=step), block=\"oak_planks\")"],
    ["Every second one", "if else modulo % stripes checkerboard every second even odd", "for side in range(8):\n    if side % 2 == 0:\n        block = \"white_wool\"\n    else:\n        block = \"black_wool\"\n    mc.create_block(mc.position_ahead(3, right=side), block=block)"],
    ["While loop", "while loop until condition", "height = 0\nwhile height < 5:\n    mc.create_block(mc.position_ahead(3, up=height), block=\"stone\")\n    height = height + 1"],
    ["Your own command", "def function own command return", "def tower(spot, height):\n    for level in range(height):\n        mc.create_block(spot.up(level), block=\"stone\")\n\ntower(mc.position_ahead(3), 5)\ntower(mc.position_ahead(3, right=3), 8)"],
    ["A list of blocks", "list for in colours rainbow", "colours = [\"red_wool\", \"yellow_wool\", \"lime_wool\", \"blue_wool\"]\nfor number in range(len(colours)):\n    mc.create_block(mc.position_ahead(3, right=number), block=colours[number])"],
    ["How many blocks", "len count how many size", "spots = mc.sphere(mc.position_ahead(6, up=4), 4)\nmc.chat(len(spots))"],
    ["How far apart", "distance_to distance far length", "a = mc.position_ahead(2)\nb = mc.position_ahead(8, up=3)\nmc.chat(a.distance_to(b))"],
    ["The numbers of a spot", "x y z unpack numbers coordinates", "x, y, z = mc.position_ahead(3)\nmc.chat(x, y, z)"]
  ];
  /* More examples for many commands: [what it shows, code]. Shown under the first example. */
  var MORE_LOOKUP = {
    "One block": [["Higher up", "mc.create_block(mc.position_ahead(3, up=2), block=\"glowstone\")"], ["Only if the spot is empty", "mc.create_block(mc.position_ahead(3), block=\"stone\", replace=False)"]],
    "A spot ahead of you": [["Only forward", "spot = mc.position_ahead(5)\nmc.create_block(spot, block=\"stone\")"], ["To the left: right is a minus number", "spot = mc.position_ahead(3, right=-2)\nmc.create_block(spot, block=\"red_wool\")"], ["Up in the air", "spot = mc.position_ahead(2, up=4)\nmc.create_block(spot, block=\"glass\")"]],
    "A spot from three numbers": [["The numbers in variables", "x = 2\ny = 0\nz = 4\nmc.create_block((x, y, z), block=\"stone\")"], ["A row: x counts up", "for x in range(4):\n    mc.create_block((x, 0, 5), block=\"bricks\")"]],
    "Move a spot": [["Down", "spot = mc.position_ahead(3, up=4)\nmc.create_block(spot.down(2), block=\"stone\")"], ["Along the compass", "spot = mc.position_ahead(4)\nmc.create_block(spot.north(2), block=\"red_wool\")\nmc.create_block(spot.east(2), block=\"blue_wool\")"], ["Forward and right from a spot", "spot = mc.position_ahead(3)\nmc.create_block(mc.offset(spot, forward=2, right=1), block=\"glass\")"]],
    "Ball": [["A small gold ball", "center = mc.position_ahead(5, up=3)\nmc.create_blocks(mc.sphere(center, 2), \"gold_block\")"], ["A big ball high up", "center = mc.position_ahead(10, up=7)\nmc.create_blocks(mc.sphere(center, 6), \"glass\")"]],
    "Hollow ball": [["A glass ball with a gold middle", "center = mc.position_ahead(6, up=4)\nmc.create_blocks(mc.sphere(center, 4, hollow=True), \"glass\")\nmc.create_block(center, block=\"gold_block\")"]],
    "Dome": [["A solid dome: hollow=False", "center = mc.position_ahead(6)\nmc.create_blocks(mc.dome(center, 3, hollow=False), \"stone\")"], ["A small glass dome", "center = mc.position_ahead(5)\nmc.create_blocks(mc.dome(center, 2), \"glass\")"]],
    "Pyramid": [["Hollow inside", "center = mc.position_ahead(7)\nmc.create_blocks(mc.pyramid(center, 5, hollow=True), \"sand\")"], ["Two pyramids", "mc.create_blocks(mc.pyramid(mc.position_ahead(6, right=-4), 3), \"sand\")\nmc.create_blocks(mc.pyramid(mc.position_ahead(6, right=4), 3), \"sand\")"]],
    "Circle": [["A ring in the air", "center = mc.position_ahead(6, up=4)\nmc.create_blocks(mc.circle(center, 3), \"gold_block\")"], ["Three rings on top of each other", "center = mc.position_ahead(6)\nfor level in range(3):\n    mc.create_blocks(mc.circle(center.up(level * 2), 3), \"white_wool\")"]],
    "Round tower": [["A solid pillar", "center = mc.position_ahead(5)\nmc.create_blocks(mc.cylinder(center, 1, 8), \"quartz_block\")"], ["A tower with a roof", "center = mc.position_ahead(6)\nmc.create_blocks(mc.cylinder(center, 3, 6, hollow=True), \"stone_bricks\")\nmc.create_blocks(mc.dome(center.up(6), 3), \"red_wool\")"]],
    "Line": [["Straight up", "start = mc.position_ahead(3)\nmc.create_blocks(mc.line(start, start.up(5)), \"oak_log\")"], ["Across, from left to right", "a = mc.position_ahead(4, right=-3)\nb = mc.position_ahead(4, right=3)\nmc.create_blocks(mc.line(a, b), \"cobblestone\")"]],
    "Box of spots": [["A solid box", "a = mc.position_ahead(3)\nb = mc.position_ahead(5, up=2, right=2)\nmc.create_blocks(mc.box(a, b), \"stone\")"], ["A room with a door", "a = mc.position_ahead(3, right=-2)\nb = mc.position_ahead(7, up=3, right=2)\nmc.create_blocks(mc.box(a, b, hollow=True), \"oak_planks\")\ndoor = mc.position_ahead(3)\nmc.remove_blocks([door, door.up(1)])"]],
    "Fill a whole box": [["Hollow: only the outside", "a = mc.position_ahead(3)\nb = mc.position_ahead(7, up=3, right=4)\nmc.fill(a, b, \"stone_bricks\", hollow=True)"], ["Only fill the empty spots", "a = mc.position_ahead(3)\nb = mc.position_ahead(6, up=2, right=3)\nmc.create_block(mc.position_ahead(4, up=1, right=1), block=\"gold_block\")\nmc.fill(a, b, \"glass\", replace=False)"]],
    "Empty a box": [["A doorway in a wall", "a = mc.position_ahead(3, right=-3)\nb = mc.position_ahead(3, up=4, right=3)\nmc.fill(a, b, \"bricks\")\nmc.clear_area(mc.position_ahead(3), mc.position_ahead(3, up=1))"]],
    "Take blocks away": [["A hole in a ball", "center = mc.position_ahead(6, up=4)\nmc.create_blocks(mc.sphere(center, 4), \"stone\")\nmc.remove_blocks(mc.sphere(center.down(4), 2))"]],
    "Say something": [["Text and numbers", "mc.chat(\"I have\", 5, \"blocks\")"], ["Glue texts with +", "level = 3\nmc.chat(\"level \" + str(level))"]],
    "Repeat": [["Count in twos: gaps", "for step in range(2, 12, 2):\n    mc.create_block(mc.position_ahead(step), block=\"stone\")"], ["Start at 3, stop before 8", "for step in range(3, 8):\n    mc.create_block(mc.position_ahead(step), block=\"glass\")"]],
    "A wall with two loops": [["A floor: forward and right", "for forward in range(2, 6):\n    for right in range(-2, 3):\n        mc.create_block(mc.position_ahead(forward, right=right), block=\"oak_planks\")"]],
    "Stairs": [["Wider stairs", "for step in range(5):\n    for side in range(3):\n        mc.create_block(mc.position_ahead(2 + step, up=step, right=side), block=\"cobblestone\")"], ["Stairs to the side", "for step in range(5):\n    mc.create_block(mc.position_ahead(3, up=step, right=step), block=\"oak_planks\")"]],
    "Every second one": [["A checkerboard", "for forward in range(2, 8):\n    for right in range(-3, 3):\n        if (forward + right) % 2 == 0:\n            block = \"white_wool\"\n        else:\n            block = \"black_wool\"\n        mc.create_block(mc.position_ahead(forward, right=right), block=block)"], ["Every third one is gold", "for step in range(2, 12):\n    if step % 3 == 0:\n        mc.create_block(mc.position_ahead(step), block=\"gold_block\")\n    else:\n        mc.create_block(mc.position_ahead(step), block=\"stone\")"]],
    "While loop": [["Count down", "height = 5\nwhile height > 0:\n    mc.create_block(mc.position_ahead(3, up=height), block=\"glass\")\n    height = height - 1"], ["Steps of 2", "forward = 2\nwhile forward < 12:\n    mc.create_block(mc.position_ahead(forward), block=\"stone\")\n    forward = forward + 2"]],
    "Your own command": [["A command that gives something back", "def double(number):\n    return number * 2\n\nfor step in range(4):\n    mc.create_block(mc.position_ahead(double(step) + 2), block=\"gold_block\")"], ["A value that is already there", "def pillar(spot, height=3):\n    mc.create_blocks(mc.line(spot, spot.up(height - 1)), \"stone\")\n\npillar(mc.position_ahead(3))\npillar(mc.position_ahead(3, right=2), height=6)"]],
    "A list of blocks": [["Go through the list", "colours = [\"red_wool\", \"yellow_wool\", \"blue_wool\"]\nright = 0\nfor colour in colours:\n    mc.create_block(mc.position_ahead(3, right=right), block=colour)\n    right = right + 1"], ["Pick one by its number", "colours = [\"red_wool\", \"yellow_wool\", \"blue_wool\"]\nmc.create_block(mc.position_ahead(3), block=colours[0])\nmc.create_block(mc.position_ahead(3, up=1), block=colours[-1])"]],
    "How many blocks": [["Count a box", "a = mc.position_ahead(3)\nb = mc.position_ahead(5, up=2, right=2)\nmc.chat(len(mc.box(a, b)), \"blocks\")"]],
    "How far apart": [["Up and forward", "a = mc.position_ahead(2)\nb = mc.position_ahead(4, up=3)\nmc.chat(a.distance_to(b))"]],
    "The numbers of a spot": [["Only one number", "spot = mc.position_ahead(3, up=2)\nmc.chat(\"height:\", spot.y)"]]
  };
  if (typeof module !== "undefined" && module.exports) { module.exports = { run: run, BLOCKS: BLOCKS, SHAPES: SHAPES, EXAMPLES: EXAMPLES, CHALLENGES: CHALLENGES, LOOKUP: LOOKUP, MORE_LOOKUP: MORE_LOOKUP }; }
  if (typeof window !== "undefined") { window.RemoteCraftPython = { run: run }; }
  if (typeof document === "undefined") { return; }

  function element(tag, className, text) {
    var node = document.createElement(tag);
    if (className) { node.className = className; }
    if (text !== undefined) { node.textContent = text; }
    return node;
  }
  function shade(colour, factor) {                       // a darker shade for the sides of a cube
    var hex = /^#(..)(..)(..)$/.exec(colour);
    if (!hex) { return colour.replace(/rgba\((\d+),(\d+),(\d+)/, function (all, r, g, b) { return "rgba(" + Math.round(r * factor) + "," + Math.round(g * factor) + "," + Math.round(b * factor); }); }
    return "rgb(" + [1, 2, 3].map(function (index) { return Math.round(parseInt(hex[index], 16) * factor); }).join(",") + ")";
  }

  function start(root) {
    if (root.dataset.ready) { return; }
    root.dataset.ready = "yes";
    root.textContent = "";
    root.classList.add("cp", "pg");
    var left = element("div", "pg-left"), right = element("div", "pg-right");
    var editor = element("div", "cp-editor pg-editor"), gutter = element("div", "cp-gutter"), area = element("textarea", "cp-area");
    var examples = element("div", "pg-examples"), message = element("p", "bp-message pg-message");
    var scene = element("div", "pg-scene"), said = element("pre", "pg-said"), head = element("div", "bp-picture-head");
    var result = null, yaw = 0, tilt = 0, timer = null;
    /* Free play (mode -1) or one of the challenges. Every one keeps its own program. */
    var mode = -1, target = null, goal = null, done = {}, showGoal = true;
    var top = element("div", "pg-top"), bar = element("div", "bp-bar"), tabs = element("div", "bp-list"), solved = element("span", "bp-solved");
    var task = element("p", "cp-task pg-task"), hint = element("p", "bp-hint"), buttons = element("div", "bp-buttons pg-buttons");
    function read(key) { try { return window.localStorage.getItem(key); } catch (error) { return null; } }
    function write(key, value) { try { window.localStorage.setItem(key, value); } catch (error) { /* private mode: nothing is kept */ } }
    /* What a challenge starts with: one line for each kind of block it needs, so nobody
       has to guess a block name. The spots are only a start: they have to be changed. */
    function starter(challenge) {
      var names = [], found, pattern = /"([a-z_]+)"/g;
      while ((found = pattern.exec(challenge.solution)) !== null) {
        if (known(found[1]) && names.indexOf(found[1]) < 0) { names.push(found[1]); }
      }
      return START + "# The blocks you need. Change the spots and add your loops.\n" + names.map(function (name, index) {
        return "mc.create_block(mc.position_ahead(2, right=" + index + "), block=\"" + name + "\")";
      }).join("\n") + "\n";
    }
    function codeKey() { return mode < 0 ? STORE : STORE + "-" + CHALLENGES[mode].id; }
    try { done = JSON.parse(read(STORE + "-done") || "{}") || {}; } catch (error) { done = {}; }
    tabs.setAttribute("role", "tablist");
    tabs.setAttribute("aria-label", "Free play or a challenge");
    var tabNodes = [-1].concat(CHALLENGES.map(function (challenge, index) { return index; })).map(function (index) {
      var tab = element("button", "bp-tab" + (index < 0 ? " pg-free" : ""), index < 0 ? "Free play" : String(index + 1));
      tab.type = "button";
      tab.setAttribute("role", "tab");
      tab.title = index < 0 ? "Build whatever you like" : "Challenge " + (index + 1) + ": " + CHALLENGES[index].title;
      tab.addEventListener("click", function () { choose(index); });
      tabs.appendChild(tab);
      return tab;
    });
    function drawTabs() {
      tabNodes.forEach(function (tab, place) {
        var index = place - 1;
        tab.classList.toggle("bp-tab--current", index === mode);
        tab.classList.toggle("bp-tab--done", index >= 0 && Boolean(done[CHALLENGES[index].id]));
        tab.setAttribute("aria-selected", index === mode ? "true" : "false");
      });
      var count = CHALLENGES.filter(function (challenge) { return done[challenge.id]; }).length;
      solved.textContent = count + " of " + CHALLENGES.length + " challenges solved";
    }
    function plain(label, className, action) {
      var node = element("button", "md-button " + (className || ""), label);
      node.type = "button";
      node.addEventListener("click", action);
      buttons.appendChild(node);
      return node;
    }
    plain("Give me a hint", "", function () { hint.hidden = false; });
    plain("Start again", "", function () {
      var fresh = starter(CHALLENGES[mode]);
      if (area.value.trim() === fresh.trim()) { area.focus(); return; }
      if (!window.confirm("Start again? Your program is replaced by the starter code.\n\nYou can get it back with Ctrl+Z (Cmd+Z on a Mac).")) { area.focus(); return; }
      area.focus();
      window.RemoteCraftEditor.put(area, 0, area.value.length, fresh);   // through the editor, so undo brings the program back
      area.setSelectionRange(0, 0);
      changed();
    });
    var nextButton = plain("→ Next challenge", "bp-next", function () { choose((mode + 1) % CHALLENGES.length); });
    /* ---- Did you know? One tip, a new one each time you switch challenge. A tip is not
       shown again until all the others have had their turn. ---- */
    var TIPS = [
      "mc.create_block replaces a block that is already there. With `replace=False` the old block stays.",
      "Three numbers are a spot too: `mc.create_block((1, 0, 3))`. The numbers are x, y and z.",
      "`spot + (1, 0, 0)` moves a spot by x, y and z.",
      "Step by step runs your program one line at a time and shows every variable.",
      "In step by step you can click a line number. Play then stops at that line.",
      "Ctrl + Z brings back what you deleted. On a Mac it is Cmd + Z.",
      "Mark some lines and press Tab: they all move in by 4 spaces. Shift + Tab moves them back.",
      "One line builds a whole ball: `mc.create_blocks(mc.sphere(center, 4), \"glass\")`",
      "hollow=True gives only the outside of a shape: `mc.sphere(center, 4, hollow=True)`",
      "`len(mc.sphere(spot, 4))` tells you how many blocks a shape needs.",
      "Drag a picture with the mouse to look at your build from another side.",
      "You can make your own commands with def: `def tower(spot, height):`",
      "`x, y, z = spot` gives you the three numbers of a spot.",
      "`mc.build(spots, block=\"stone\")` leaves blocks that are already there. mc.create_blocks replaces them.",
      "Type `mc.` and a list shows every command. Enter takes the marked one.",
      "range(0, 10, 2) counts 0, 2, 4, 6, 8. The third number is the step.",
      "`row % 2 == 0` is True for every second row. That makes stripes and checkerboards.",
      "The three lines in the corner of a picture are the directions: x in red, y in green, z in blue.",
      "`mc.fill(a, b, \"stone\")` fills the whole box between two spots.",
      "`spot.distance_to(other)` tells you how far apart two spots are.",
      "mc.remove_blocks(spots) takes a shape away again. `mc.clear_area(a, b)` empties a whole box.",
      "Any program that builds the right blocks solves a challenge. There is more than one way.",
      "`a, b = b, a` swaps two variables in one line.",
      "Inside quotes the editor offers the block names. Type `block=\"` and the first letters.",
      "`spot.up(2)` is the spot 2 blocks higher. There are also .down, .north, .south, .east and .west."
    ];
    var tipBox = element("div", "pg-tip"), tipText = element("span", "pg-tip-text");
    var tipMore = element("button", "cp-insert pg-tip-more", "Another one");
    tipMore.type = "button";
    tipMore.addEventListener("click", nextTip);
    tipBox.appendChild(element("b", "pg-tip-head", "💡 Did you know?"));
    tipBox.appendChild(tipText); tipBox.appendChild(tipMore);
    /* The x puts the tips away for good. The light bulb in the bar brings them back. */
    var tipBack = element("button", "cp-insert pg-tip-back", "💡 Tips");
    tipBack.type = "button"; tipBack.title = "Show the tips again";
    function tipsOff(off) {
      write(STORE + "-tips-off", off ? "1" : "");
      tipBox.hidden = off; tipBack.hidden = !off;
    }
    tipBack.addEventListener("click", function () { tipsOff(false); nextTip(); });
    window.RemoteCraftEditor.closable(tipBox, function () { tipBox.classList.remove("mr-closed"); tipsOff(true); });
    tipsOff(read(STORE + "-tips-off") === "1");
    function nextTip() {
      var seen = [];
      try { seen = JSON.parse(read(STORE + "-tips") || "[]"); } catch (error) { seen = []; }
      if (!Array.isArray(seen)) { seen = []; }
      seen = seen.filter(function (index) { return Number.isInteger(index) && index >= 0 && index < TIPS.length; });
      if (seen.length >= TIPS.length) { seen = seen.slice(-1); }       // all shown: start over, but not with the last one
      var open = TIPS.map(function (tip, index) { return index; }).filter(function (index) { return seen.indexOf(index) < 0; });
      var pick = open[Math.floor(Math.random() * open.length)];
      seen.push(pick);
      write(STORE + "-tips", JSON.stringify(seen));
      window.RemoteCraftEditor.rich(tipText, TIPS[pick]);
      tipBox.classList.remove("pg-tip--new"); void tipBox.offsetWidth; tipBox.classList.add("pg-tip--new");
    }
    function choose(index) {
      nextTip();
      mode = index; quiet = true; celebrated = false;
      if (cutTop) { [cutTop, cutSide].forEach(function (slider) { slider.input.value = slider.input.max; }); }   // a new build starts uncut
      write(STORE + "-mode", index < 0 ? "" : CHALLENGES[index].id);
      var challenge = index < 0 ? null : CHALLENGES[index], saved = read(codeKey());
      goal = challenge ? run(challenge.solution) : null;
      target = goal ? goal.blocks : null;
      goalPart.hidden = !challenge;
      area.value = typeof saved === "string" && saved.trim() ? saved : challenge ? starter(challenge) : EXAMPLES[0].code;
      task.hidden = hint.hidden = buttons.hidden = !challenge;
      examples.hidden = Boolean(challenge);
      root.classList.toggle("pg--challenge", Boolean(challenge));
      if (challenge) {
        task.textContent = (index + 1) + ". " + challenge.title + ": " + challenge.text;
        window.RemoteCraftEditor.rich(hint, challenge.hint);
        hint.hidden = true;
      }
      drawGoalButton();
      nextButton.classList.remove("md-button--primary");
      yaw = 0; tilt = 0;
      drawTabs();
      area.scrollTop = 0; area.scrollLeft = 0;
      update();
    }

    area.spellcheck = false;
    area.setAttribute("aria-label", "Your program");
    area.setAttribute("autocapitalize", "off"); area.setAttribute("autocomplete", "off"); area.setAttribute("autocorrect", "off");
    message.setAttribute("role", "status");

    examples.appendChild(element("span", "pg-examples-name", "Examples:"));
    EXAMPLES.forEach(function (example) {
      var node = element("button", "cp-insert", example.name);
      node.type = "button";
      node.title = "Load this example. It replaces your program.";
      node.addEventListener("click", function () { area.value = example.code; yaw = 0; tilt = 0; changed();
        area.focus(); area.setSelectionRange(0, 0); area.scrollTop = 0; area.scrollLeft = 0;
      });
      examples.appendChild(node);
    });
    var reset = element("button", "bp-turn", "↺ Reset view");
    reset.type = "button";
    reset.addEventListener("click", function () { yaw = 0; tilt = 0; cutTop.input.value = cutTop.input.max; cutSide.input.value = cutSide.input.max; draw(); });
    /* X-ray: two sliders hide blocks, so you can look inside a build. They lie along the axes
       of the picture: y (up, green) stands beside it, x (red) lies under it. A slider all the
       way up shows everything; lower, it hides the blocks with a bigger y or x. */
    function cutSlider(axis, title) {
      var label = element("label", "pg-cut pg-cut--" + axis), text = element("span", "pg-cut-name", axis), value = element("span", "pg-cut-value");
      var input = element("input", "pg-cut-input");
      input.type = "range"; input.min = "0"; input.max = "0"; input.step = "1"; input.value = "0";
      input.setAttribute("aria-label", title);
      label.title = title;
      input.addEventListener("input", function () { draw(); });
      label.appendChild(text); label.appendChild(input); label.appendChild(value);
      return { node: label, input: input, value: value, at: null, axis: axis };
    }
    var cutTop = cutSlider("y", "Cut from the top: hide the blocks above a height");
    var cutSide = cutSlider("x", "Cut along x: hide the blocks with a bigger x");
    /* Fit the sliders to the blocks there are. A slider that was all the way stays all the way. */
    function fitCuts(spots) {
      var bounds = { up: [Infinity, -Infinity], right: [Infinity, -Infinity] };
      spots.forEach(function (spot) {
        bounds.up = [Math.min(bounds.up[0], spot.u), Math.max(bounds.up[1], spot.u)];
        bounds.right = [Math.min(bounds.right[0], -spot.r), Math.max(bounds.right[1], -spot.r)];   // x is minus right
      });
      [[cutTop, bounds.up], [cutSide, bounds.right]].forEach(function (one) {
        var slider = one[0], low = one[1][0], high = one[1][1], input = slider.input;
        var all = input.value === input.max;
        if (low === Infinity) { low = 0; high = 0; }
        input.min = String(low); input.max = String(high);
        if (all || Number(input.value) > high) { input.value = String(high); }
        if (Number(input.value) < low) { input.value = String(low); }
        input.disabled = low === high;
        slider.at = input.value === input.max ? null : Number(input.value);
        slider.value.textContent = slider.at === null ? "all" : slider.axis + " \u2264 " + slider.at;
        // How far the coloured part of the track reaches (see .pg-cut-input in the CSS).
        input.style.setProperty("--fill", (high > low ? (Number(input.value) - low) / (high - low) * 100 : 100) + "%");
        slider.node.classList.toggle("pg-cut--on", slider.at !== null);
      });
    }
    function cutAway(r, u) {
      return (cutTop.at !== null && u > cutTop.at) || (cutSide.at !== null && -r > cutSide.at);
    }
    var headName = element("span", "", "What your program builds");
    head.appendChild(headName);
    var goalButton = element("button", "bp-turn pg-goal", "");
    goalButton.type = "button";
    goalButton.addEventListener("click", function () { showGoal = !showGoal; write(STORE + "-goal", showGoal ? "" : "hidden"); drawGoalButton(); draw(); });
    function drawGoalButton() {
      goalButton.hidden = !target;
      goalButton.textContent = showGoal ? "Hide missing blocks" : "Show missing blocks";
      goalButton.title = showGoal ? "Hide the see-through blocks and the red edges in your build" : "Show in your build what is still missing";
      headName.textContent = !target ? "What your program builds" : "Your build";
    }
    showGoal = read(STORE + "-goal") !== "hidden";
    var viewButtons = element("div", "pg-view-buttons");
    viewButtons.appendChild(goalButton); viewButtons.appendChild(reset);

    editor.appendChild(gutter); editor.appendChild(area);
    bar.appendChild(tabs); bar.appendChild(solved);
    top.appendChild(bar); top.appendChild(task); top.appendChild(tipBox);
    bar.appendChild(tipBack);
    left.appendChild(editor); left.appendChild(examples); left.appendChild(buttons); left.appendChild(message); left.appendChild(hint);

    /* ---- Look it up: LOOKUP and MORE_LOOKUP are at the top, next to the examples. ---- */
    var lookup = element("div", "pg-lookup"), lookupBox = element("input", "pg-lookup-box"), lookupList = element("div", "pg-lookup-list");
    lookupBox.type = "search"; lookupBox.placeholder = "Search, for example: sphere, loop, remove";
    lookupBox.setAttribute("aria-label", "Search the commands");
    lookup.appendChild(element("b", "pg-lookup-head", "🔎 Look it up"));
    lookup.appendChild(lookupBox); lookup.appendChild(lookupList);
    function showLookup() {
      var words = lookupBox.value.toLowerCase().split(/[^a-z0-9_%]+/).filter(Boolean);
      var found = LOOKUP.filter(function (entry) {
        var hay = (entry[0] + " " + entry[1] + " " + entry[2] + " " + JSON.stringify(MORE_LOOKUP[entry[0]] || [])).toLowerCase();
        return words.every(function (word) { return hay.indexOf(word) >= 0; });
      });
      lookupList.textContent = "";
      if (!found.length) { lookupList.appendChild(element("p", "pg-lookup-none", "Nothing found. Try another word, like block, ball or loop.")); }
      /* A row with a name, Copy and Add, and the code under it. */
      function example(parent, name, text, small) {
        var top = element("div", "pg-lookup-top" + (small ? " pg-lookup-top--more" : "")), code = element("pre", "pg-lookup-code");
        var copyButton = element("button", "cp-insert", "⧉ Copy"), add = element("button", "cp-insert", "+ Add to my program");
        copyButton.type = add.type = "button";
        code.innerHTML = window.RemoteCraftEditor.paint(text);
        copyButton.addEventListener("click", function () {
          function done() { copyButton.textContent = "✓ Copied"; window.setTimeout(function () { copyButton.textContent = "⧉ Copy"; }, 1200); }
          if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(text).then(done, function () {}); }
        });
        add.addEventListener("click", function () {
          var kept = area.value.replace(/\s+$/, "");
          window.RemoteCraftEditor.put(area, kept.length, area.value.length, "\n\n" + text + "\n");
          add.textContent = "✓ Added"; window.setTimeout(function () { add.textContent = "+ Add to my program"; }, 1200);
        });
        top.appendChild(element(small ? "span" : "b", "", name)); top.appendChild(copyButton); top.appendChild(add);
        parent.appendChild(top); parent.appendChild(code);
      }
      found.forEach(function (entry) {
        var card = element("div", "pg-lookup-card"), more = MORE_LOOKUP[entry[0]] || [];
        example(card, entry[0], entry[2], false);
        if (more.length) {
          // The other examples wait behind a button, so the list stays short. A search opens them.
          var box = element("details", "pg-lookup-more");
          box.open = words.length > 0;
          box.appendChild(element("summary", "", more.length === 1 ? "1 more example" : more.length + " more examples"));
          more.forEach(function (one) { example(box, one[0], one[1], true); });
          card.appendChild(box);
        }
        lookupList.appendChild(card);
      });
    }
    lookupBox.addEventListener("input", showLookup);
    showLookup();
    left.appendChild(lookup);
    var goalPart = element("div", "pg-goal-part"), goalHead = element("div", "bp-picture-head"), goalScene = element("div", "pg-scene");
    goalHead.appendChild(element("span", "", "The goal: build this"));
    goalPart.appendChild(goalHead); goalPart.appendChild(goalScene);
    var views = element("div", "pg-views"), ownPart = element("div", "pg-own-part");
    ownPart.appendChild(head); ownPart.appendChild(scene);
    views.appendChild(goalPart); views.appendChild(ownPart);
    var tip = element("div", "pg-where");
    tip.hidden = true;
    var stage = element("div", "pg-stage");             // the pictures with the y slider beside them
    stage.appendChild(views); stage.appendChild(cutTop.node);
    right.appendChild(stage); right.appendChild(cutSide.node); right.appendChild(viewButtons); right.appendChild(tip);
    right.appendChild(element("p", "bp-picture-note", "The figure is your player. The arrow shows where it looks. The three lines in the corner are the directions: x in red, y in green, z in blue. Drag a picture to look around. Point at a block to see where it is. The y and x sliders cut blocks away, so you can look inside."));
    right.appendChild(said);
    root.appendChild(top); root.appendChild(left); root.appendChild(right);

    function drawGutter() {
      var lines = area.value.split("\n").length, bad = result && result.problem ? result.problem.line : 0;
      gutter.textContent = "";
      for (var line = 1; line <= lines; line += 1) {
        gutter.appendChild(element("span", (line === bad ? "pg-gutter--bad" : stepping && line === stepLine ? "cp-gutter--active" : "") + (stops[line] ? " pg-gutter--stop" : ""), String(line)));
      }
      gutter.scrollTop = area.scrollTop;
    }
    area.addEventListener("scroll", function () { gutter.scrollTop = area.scrollTop; });
    window.RemoteCraftEditor.colour(area);
    window.RemoteCraftEditor.complete(area, {
      commands: [
        { name: "create_block", note: '(spot, block="stone")' }, { name: "create_blocks", note: '(spots, "stone")' },
        { name: "position_ahead", note: "(blocks, up=0, right=0)" }, { name: "place_block" }, { name: "remove_block" }, { name: "remove_blocks" },
        { name: "build" }, { name: "fill", note: "(a, b, block)" }, { name: "clear_area" }, { name: "replace_blocks" }, { name: "offset" },
        { name: "box" }, { name: "line", note: "(start, end)" }, { name: "sphere", note: "(center, radius)" }, { name: "dome" },
        { name: "circle", note: "(center, radius)" }, { name: "cylinder", note: "(center, radius, height)" }, { name: "pyramid", note: "(spot, height)" },
        { name: "walk_forward", note: "(blocks)" }, { name: "walk_back", note: "(blocks)" },
        { name: "turn_left", end: "()" }, { name: "turn_right", end: "()" }, { name: "turn_around", end: "()" }, { name: "chat", note: "(text)" }
      ],
      members: [{ name: "up", end: "(", note: "(blocks)" }, { name: "down", end: "(", note: "(blocks)" }, { name: "north", end: "(" }, { name: "south", end: "(" },
        { name: "east", end: "(" }, { name: "west", end: "(" }, { name: "offset", end: "(", note: "(x=0, y=0, z=0)" },
        { name: "distance_to", end: "(", note: "(spot)" }, { name: "x" }, { name: "y" }, { name: "z" }, { name: "length" }, { name: "block" }],
      blocks: Object.keys(BLOCKS).concat(Object.keys(SHAPES)).sort(),
      words: ["up=", "right=", "block=", "hollow=True"]
    });

    /* ---- Step by step: run the program one line at a time and watch the variables.
       Every step runs the program again from the start and stops it at that step, so
       going back is as easy as going forward. ---- */
    var stepBar = element("div", "pg-step"), stepButtons = element("div", "pg-step-buttons");
    var stepInfo = element("p", "pg-step-info"), stepNames = element("div", "pg-step-names");
    var stepping = false, stepAt = 0, stepTotal = 0, stepLine = 0, stepBefore = {}, playing = null;
    var stops = {}, stepNamesNow = {}, stepWhy = "";      // stops: the line numbers with a stop point
    function stepButton(label, title, action) {
      var node = element("button", "cp-insert pg-step-button", label);
      node.type = "button"; node.title = title;
      node.addEventListener("click", action);
      stepButtons.appendChild(node);
      return node;
    }
    var stepToggle = stepButton("🐞 Step by step", "Run the program one line at a time", function () { if (stepping) { stepOff(); update(); } else { stepOn(); } });
    var stepFirst = stepButton("⏮", "Back to the start", function () { pause(); go(0); });
    var stepBack = stepButton("◀ Back", "One step back (left arrow key)", function () { pause(); go(stepAt - 1); });
    var stepNext = stepButton("Next ▶", "Run the marked line (right arrow key)", function () { pause(); go(stepAt + 1); });
    var stepPlay = stepButton("▶▶ Play", "Run the steps one after another", function () {
      if (playing) { pause(); return; }
      if (stepAt >= stepTotal) { go(0); }
      var wait = Number(stepSpeed.value);
      if (!wait) { toNextStop(); return; }
      stepPlay.textContent = "⏸ Pause";
      playing = window.setInterval(function () {
        if (stepAt >= stepTotal) { pause(); return; }
        var was = stepNamesNow;
        go(stepAt + 1);
        var why = stopReason(stepLine, stepNamesNow, was);
        if (why) { pause(); stepWhy = why; showInfo(); }
      }, wait);
    });
    var stepLast = stepButton("⏭", "Run to the end", function () { pause(); go(stepTotal); });
    /* How fast Play runs, and when it stops by itself. */
    var stepSpeed = element("select", "pg-step-speed");
    [["Slow", 1000], ["Normal", 450], ["Fast", 120], ["To the next stop", 0]].forEach(function (pair) {
      var option = element("option", "", pair[0]);
      option.value = String(pair[1]);
      stepSpeed.appendChild(option);
    });
    stepSpeed.value = read(STORE + "-speed") || "450";
    if (!stepSpeed.value) { stepSpeed.value = "450"; }
    stepSpeed.setAttribute("aria-label", "Speed of Play");
    stepSpeed.title = "How fast Play runs";
    stepSpeed.addEventListener("change", function () { write(STORE + "-speed", stepSpeed.value); if (playing) { pause(); stepPlay.click(); } });
    stepButtons.insertBefore(stepSpeed, stepLast);
    var stepWhen = element("label", "pg-step-when"), stepCondition = element("input", "pg-step-condition");
    stepCondition.type = "text"; stepCondition.spellcheck = false;
    stepCondition.placeholder = "for example: row == 2";
    stepCondition.setAttribute("autocapitalize", "off"); stepCondition.setAttribute("autocomplete", "off");
    stepWhen.appendChild(element("span", "", "Stop Play when:"));
    stepWhen.appendChild(stepCondition);
    stepCondition.addEventListener("keydown", function (event) { event.stopPropagation(); });
    var stepTip = element("p", "pg-step-tip", "Click a line number to set a stop point. Play stops there.");
    /* Why Play must stop here, or "" to go on. A condition stops Play when it turns true. */
    function stopReason(line, names, before) {
      if (line && stops[line]) { return "Stopped at the stop point on line " + line + "."; }
      var condition = stepCondition.value.trim();
      if (condition && holds(condition, names) && !holds(condition, before)) { return "Stopped: " + condition + " is now true."; }
      return "";
    }
    /* Speed "To the next stop": run on without showing every step. */
    function toNextStop() {
      var began = Date.now(), at = stepAt, before = stepNamesNow, why = "";
      while (at < stepTotal && !why && Date.now() - began < 1500) {
        at += 1;
        var stop = { at: at };
        run(area.value, null, stop);
        why = stopReason(stop.line, stop.names || {}, before);
        before = stop.names || {};
      }
      go(at);
      stepWhy = why; showInfo();
    }
    gutter.addEventListener("click", function (event) {
      var line = Number(event.target && event.target.textContent);
      if (!line || event.target === gutter) { return; }
      if (stops[line]) { delete stops[line]; } else { stops[line] = true; }
      drawGutter();
    });
    stepBar.appendChild(stepButtons); stepBar.appendChild(stepInfo); stepBar.appendChild(stepNames);
    stepBar.appendChild(stepWhen); stepBar.appendChild(stepTip);
    left.insertBefore(stepBar, examples);
    stepInfo.setAttribute("role", "status");
    stepButtons.addEventListener("keydown", function (event) {
      if (!stepping) { return; }
      if (event.key === "ArrowRight") { event.preventDefault(); pause(); go(stepAt + 1); }
      if (event.key === "ArrowLeft") { event.preventDefault(); pause(); go(stepAt - 1); }
    });
    function showInfo() {
      stepInfo.textContent = "Step " + stepAt + " of " + stepTotal + ". " + (result.problem
        ? "The program stops here: " + (result.problem.line ? "line " + result.problem.line + ": " : "") + result.problem.text
        : !stepLine ? "The program is finished." : (stepWhy ? stepWhy + " " : "") + "Line " + stepLine + " runs next.");
      stepInfo.className = "pg-step-info" + (result.problem ? " pg-step-info--bad" : stepWhy ? " pg-step-info--stop" : "");
      if (result.problem) { window.RemoteCraftEditor.reveal(stepInfo); }
    }
    function pause() { if (playing) { window.clearInterval(playing); playing = null; } stepPlay.textContent = "▶▶ Play"; }
    function written(value) { return typeof value === "string" ? JSON.stringify(value) : show(value); }
    function stepOn() {
      window.clearTimeout(timer);
      var whole = { at: Infinity };
      run(area.value, null, whole);
      stepping = true; stepTotal = whole.count; stepBefore = {};
      root.classList.add("pg--stepping");
      stepToggle.textContent = "✖ Stop stepping";
      go(0);
    }
    function stepOff() {
      pause();
      stepping = false; stepLine = 0;
      root.classList.remove("pg--stepping");
      stepToggle.textContent = "🐞 Step by step";
    }
    function go(step) {
      stepAt = Math.max(0, Math.min(stepTotal, step));
      var stop = { at: stepAt };
      result = run(area.value, null, stop);
      var ended = !stop.line, names = stop.names || {};
      stepLine = ended ? 0 : stop.line;
      stepNamesNow = names; stepWhy = "";
      stepFirst.disabled = stepBack.disabled = stepAt === 0;
      stepNext.disabled = stepLast.disabled = stepAt >= stepTotal;
      showInfo();
      // The variables, the ones that just changed marked.
      stepNames.textContent = "";
      var keys = Object.keys(names).filter(function (name) { return !(names[name] && names[name].func); });   // not the functions
      if (!keys.length) { stepNames.appendChild(element("span", "pg-step-none", "No variables yet.")); }
      keys.forEach(function (name) {
        var text = written(names[name]);
        var row = element("span", "pg-step-name" + (stepBefore[name] !== text ? " pg-step-name--new" : ""));
        row.appendChild(element("b", "", name));
        row.appendChild(document.createTextNode(" = " + text));
        stepNames.appendChild(row);
      });
      stepBefore = {};
      keys.forEach(function (name) { stepBefore[name] = written(names[name]); });
      message.textContent = ""; message.className = "bp-message pg-message";
      said.textContent = result.said.join("\n");
      said.hidden = !result.said.length;
      drawGutter();
      draw();
      // Keep the marked line in view.
      var high = parseFloat(window.getComputedStyle(area).lineHeight) || 18, y = (stepLine - 1) * high;
      if (stepLine && (y < area.scrollTop || y > area.scrollTop + area.clientHeight - 2 * high)) { area.scrollTop = Math.max(0, y - area.clientHeight / 2); }
    }

    /* The 3D picture: every block as a cube. Drag turns it around its middle. */
    /* One 3D picture. `view` says where to draw, which blocks, and whether it is the goal. */
    function paint(view) {
      var HW = 20, HH = 10 + 4.5 * tilt, CH = 21 - 3.5 * tilt;
      var player = view.player, keys = Object.keys(view.blocks);
      var spots = keys.map(function (key) { var n = key.split(",").map(Number); return { r: n[0], f: n[1], u: n[2], block: view.blocks[key], way: view.ways[key] || 0 }; });
      // The ground shown: a field around the player, grown to hold every block.
      var r0 = Math.min(-3, player.r - 1), r1 = Math.max(4, player.r + 2), f0 = Math.min(-1, player.f - 1), f1 = Math.max(7, player.f + 2), top = 2, low = 0;
      // In a challenge: the blocks still missing, shown see-through.
      var ghosts = [];
      if (target && showGoal && !view.goal) {
        Object.keys(target).forEach(function (key) {
          if (view.blocks[key] === target[key]) { return; }
          var n = key.split(",").map(Number);
          ghosts.push({ r: n[0], f: n[1], u: n[2], block: target[key], way: 0, ghost: true });
        });
      }
      // Both pictures of a challenge share one frame, so they turn as one and are easy to compare.
      var others = [];
      if (target) {
        [target, result.blocks].forEach(function (blocks) {
          Object.keys(blocks).forEach(function (key) { var n = key.split(",").map(Number); others.push({ r: n[0], f: n[1], u: n[2], block: blocks[key] }); });
        });
        [result.player, goal.player].forEach(function (one) {
          r0 = Math.min(r0, one.r - 1); r1 = Math.max(r1, one.r + 2); f0 = Math.min(f0, one.f - 1); f1 = Math.max(f1, one.f + 2);
        });
      }
      spots.concat(ghosts, others).forEach(function (spot) {
        r0 = Math.min(r0, spot.r); r1 = Math.max(r1, spot.r + 1); f0 = Math.min(f0, spot.f); f1 = Math.max(f1, spot.f + 1);
        top = Math.max(top, spot.u + (/_door$/.test(spot.block) ? 2 : 1)); low = Math.min(low, spot.u);
      });
      var mr = (r0 + r1) / 2, mf = (f0 + f1) / 2;
      function spin(r, f) {
        var dr = r - mr, df = f - mf;
        return [dr * Math.cos(yaw) - df * Math.sin(yaw), dr * Math.sin(yaw) + df * Math.cos(yaw)];
      }
      function at(p, u) { return [(p[0] - p[1]) * HW, -(p[0] + p[1]) * HH - u * CH]; }
      function join(points) { return points.map(function (p) { return p[0].toFixed(1) + "," + p[1].toFixed(1); }).join(" "); }
      function shape(points, fill, stroke, extra) { return '<polygon points="' + join(points) + '" fill="' + fill + '" stroke="' + stroke + '" ' + (extra || "") + "/>"; }
      function box(r, f, u, wide, deep, tall, colours, stroke, thick) {
        var corners = [spin(r, f), spin(r + wide, f), spin(r + wide, f + deep), spin(r, f + deep)];
        var middle = spin(r + wide / 2, f + deep / 2), far = middle[0] + middle[1], u1 = u + tall, svg = "";
        corners.forEach(function (one, index) {
          var two = corners[(index + 1) % 4];
          if ((one[0] + one[1] + two[0] + two[1]) / 2 >= far - 0.0001) { return; }
          var onLeft = (one[0] - one[1] + two[0] - two[1]) / 2 < middle[0] - middle[1];
          svg += shape([at(one, u), at(two, u), at(two, u1), at(one, u1)], colours[onLeft ? 1 : 2], stroke, 'stroke-width="' + (thick || 0.8) + '" stroke-linejoin="round"');
        });
        svg += shape(corners.map(function (corner) { return at(corner, u1); }), colours[0], stroke, 'stroke-width="' + (thick || 0.8) + '" stroke-linejoin="round"');
        return { near: Math.floor(u + 0.0001) * 1000 - far * 10 + u * 0.01, svg: svg };
      }
      var ground = [spin(r0, f0), spin(r1, f0), spin(r1, f1), spin(r0, f1)].map(function (p) { return at(p, 0); });
      var svg = shape(ground, "rgba(102,187,106,.22)", "rgba(102,187,106,.9)"), lines = "", r, f;
      for (r = r0 + 1; r < r1; r += 1) { lines += '<polyline points="' + join([at(spin(r, f0), 0), at(spin(r, f1), 0)]) + '"/>'; }
      for (f = f0 + 1; f < f1; f += 1) { lines += '<polyline points="' + join([at(spin(r0, f), 0), at(spin(r1, f), 0)]) + '"/>'; }
      svg += '<g fill="none" stroke="rgba(128,128,128,.4)" stroke-width="0.6">' + lines + "</g>";
      // The arrow on the ground: where the player looks.
      var way = [[0, 1], [1, 0], [0, -1], [-1, 0]][player.way], side = [way[1], -way[0]], px = player.r + 0.5, pf = player.f + 0.5;
      function ahead(far, across) { return at(spin(px + way[0] * far + side[0] * across, pf + way[1] * far + side[1] * across), 0); }
      svg += '<polyline points="' + join([ahead(0.4, 0), ahead(1.25, 0)]) + '" fill="none" stroke="#29b6f6" stroke-width="2.2"/>' +
             shape([ahead(1.55, 0), ahead(1.15, -0.25), ahead(1.15, 0.25)], "#29b6f6", "#29b6f6");
      var edge = "rgba(0,0,0,.55)";
      var items = [
        box(player.r + 0.31, player.f + 0.31, 0, 0.38, 0.38, 0.8, ["#3949ab", "#1a237e", "#283593"], edge),
        box(player.r + 0.25, player.f + 0.25, 0.8, 0.5, 0.5, 0.2, ["#42a5f5", "#0d47a1", "#1565c0"], edge),
        box(player.r + 0.25, player.f + 0.25, 1, 0.5, 0.5, 0.45, ["#42a5f5", "#0d47a1", "#1565c0"], edge),
        box(player.r + 0.27, player.f + 0.27, 1.45, 0.46, 0.46, 0.5, ["#5d4037", "#d09a6a", "#f2c9a0"], edge)
      ];
      /* Point at a block and a small label says which block it is and where (see showTip). */
      function pointable(spot) {
        return 'class="pg-block" data-spot="' + spot.r + "," + spot.f + "," + spot.u + '" data-block="' + spot.block + '"' + (spot.ghost ? ' data-missing="yes"' : "");
      }
      function solid(r, f, u) {
        if (cutAway(r, u)) { return false; }               // cut away: the block behind it shows
        var there = view.blocks[r + "," + f + "," + u];
        return there !== undefined && there in BLOCKS && BLOCKS[there].charAt(0) === "#";
      }
      spots.forEach(function (spot) {
        if (cutAway(spot.r, spot.u)) { return; }
        // A cube with a solid neighbour on all six sides cannot be seen: leave it out.
        if (solid(spot.r + 1, spot.f, spot.u) && solid(spot.r - 1, spot.f, spot.u) && solid(spot.r, spot.f + 1, spot.u) &&
            solid(spot.r, spot.f - 1, spot.u) && solid(spot.r, spot.f, spot.u + 1) && solid(spot.r, spot.f, spot.u - 1)) { return; }
        var parts = SHAPES[spot.block] || [[0, 0, 0, 1, 1, 1, BLOCKS[spot.block]]];
        parts.forEach(function (part) {
          // Turn the part the way the player looked: a door stands across the player's path.
          var pr = part[0], pf = part[1], wide = part[3], deep = part[4];
          for (var turns = 0; turns < spot.way; turns += 1) { var old = pr; pr = pf; pf = 1 - old - wide; old = wide; wide = deep; deep = old; }
          // In a challenge a block that does not belong gets a red edge.
          var wrong = target && showGoal && !view.goal && target[spot.r + "," + spot.f + "," + spot.u] !== spot.block;
          var cube = box(spot.r + pr, spot.f + pf, spot.u + part[2], wide, deep, part[5], [part[6], shade(part[6], 0.62), shade(part[6], 0.8)],
            wrong ? "#ff5252" : "rgba(0,0,0,.45)", wrong ? 2 : 0.8);
          cube.svg = "<g " + pointable(spot) + ">" + cube.svg + "</g>";
          items.push(cube);
        });
      });
      ghosts.forEach(function (spot) {
        if (cutAway(spot.r, spot.u)) { return; }
        (SHAPES[spot.block] || [[0, 0, 0, 1, 1, 1, BLOCKS[spot.block]]]).forEach(function (part) {
          var item = box(spot.r + part[0], spot.f + part[1], spot.u + part[2], part[3], part[4], part[5],
            [part[6], shade(part[6], 0.62), shade(part[6], 0.8)], "rgba(255,255,255,.9)", 0.6);
          item.svg = '<g opacity="0.3" ' + pointable(spot) + ">" + item.svg + "</g>";
          item.near += 0.02;
          items.push(item);
        });
      });
      items.sort(function (one, other) { return one.near - other.near; });
      svg += items.map(function (item) { return item.svg; }).join("");
      // One frame for every angle, so the picture does not jump while it turns.
      var reach = Math.sqrt(Math.pow(r1 - mr, 2) + Math.pow(f1 - mf, 2)) * Math.SQRT2;
      var x0 = -reach * HW, x1 = reach * HW, y0 = -reach * 14.5 - top * 24.5, y1 = reach * 14.5 - Math.min(low, 0) * 24.5, pad = 4;
      /* The x, y and z axes, in the corner. They turn with the picture. As in Minecraft:
         x in red, y (up) in green, z in blue. Here z points the way the player looks at
         the start, and x points to the left. */
      var hub = [x0 + 38, y1 - 30], span = 1.35, axes = "";
      [["x", -1, 0, 0, "#ff5252"], ["y", 0, 0, 1, "#69f0ae"], ["z", 0, 1, 0, "#448aff"]].map(function (axis) {
        var turned = [axis[1] * Math.cos(yaw) - axis[2] * Math.sin(yaw), axis[1] * Math.sin(yaw) + axis[2] * Math.cos(yaw)];
        var end = at([turned[0] * span, turned[1] * span], axis[3] * span);
        return { name: axis[0], colour: axis[4], end: [hub[0] + end[0], hub[1] + end[1]], far: turned[0] + turned[1] };
      }).sort(function (one, other) { return other.far - one.far; }).forEach(function (axis) {
        var far = [hub[0] + (axis.end[0] - hub[0]) * 1.32, hub[1] + (axis.end[1] - hub[1]) * 1.32];
        axes += '<polyline points="' + join([hub, axis.end]) + '" fill="none" stroke="' + axis.colour + '" stroke-width="2.4" stroke-linecap="round"/>' +
          '<circle cx="' + axis.end[0].toFixed(1) + '" cy="' + axis.end[1].toFixed(1) + '" r="2.4" fill="' + axis.colour + '"/>' +
          '<text x="' + far[0].toFixed(1) + '" y="' + (far[1] + 3).toFixed(1) + '" fill="' + axis.colour + '" font-size="9" font-weight="700" text-anchor="middle" ' +
          'font-family="monospace" stroke="#15151a" stroke-width="2.2" paint-order="stroke">' + axis.name + "</text>";
      });
      svg += '<g class="pg-axes"><title>The directions: x in red, y in green, z in blue</title>' + axes + "</g>";
      view.node.innerHTML = '<svg viewBox="' + [x0 - pad, y0 - pad, x1 - x0 + 2 * pad, y1 - y0 + 2 * pad].map(function (n) { return n.toFixed(1); }).join(" ") +
        '" role="img" aria-label="3D picture of the ' + keys.length + " blocks " + (view.goal ? "of the goal" : "your program places") +
        (target && !view.goal && showGoal ? ". " + ghosts.length + " blocks of the challenge are still missing" : "") + '">' + svg + "</svg>";
    }

    function draw() {
      // The sliders reach over every block of both pictures, so the two are cut the same way.
      var all = [];
      [result.blocks].concat(target ? [goal.blocks] : []).forEach(function (blocks) {
        Object.keys(blocks).forEach(function (key) { var n = key.split(",").map(Number); all.push({ r: n[0], u: n[2] }); });
      });
      fitCuts(all);
      tip.hidden = true;                                 // the blocks are drawn anew: the label no longer fits
      paint({ node: scene, blocks: result.blocks, ways: result.ways, player: result.player, goal: false });
      if (target) { paint({ node: goalScene, blocks: goal.blocks, ways: goal.ways, player: goal.player, goal: true }); }
    }

    /* The indentation and colon alarms. They wait a moment, so they stay quiet while a line is still
       being typed, and they sound once for each mistake, not on every key. A missing colon only
       rings once the cursor has left its line: while the line is being typed, the colon may still come. */
    var closedError = null;                              // the error message that was closed with the x
    var alarmTimer = null, alarmed = "", typed = false;   // alarmed: the mistake that rang last. typed: quiet until the first key
    function alarm(wrong) {
      window.clearTimeout(alarmTimer);
      if (!wrong) { alarmed = ""; return; }
      var mistake = result.problem.text + " | " + (area.value.split("\n")[result.problem.line - 1] || "").trim();
      if (alarmed === mistake || !typed) { return; }
      alarmTimer = window.setTimeout(function () {
        alarmed = mistake;
        var problem = result.problem;
        // Enter already rang the colon alarm for this line: once is enough.
        if (problem && problem.colon && area.colonWarned &&
            (area.value.split("\n")[problem.line - 1] || "").replace(/#.*$/, "").trim() === area.colonWarned) { return; }
        if (typeof window.RemoteCraftProblemAlarm === "function") { window.RemoteCraftProblemAlarm(problem, area); }
      }, 700);
    }
    /* The party for a solved challenge (party.js). Only when the last
       block falls into place while typing, not when an old solution is opened again. */
    var celebrated = false, quiet = true;
    function celebrate() {
      if (typeof window.RemoteCraftParty === "function") { window.RemoteCraftParty(CHALLENGES[mode].title); }
    }
    function update() {
      if (stepping) { stepOff(); }                        // the program changed: the steps no longer fit
      result = run(area.value);
      var cursorLine = area.value.slice(0, area.selectionStart).split("\n").length;
      alarm(Boolean(result.problem && (result.problem.indent || (result.problem.colon && result.problem.line !== cursorLine))));
      var count = Object.keys(result.blocks).length;
      if (result.problem) {
        var wrong = (result.problem.line ? "Line " + result.problem.line + ": " : "") + result.problem.text;
        message.textContent = wrong;
        message.className = "bp-message pg-message bp-message--try";
        // Closed with the x: this same message stays away. A new one shows again.
        if (wrong === closedError) { message.classList.add("mr-closed"); }
        else {
          closedError = null;
          window.RemoteCraftEditor.closable(message, function () { closedError = wrong; });
          if (typed) { window.RemoteCraftEditor.reveal(message); }   // not when the page just opened
        }
      } else if (target) {
        var total = Object.keys(target).length, right = 0, extra = 0;
        Object.keys(result.blocks).forEach(function (key) { if (target[key] === result.blocks[key]) { right += 1; } else { extra += 1; } });
        if (right === total && !extra) {
          message.textContent = "Solved! All " + total + " blocks are where they belong.";
          message.className = "bp-message pg-message bp-message--good";
          if (!done[CHALLENGES[mode].id]) { done[CHALLENGES[mode].id] = true; write(STORE + "-done", JSON.stringify(done)); drawTabs(); }
          nextButton.classList.add("md-button--primary");
          if (!celebrated && !quiet) { celebrate(); }
          celebrated = true;
        } else {
          celebrated = false;
          message.textContent = right + " of " + total + " blocks are right." +
            (extra ? " " + extra + (extra === 1 ? " block does" : " blocks do") + " not belong. " + (showGoal ? (extra === 1 ? "It has" : "They have") + " a red edge." : "") : "");
          message.className = "bp-message pg-message";
          nextButton.classList.remove("md-button--primary");
        }
      } else {
        message.textContent = count === 1 ? "Your program places 1 block." : "Your program places " + count + " blocks.";
        message.className = "bp-message pg-message bp-message--good";
      }
      said.textContent = result.said.join("\n");
      said.hidden = !result.said.length;
      drawGutter();
      draw();
    }
    function changed() {
      typed = true; quiet = false;
      write(codeKey(), area.value);
      drawGutter();
      window.clearTimeout(timer);
      timer = window.setTimeout(update, 120);
    }
    area.addEventListener("input", changed);
    /* Tab moves lines in and Shift + Tab back out, Enter keeps the spaces of the line above (and adds 4 after a colon). */
    area.addEventListener("keydown", function (event) {
      var from = area.selectionStart, to = area.selectionEnd, text = area.value, insert = null;
      if (event.key === "Tab" && !event.ctrlKey && !event.metaKey && !event.altKey) {
        event.preventDefault();
        window.RemoteCraftEditor.tab(area, event.shiftKey);
        return;
      }
      if (event.key === "Enter" && !event.shiftKey && !event.ctrlKey && !event.metaKey) {
        var lineStart = text.lastIndexOf("\n", from - 1) + 1, before = text.slice(lineStart, from);
        insert = "\n" + /^ */.exec(before)[0] + (/:\s*$/.test(before) ? "    " : "");
        // The colon alarm: Enter at the end of a for, while, if, elif or else line with no colon.
        if (typeof window.RemoteCraftColonEnter === "function") { window.RemoteCraftColonEnter(area); }
      } else if (event.key === "Backspace" && from === to && /(^|\n) *    $/.test(text.slice(0, from))) {
        event.preventDefault();
        window.RemoteCraftEditor.put(area, from - 4, to, "");
        return;
      }
      if (insert === null) { return; }
      event.preventDefault();
      window.RemoteCraftEditor.put(area, from, to, insert);
    });

    /* Point at a block: a label beside the mouse names the block and says where it is,
       first the way mc.position_ahead( ) counts, then as x, y and z. */
    function showTip(event) {
      var block = !grab && event.target.closest ? event.target.closest(".pg-block") : null;
      if (!block) { tip.hidden = true; return; }
      var n = block.dataset.spot.split(",").map(Number);
      tip.textContent = "";
      tip.appendChild(element("strong", "", block.dataset.block + (block.dataset.missing ? " (still missing)" : "")));
      tip.appendChild(element("span", "", "forward " + n[1] + ", right " + n[0] + ", up " + n[2]));
      tip.appendChild(element("span", "pg-where-xyz", "x " + (0 - n[0]) + ", y " + n[2] + ", z " + n[1]));
      tip.hidden = false;
      // Beside the mouse, and on its other side near the right edge of the window.
      var wide = tip.offsetWidth, left = event.clientX + 14;
      if (left + wide > window.innerWidth - 4) { left = event.clientX - wide - 10; }
      tip.style.left = Math.max(4, left) + "px";
      tip.style.top = Math.max(4, event.clientY - tip.offsetHeight - 10) + "px";
    }
    /* Drag the picture: left and right turn it, up and down lean it. */
    var grab = null;
    [scene, goalScene].forEach(function (picture) {
      picture.addEventListener("pointermove", showTip);
      picture.addEventListener("pointerleave", function () { tip.hidden = true; });
      picture.addEventListener("pointerdown", function (event) {
        grab = { x: event.clientX, y: event.clientY, yaw: yaw, tilt: tilt };
        tip.hidden = true;
        picture.setPointerCapture(event.pointerId);
        picture.classList.add("pg-scene--grabbed");
      });
      picture.addEventListener("pointermove", function (event) {
        if (!grab) { return; }
        yaw = grab.yaw + (event.clientX - grab.x) * 0.012;
        tilt = Math.max(-1, Math.min(1, grab.tilt + (event.clientY - grab.y) * 0.012));
        draw();
      });
      function release() { grab = null; picture.classList.remove("pg-scene--grabbed"); }
      picture.addEventListener("pointerup", release);
      picture.addEventListener("pointercancel", release);
    });

    var last = read(STORE + "-mode"), first = -1;
    CHALLENGES.forEach(function (challenge, index) { if (challenge.id === last) { first = index; } });
    choose(first);
  }

  function startAll() {
    var root = document.getElementById("pg-playground");
    if (root) { start(root); }
  }
  if (window.document$ && window.document$.subscribe) { window.document$.subscribe(startAll); }
  else if (document.readyState === "loading") { document.addEventListener("DOMContentLoaded", startAll); }
  else { startAll(); }
}());
