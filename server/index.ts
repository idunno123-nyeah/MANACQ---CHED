import http from "node:http";
import { handleApiRequest } from "./api-handler.ts";

const PORT = Number(process.env.PORT || 3001);

const server = http.createServer(async (req, res) => {
  const handled = await handleApiRequest(req, res);
  if (!handled) {
    res.statusCode = 404;
    res.end("Not Found");
  }
});

server.listen(PORT, () => {
  console.log(`CHMSU SVMS MySQL API Server listening on http://localhost:${PORT}`);
});
