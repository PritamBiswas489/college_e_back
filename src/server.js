import { createApp } from "./app.js";
import { sequelize } from "./libs/sequelize.js";
import { Config } from "./config/Config.js";

const port = Config.port;
const app = createApp();

async function start() {
  try {
    await sequelize.authenticate();
  } catch (error) {
    console.warn(`Database unavailable: ${error.message}`);
  }

  app.listen(port, () => {
    console.log(`backCollegeEAttendance listening on port ${port}`);
  });
}

start();
