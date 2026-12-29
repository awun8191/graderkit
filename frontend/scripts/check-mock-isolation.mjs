import fs from "node:fs";
import path from "node:path";

const nextDir = path.resolve(import.meta.dirname, "..", ".next");
const expectMocks = process.env.NEXT_PUBLIC_USE_MOCKS === "1";
const sentinels = [
  "graderkit-demo",
  "demo-anthropic-chat",
  "Demo Anthropic Chat",
  "demo-anthropic-fast",
  "demo-openai-chat",
  "Demo OpenAI Chat",
  "demo-openai-mini",
  "demo-google-chat",
  "Demo Google Chat",
  "demo-google-fast",
  "demo-openrouter-chat",
  "demo-openrouter-fast",
  "demo-xiaomi-chat",
  "claude-sonnet-4-5",
  "gpt-5",
  "gpt-4.1",
  "gemini-2.5-pro",
  "Mock Grader",
  "mock-grader",
];

if (!fs.existsSync(nextDir)) {
  console.error("Mock isolation check failed: .next does not exist. Run next build first.");
  process.exit(1);
}

function listFiles(dir) {
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const entryPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...listFiles(entryPath));
    } else if (entry.isFile()) {
      files.push(entryPath);
    }
  }
  return files;
}

const matches = [];
for (const file of listFiles(nextDir)) {
  const content = fs.readFileSync(file, "utf8");
  const found = sentinels.filter((sentinel) => content.includes(sentinel));
  if (found.length > 0) {
    matches.push(`${path.relative(nextDir, file)}: ${found.join(", ")}`);
  }
}

if (expectMocks) {
  if (matches.length === 0) {
    console.error("Mock isolation check failed: NEXT_PUBLIC_USE_MOCKS=1 but no mock fixtures were found.");
    process.exit(1);
  }
  console.log(`Mock isolation check passed: mocks are present in ${matches.length} built files.`);
} else {
  if (matches.length > 0) {
    console.error("Mock isolation check failed: mock fixtures were found in a default build.");
    for (const match of matches) {
      console.error(`  ${match}`);
    }
    process.exit(1);
  }
  console.log("Mock isolation check passed: no mock fixtures are in the default build.");
}
