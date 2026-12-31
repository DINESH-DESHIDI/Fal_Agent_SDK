import { getServerConfig } from "./config/env.js";
import { createApp } from "./app.js";

const config = getServerConfig();
const app = createApp();

app.listen(config.port, () => {
  const keyStatus = config.falKey ? "configured" : "NOT configured (set FAL_KEY in server/.env)";
  console.log(`AI Creative Agent server listening on http://localhost:${config.port}`);
  console.log(`FAL_KEY status: ${keyStatus}`);
});
