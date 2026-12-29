import http from "node:http";

const PORT = Number(process.env.FAKE_PROVIDER_PORT || 9099);
const ACCEPTED_PREFIX = "sk-test-";

const MODELS = [
  {
    id: "test-grader",
    name: "Test Grader",
    context_window: 128000,
    pricing: { prompt: "0.000001", completion: "0.000002" },
  },
  {
    id: "test-grader-mini",
    name: "Test Grader Mini",
    context_window: 32000,
    pricing: { prompt: "0.0000002", completion: "0.0000004" },
  },
];

function send(response, status, body) {
  response.writeHead(status, { "content-type": "application/json" });
  response.end(JSON.stringify(body));
}

const server = http.createServer((request, response) => {
  const url = new URL(request.url, `http://127.0.0.1:${PORT}`);
  const auth = request.headers.authorization || "";
  const key = auth.replace(/^Bearer\s+/i, "");

  if (url.pathname === "/v1/models" && request.method === "GET") {
    if (!key.startsWith(ACCEPTED_PREFIX)) {
      send(response, 401, {
        error: {
          message: "Incorrect API key provided.",
          type: "invalid_request_error",
          code: "invalid_api_key",
        },
      });
      return;
    }
    send(response, 200, { object: "list", data: MODELS });
    return;
  }

  if (url.pathname === "/v1/chat/completions" && request.method === "POST") {
    if (!key.startsWith(ACCEPTED_PREFIX)) {
      send(response, 401, { error: { message: "Incorrect API key provided." } });
      return;
    }
    request.on("data", () => undefined);
    request.on("end", () => {
      send(response, 200, {
        id: "chatcmpl-test",
        object: "chat.completion",
        model: "test-grader",
        choices: [
          {
            index: 0,
            message: { role: "assistant", content: '{"label":"Good","score":0.9}' },
            finish_reason: "stop",
          },
        ],
        usage: { prompt_tokens: 20, completion_tokens: 10, total_tokens: 30 },
      });
    });
    return;
  }

  send(response, 404, {
    error: { message: `No route for ${request.method} ${url.pathname}` },
  });
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Fake provider is listening on http://127.0.0.1:${PORT}/v1`);
});
