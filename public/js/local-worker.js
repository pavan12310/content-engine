// local-worker.js - runs the built-in AI model in a background thread, so the page stays responsive while it writes (llm.js starts it)
import { WebWorkerMLCEngineHandler } from "../vendor/web-llm/index.js";
const handler = new WebWorkerMLCEngineHandler();
self.onmessage = msg => handler.onmessage(msg);
