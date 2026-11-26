const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { test } = require("node:test");
const ts = require("typescript");

const root = path.resolve(__dirname, "..");
const read = (relative) => fs.readFileSync(path.join(root, relative), "utf8");

require.extensions[".ts"] = (module, filename) => {
  module._compile(
    ts.transpileModule(fs.readFileSync(filename, "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText,
    filename,
  );
};
const {
  NOTIFICATION_SOUND,
  usesCurrentSound,
} = require("../src/data/notifications/notification-sound.ts");

test("notifications use the phone's default notification sound", () => {
  assert.equal(NOTIFICATION_SOUND, "default");
});

test("scheduled notifications from before (silent, no stored sound) are rescheduled", () => {
  assert.equal(usesCurrentSound({ signature: "x", sound: "default" }), true);
  assert.equal(usesCurrentSound({ signature: "x" }), false);
  assert.equal(usesCurrentSound({ signature: "x", sound: false }), false);
  assert.equal(usesCurrentSound({ signature: "x", sound: "old.wav" }), false);
  assert.equal(usesCurrentSound(null), false);
  assert.equal(usesCurrentSound(undefined), false);
});

test("every notification path schedules with the default sound", () => {
  for (const file of [
    "src/data/notifications/daily-notifications.ts",
    "src/data/recurring/recurring-reminders.ts",
  ]) {
    const source = read(file);
    assert.doesNotMatch(source, /sound:\s*false/, `${file} must not schedule silent notifications`);
    assert.match(source, /sound:\s*NOTIFICATION_SOUND,\s*data:\s*\{/, `${file}: content sound`);
    assert.match(source, /data:\s*\{[^}]*sound:\s*NOTIFICATION_SOUND/s, `${file}: data.sound marker`);
    // Both the keep-check and the cancel-check require the current sound.
    assert.equal(
      (source.match(/usesCurrentSound\(/g) ?? []).length,
      2,
      `${file} must reschedule notifications that do not use the current sound`,
    );
    // Android channel sound is the system default only when no sound key is set.
    const channel = source.match(/setNotificationChannelAsync\([^)]*\{([\s\S]*?)\}\);/);
    assert.ok(channel, `${file}: channel definition`);
    assert.doesNotMatch(channel[1], /^\s*sound\s*:/m, `${file}: channel must keep the default sound`);
  }
  assert.match(
    read("src/data/recurring/recurring-reminders.ts"),
    /shouldPlaySound:\s*true/,
    "notifications shown while the app is open play the sound too",
  );
});

test("no other code schedules notifications around the shared sound setting", () => {
  const offenders = [];
  const walk = (directory) => {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const full = path.join(directory, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(ts|tsx)$/.test(entry.name)) {
        const source = fs.readFileSync(full, "utf8");
        if (/scheduleNotificationAsync|presentNotificationAsync/.test(source))
          offenders.push(path.relative(root, full));
      }
    }
  };
  walk(path.join(root, "src"));
  assert.deepEqual(offenders.sort(), [
    "src/data/notifications/daily-notifications.ts",
    "src/data/recurring/recurring-reminders.ts",
  ]);
});
