import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import { createRoutes } from "./routes";

const app = express();
const PORT = process.env.PORT ?? 3000;

app.use(helmet());
app.use(cors());
app.use(express.json());

app.use("/", createRoutes());

app.listen(PORT, () => {
  console.log(`API server running on port ${PORT}`);
});

export default app;
