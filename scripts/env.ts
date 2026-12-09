import { config } from "dotenv";
// mesmo comportamento do Next: .env.local tem prioridade sobre .env
config({ path: ".env.local", quiet: true });
config({ path: ".env", quiet: true });
