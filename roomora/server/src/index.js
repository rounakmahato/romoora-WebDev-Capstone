import "dotenv/config";
import { createApp } from "./app.js";

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 24) {
  console.error("JWT_SECRET is missing or too short (min 24 chars). Copy .env.example to .env and set it.");
  process.exit(1);
}
const port = process.env.PORT || 4000;
createApp().listen(port, () => console.log(`Roomora API running on http://localhost:${port}`));
