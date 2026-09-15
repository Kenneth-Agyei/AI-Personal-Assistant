import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import { createRoutes } from "./routes";
import { errorHandler } from "./middleware/errorHandler";
import { connect } from "@ai-personal-assistant/db";

const app = express();
const PORT = process.env.PORT ?? 3000;

app.use(helmet());
app.use(cors());
app.use(express.json());

app.use("/", createRoutes());
app.use(errorHandler);

connect()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`API server running on port ${PORT}`);
    });
  })
  .catch((err) => {
    console.error("Failed to connect to database:", err);
    process.exit(1);
  });

export default app;
