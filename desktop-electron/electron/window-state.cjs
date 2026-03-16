const fs = require("fs");
const path = require("path");

function createWindowStateStore(userDataPath, defaults) {
  const statePath = path.join(userDataPath, "window-state.json");

  const read = () => {
    try {
      const raw = fs.readFileSync(statePath, "utf8");
      return { ...defaults, ...JSON.parse(raw) };
    } catch {
      return { ...defaults };
    }
  };

  const write = (browserWindow) => {
    if (!browserWindow || browserWindow.isDestroyed()) return;

    const bounds = browserWindow.getBounds();
    const nextState = {
      ...bounds,
      isMaximized: browserWindow.isMaximized(),
    };

    try {
      fs.writeFileSync(statePath, JSON.stringify(nextState, null, 2), "utf8");
    } catch {
      // Ignore state persistence failures; they shouldn't block the app.
    }
  };

  return { read, write };
}

module.exports = { createWindowStateStore };
