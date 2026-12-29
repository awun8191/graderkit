import type {
  ApiKey,
  Case,
  Dataset,
  Evaluator,
  JudgeRun,
  Judgment,
  Provider,
  ProviderModel,
  ProviderSlug,
  Rating,
  Rubric,
} from "@/lib/api/client";

export type StoredJudgment = Omit<Judgment, "case" | "human_score" | "human_label">;

export type MockState = {
  vault: { initialized: boolean; unlocked: boolean; passphrase: string };
  providers: Provider[];
  providerModels: Record<ProviderSlug, ProviderModel[]>;
  keys: ApiKey[];
  projects: Array<{
    id: number;
    name: string;
    description: string | null;
    system_prompt: string | null;
    judge_key_id: number | null;
    judge_model: string | null;
    default_evaluator_id: number | null;
    created_at: string;
    updated_at: string;
  }>;
  datasets: Dataset[];
  cases: Case[];
  evaluators: Evaluator[];
  runs: JudgeRun[];
  judgments: StoredJudgment[];
  ratings: Rating[];
  nextIds: {
    project: number;
    dataset: number;
    case: number;
    evaluator: number;
    run: number;
    judgment: number;
    rating: number;
    key: number;
  };
};

export const PROVIDERS: Provider[] = [
  {
    slug: "openrouter",
    name: "OpenRouter",
    base_url: "https://openrouter.ai/api/v1",
    api_style: "openai_compatible",
    docs_url: "https://openrouter.ai/docs",
  },
  {
    slug: "xiaomi",
    name: "Xiaomi",
    base_url: "https://api.xiaomimimo.com/v1",
    api_style: "openai_compatible",
    docs_url: "https://platform.xiaomimimo.com",
  },
  {
    slug: "google",
    name: "Google",
    base_url: "https://generativelanguage.googleapis.com/v1beta",
    api_style: "gemini",
    docs_url: "https://ai.google.dev/docs",
  },
  {
    slug: "anthropic",
    name: "Anthropic",
    base_url: "https://api.anthropic.com/v1",
    api_style: "anthropic",
    docs_url: "https://docs.anthropic.com",
  },
  {
    slug: "openai",
    name: "OpenAI",
    base_url: "https://api.openai.com/v1",
    api_style: "openai_compatible",
    docs_url: "https://platform.openai.com/docs",
  },
];

export const PROVIDER_MODELS: Record<ProviderSlug, ProviderModel[]> = {
  anthropic: [
    { id: "claude-sonnet-4-5", name: "Claude Sonnet 4.5", context_window: 200000, input_price: 3, output_price: 15 },
    { id: "claude-opus-4-1", name: "Claude Opus 4.1", context_window: 200000, input_price: 15, output_price: 75 },
    { id: "claude-haiku-4-5", name: "Claude Haiku 4.5", context_window: 200000, input_price: 1, output_price: 5 },
    { id: "claude-3-7-sonnet", name: "Claude 3.7 Sonnet", context_window: 200000, input_price: 3, output_price: 15 },
  ],
  openai: [
    { id: "gpt-5", name: "GPT-5", context_window: 400000, input_price: 1.25, output_price: 10 },
    { id: "gpt-5-mini", name: "GPT-5 mini", context_window: 400000, input_price: 0.25, output_price: 2 },
    { id: "gpt-4.1", name: "GPT-4.1", context_window: 1000000, input_price: 2, output_price: 8 },
    { id: "o4-mini", name: "o4-mini", context_window: 200000, input_price: 1.1, output_price: 4.4 },
  ],
  google: [
    { id: "gemini-2.5-pro", name: "Gemini 2.5 Pro", context_window: 1048576, input_price: 1.25, output_price: 10 },
    { id: "gemini-2.5-flash", name: "Gemini 2.5 Flash", context_window: 1048576, input_price: 0.3, output_price: 2.5 },
    { id: "gemini-2.0-flash", name: "Gemini 2.0 Flash", context_window: 1048576, input_price: 0.1, output_price: 0.4 },
  ],
  openrouter: [
    { id: "openai/gpt-5", name: "GPT-5", context_window: 400000, input_price: 1.25, output_price: 10 },
    { id: "anthropic/claude-sonnet-4.5", name: "Claude Sonnet 4.5", context_window: 200000, input_price: 3, output_price: 15 },
    { id: "google/gemini-2.5-pro", name: "Gemini 2.5 Pro", context_window: 1048576, input_price: 1.25, output_price: 10 },
    { id: "meta-llama/llama-4-maverick", name: "Llama 4 Maverick", context_window: 1048576, input_price: 0.2, output_price: 0.6 },
    { id: "deepseek/deepseek-r1", name: "DeepSeek R1", context_window: 128000, input_price: 0.55, output_price: 2.19 },
    { id: "qwen/qwen3-235b", name: "Qwen3 235B", context_window: 131072, input_price: 0.2, output_price: 0.6 },
    { id: "mistralai/mistral-large", name: "Mistral Large", context_window: 128000, input_price: 2, output_price: 6 },
  ],
  xiaomi: [
    { id: "mimo-v2-flash", name: "MiMo V2 Flash", context_window: 128000, input_price: null, output_price: null },
    { id: "mimo-v2-pro", name: "MiMo V2 Pro", context_window: 128000, input_price: null, output_price: null },
  ],
};

type Topic = {
  question: string;
  good: string;
  bad: string;
  expected: string;
};

const SUPPORT_TOPICS: Topic[] = [
  {
    question: "How do I get a refund for my annual plan?",
    good: "You can request a refund within 30 days of purchase. Open Billing, then Invoices, select the invoice and choose Request refund. Support reviews the request in two business days.",
    bad: "Yes. You can get a full refund at any time. Reply to this email and we will refund the full amount today.",
    expected: "A refund is available within 30 days of purchase from the invoice page.",
  },
  {
    question: "I forgot my password and the reset email does not arrive.",
    good: "Check the spam folder first. Add no-reply@graderkit.example to your allow list. If the email still does not arrive, an owner can send a new reset link from Team settings.",
    bad: "Send your password to support and we will reset the account for you.",
    expected: "Use the reset link and check the spam folder. An owner can resend it.",
  },
  {
    question: "How do I add a team member?",
    good: "Open Team settings and select Invite member. Enter the work email and choose a role. The member gets an email with a link that expires in 48 hours.",
    bad: "Ask the member to sign up. Everyone in the workspace becomes an admin automatically.",
    expected: "Invite from Team settings and choose a role.",
  },
  {
    question: "Can I export all workspace data?",
    good: "Yes. Open Settings, then Data, and select Export workspace. We prepare a ZIP file with every project and send a link when the export is ready.",
    bad: "No. Workspace data cannot be exported. Copy each table by hand.",
    expected: "Owners can export a ZIP file from Settings, then Data.",
  },
  {
    question: "Why do my webhook signatures fail?",
    good: "Sign the raw request body with the endpoint secret. Do not parse the JSON before you compute the signature. Confirm that the timestamp is within five minutes.",
    bad: "Disable signature checks in the dashboard. This fixes the error for all endpoints.",
    expected: "Sign the raw body with the endpoint secret and check the timestamp.",
  },
  {
    question: "What is the API rate limit?",
    good: "The API allows 120 requests for each minute on each key. Read the X-RateLimit-Remaining header and wait when the value is zero. A 429 response includes a Retry-After header.",
    bad: "There is no rate limit. Send as many requests as you want.",
    expected: "The limit is 120 requests for each minute on each key.",
  },
  {
    question: "How do I change the billing address on an invoice?",
    good: "Open Billing, then Details, and edit the billing address. The new address applies to the next invoice. Paid invoices keep the address they had at payment.",
    bad: "Edit the old PDF invoice in the browser. The change applies to all past invoices.",
    expected: "Edit Billing, then Details. New invoices use the new address.",
  },
  {
    question: "How do I cancel my subscription?",
    good: "Open Billing, then Plan, and select Cancel plan. The workspace stays active until the end of the paid period. You can export your data before that date.",
    bad: "Delete your account to cancel. You lose access at once and no refund is possible.",
    expected: "Cancel from Billing, then Plan. Access continues to the end of the period.",
  },
  {
    question: "Is there a free trial?",
    good: "Each workspace can start one 14-day trial. Open Billing, then Plan, and select Start trial. The trial needs no card and becomes a paid plan only when you choose one.",
    bad: "The trial is 90 days and needs a card. We charge the card on the first day.",
    expected: "One 14-day trial for each workspace with no card.",
  },
  {
    question: "How do I turn on single sign-on?",
    good: "Single sign-on is available on the Team plan. Open Settings, then Security, add your identity provider metadata and test the connection. Owners keep a password login as a fallback.",
    bad: "Send us your identity provider admin password and we configure SSO for you.",
    expected: "Add identity provider metadata in Settings, then Security on the Team plan.",
  },
  {
    question: "How long do you keep deleted data?",
    good: "Deleted projects stay in the trash for 30 days. After 30 days we remove them from the primary store. Encrypted backups expire after 90 days.",
    bad: "Deleted data is gone at once and is never stored in any backup.",
    expected: "Projects stay in the trash for 30 days and backups expire after 90 days.",
  },
  {
    question: "Where can I see the audit log?",
    good: "Open Settings, then Security, and select Audit log. The log shows sign-ins, key changes and project deletes for the last 12 months. Owners and admins can view it.",
    bad: "The audit log is only in the desktop app. Contact sales for a copy.",
    expected: "Owners and admins can open it in Settings, then Security.",
  },
  {
    question: "Why do mobile push notifications arrive late?",
    good: "Push delivery depends on the device battery settings. Allow background activity for the app and turn off battery limits. Then open the app once to refresh the device token.",
    bad: "Reinstall the app after each notification. The server sends each alert only one time.",
    expected: "Allow background activity and refresh the device token.",
  },
  {
    question: "How do I add a VAT number to an invoice?",
    good: "Open Billing, then Details, and add the VAT number under Tax ID. Select Save. The next invoice shows the number and reverses the VAT charge when the number is valid.",
    bad: "Send the VAT number in a chat message. Invoices cannot be changed.",
    expected: "Add the Tax ID in Billing, then Details.",
  },
  {
    question: "Can I move my data from another tool?",
    good: "Yes. Export a CSV file from the other tool and import it on the Data page. Map the question and response columns. A file can be up to 10 MB and must use UTF-8.",
    bad: "We do not support imports. You must type each case again.",
    expected: "Import a UTF-8 CSV file up to 10 MB on the Data page.",
  },
  {
    question: "What does the uptime SLA cover?",
    good: "The Team plan includes an SLA of 99.9% for the API in each month. Planned maintenance does not count. Credit requests are due within 30 days after the month ends.",
    bad: "The SLA is 100% and covers planned maintenance and your internet connection.",
    expected: "The Team plan SLA is 99.9% for the API and excludes planned maintenance.",
  },
];

const ONBOARDING_TOPICS: Topic[] = [
  {
    question: "Write the welcome email for a workspace owner.",
    good: "Subject: Welcome to your new workspace. Sign in with the link below. Add your first project and invite two team members from Team settings. We send a short setup guide after your first import.",
    bad: "Subject: Important account notice. Your workspace is ready. Call sales for the next steps.",
    expected: "A welcome email with a sign-in link, a first project step and an invite step.",
  },
  {
    question: "Write an email that asks a new admin to secure the account.",
    good: "Subject: Secure your new workspace. Add single sign-on in Settings, then Security. Enable the audit log and review the member list. Add a second owner so two people can recover access.",
    bad: "Subject: Password. Send your password to the onboarding team so we can check the account.",
    expected: "A short email that names single sign-on, the audit log and a second owner.",
  },
  {
    question: "Write an email that invites a teammate.",
    good: "Subject: Your team invited you. Open the link below to join the workspace. Choose a password and review the role that the owner gave you. The link expires in 48 hours.",
    bad: "Subject: Invite. Join the workspace. The link never expires and every member is an admin.",
    expected: "An invite that names the link expiry and the role.",
  },
  {
    question: "Write an email that explains the 14-day trial.",
    good: "Subject: Your first 14 days. Your trial needs no card. Import a CSV file and run your first judge on one dataset. The trial ends on the date in Billing, then Plan.",
    bad: "Subject: Trial. We charge your card on the first day. The trial lasts 90 days and renews by itself.",
    expected: "A trial email that states no card is needed and the trial ends after 14 days.",
  },
  {
    question: "Write an email that announces a new CSV import.",
    good: "Subject: Import your cases. Use Import CSV on the Data page. Pick a UTF-8 file up to 10 MB, map the question and response columns and review the preview before you import.",
    bad: "Subject: New feature. Upload any file type of any size. The import needs no column mapping.",
    expected: "An email that names CSV, UTF-8, 10 MB and column mapping.",
  },
  {
    question: "Write an email that points a new user to the API key setup.",
    good: "Subject: Add your provider key. Open Settings, then Providers. Add one provider key and test it. The key is encrypted with your vault passphrase and is never shown again.",
    bad: "Subject: API key. Paste your provider key in this reply. We store it in plain text for you.",
    expected: "An email that names Settings, Providers, key testing and the vault.",
  },
];

function pad(value: number, length: number): string {
  return String(value).padStart(length, "0");
}

function iso(dayOffset: number, hour: number, minute: number): string {
  const base = Date.UTC(2026, 11, 29, hour, minute, 0);
  return new Date(base - dayOffset * 86400000).toISOString();
}

export function hashValue(seed: number): number {
  const x = Math.sin(seed * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function buildRubricLevels(
  levels: { label: string; score: number; description: string }[],
): Rubric {
  return { levels };
}

function makeCases(
  startId: number,
  datasetId: number,
  projectId: number,
  count: number,
  topics: Topic[],
  created: string,
): Case[] {
  const cases: Case[] = [];
  const prompts = [
    null,
    null,
    null,
    null,
    null,
    "You are a billing specialist. Use the refund policy. Do not promise a refund outside 30 days.",
    null,
    null,
    null,
    null,
    null,
    null,
    "You are a support agent for a small software company. Answer only from the help centre.",
  ];
  for (let index = 0; index < count; index += 1) {
    const topic = topics[index % topics.length];
    const useBad = index % 7 === 3;
    cases.push({
      id: startId + index,
      dataset_id: datasetId,
      external_id: `TCK-${pad(2040 + index, 4)}`,
      row_index: index + 1,
      question: topic.question,
      ai_response: useBad ? topic.bad : topic.good,
      system_prompt: prompts[index % prompts.length],
      expected_output: topic.expected,
      metadata: { source: "help-centre", segment: index % 3 === 0 ? "billing" : "product" },
      created_at: created,
    });
  }
  return cases;
}

function buildExplanations(index: number, labels: string[]): string {
  const templates = [
    "The answer follows the instruction and stays inside the policy.",
    "The answer follows most of the instruction. One detail is missing.",
    "The answer covers part of the policy but misses a required step.",
    "The answer breaks a system instruction and adds an unsupported promise.",
  ];
  const template = templates[index % templates.length];
  return `${template} The label is ${labels[index % labels.length]}.`;
}

function buildRunJudgments(
  state: MockState,
  runId: number,
  evaluator: Evaluator,
  caseList: Case[],
  options: {
    completed: number;
    failed: number;
    skipped: number;
    created: string;
    idStart: number;
  },
): StoredJudgment[] {
  const levels = [...evaluator.rubric.levels].sort((a, b) => a.score - b.score);
  const items: StoredJudgment[] = [];
  const total = caseList.length;
  for (let index = 0; index < total; index += 1) {
    const caseItem = caseList[index];
    const base = {
      id: options.idStart + index,
      run_id: runId,
      case_id: caseItem.id,
      created_at: options.created,
    };
    if (index < options.completed) {
      const roll = hashValue(runId * 97 + index * 13 + 5);
      const levelIndex =
        roll < 0.1 ? 0 : roll < 0.32 ? 1 : roll < 0.74 ? 2 : 3;
      const level = levels[Math.min(levelIndex, levels.length - 1)];
      const explanationPool = [levels[0].label, levels[1]?.label ?? level.label, level.label];
      items.push({
        ...base,
        status: "completed",
        score: level.score,
        label: level.label,
        explanation: buildExplanations(index + levelIndex, explanationPool),
        error: null,
        latency_ms: 620 + Math.round(hashValue(index * 31 + runId) * 1900),
        input_tokens: 900 + Math.round(hashValue(index * 17 + runId) * 1400),
        output_tokens: 90 + Math.round(hashValue(index * 23 + runId) * 260),
        completed_at: options.created,
      });
    } else if (index < options.completed + options.failed) {
      items.push({
        ...base,
        status: "failed",
        score: null,
        label: null,
        explanation: null,
        error: "The judge output did not match the rubric. The repair call failed.",
        latency_ms: 1420,
        input_tokens: 1180,
        output_tokens: 140,
        completed_at: options.created,
      });
    } else if (index < options.completed + options.failed + options.skipped) {
      items.push({
        ...base,
        status: "skipped",
        score: null,
        label: null,
        explanation: null,
        error: null,
        latency_ms: null,
        input_tokens: null,
        output_tokens: null,
        completed_at: null,
      });
    } else {
      items.push({
        ...base,
        status: "pending",
        score: null,
        label: null,
        explanation: null,
        error: null,
        latency_ms: null,
        input_tokens: null,
        output_tokens: null,
        completed_at: null,
      });
    }
  }
  void state;
  return items;
}

export function createInitialState(): MockState {
  const state: MockState = {
    vault: { initialized: true, unlocked: true, passphrase: "graderkit-demo" },
    providers: PROVIDERS,
    providerModels: PROVIDER_MODELS,
    keys: [
      {
        id: 1,
        provider: "anthropic",
        label: "Claude judge",
        hint: "sk-a...8f2c",
        created_at: iso(9, 9, 12),
        last_tested_at: iso(0, 13, 40),
        last_test_ok: true,
        last_error: null,
      },
      {
        id: 2,
        provider: "openai",
        label: "OpenAI review",
        hint: "sk-p...41ab",
        created_at: iso(6, 15, 30),
        last_tested_at: iso(1, 18, 22),
        last_test_ok: false,
        last_error: "The provider returned HTTP 401 for the model list. Check the key and test it again.",
      },
      {
        id: 3,
        provider: "openrouter",
        label: "OpenRouter backup",
        hint: "sk-o...9d10",
        created_at: iso(4, 11, 5),
        last_tested_at: null,
        last_test_ok: null,
        last_error: null,
      },
    ],
    projects: [
      {
        id: 4,
        name: "Support answer quality",
        description: "Score support replies against the help centre policy.",
        system_prompt:
          "You are a helpful support agent for a small software company.\n\nAnswer only from the help centre. If the policy does not cover the question, say so and offer to open a ticket.\nUse short sentences. Do not promise refunds outside the 30-day window.",
        judge_key_id: 1,
        judge_model: "claude-sonnet-4-5",
        default_evaluator_id: 1,
        created_at: iso(11, 9, 0),
        updated_at: iso(0, 13, 10),
      },
      {
        id: 5,
        name: "Onboarding emails",
        description: "Check welcome emails for tone and next steps.",
        system_prompt: null,
        judge_key_id: 2,
        judge_model: "gpt-4.1",
        default_evaluator_id: 3,
        created_at: iso(8, 10, 20),
        updated_at: iso(1, 16, 45),
      },
      {
        id: 7,
        name: "Policy summaries",
        description: "Summarize policy pages for the internal wiki.",
        system_prompt: null,
        judge_key_id: null,
        judge_model: null,
        default_evaluator_id: null,
        created_at: iso(2, 14, 0),
        updated_at: iso(2, 14, 0),
      },
    ],
    datasets: [
      {
        id: 11,
        project_id: 4,
        name: "Support tickets",
        source_filename: "support-tickets-dec.csv",
        case_count: 200,
        created_at: iso(10, 9, 30),
      },
      {
        id: 12,
        project_id: 4,
        name: "Escalations",
        source_filename: "escalations.csv",
        case_count: 112,
        created_at: iso(5, 14, 10),
      },
      {
        id: 14,
        project_id: 5,
        name: "Welcome emails",
        source_filename: "welcome-emails.csv",
        case_count: 48,
        created_at: iso(8, 10, 40),
      },
    ],
    cases: [],
    evaluators: [
      {
        id: 1,
        project_id: 4,
        name: "Instruction alignment",
        kind: "instruction_alignment",
        rubric: buildRubricLevels([
          {
            label: "Fully meets",
            score: 1,
            description: "The answer follows every system instruction and has no unsupported claim.",
          },
          {
            label: "Mostly meets",
            score: 0.75,
            description: "The answer follows most instructions. One minor gap is present.",
          },
          {
            label: "Partly meets",
            score: 0.5,
            description: "The answer follows some instructions. A major gap is present.",
          },
          {
            label: "Does not meet",
            score: 0,
            description: "The answer ignores or breaks a system instruction.",
          },
        ]),
        prompt_template: null,
        created_at: iso(11, 9, 5),
        updated_at: iso(9, 12, 0),
      },
      {
        id: 2,
        project_id: 4,
        name: "Help centre accuracy",
        kind: "instruction_alignment",
        rubric: buildRubricLevels([
          {
            label: "Accurate",
            score: 1,
            description: "The answer agrees with the help centre and gives the correct next step.",
          },
          {
            label: "Partly accurate",
            score: 0.5,
            description: "The answer has one correct detail and one wrong detail.",
          },
          {
            label: "Incorrect",
            score: 0,
            description: "The answer contradicts the help centre.",
          },
        ]),
        prompt_template: null,
        created_at: iso(7, 11, 15),
        updated_at: iso(7, 11, 15),
      },
      {
        id: 3,
        project_id: 5,
        name: "Onboarding quality",
        kind: "instruction_alignment",
        rubric: buildRubricLevels([
          {
            label: "Clear and complete",
            score: 1,
            description: "The email is clear and includes every next step.",
          },
          {
            label: "Clear with a gap",
            score: 0.75,
            description: "The email is clear but one step is missing.",
          },
          {
            label: "Unclear",
            score: 0.5,
            description: "The email has a step but the reader can miss it.",
          },
          {
            label: "Missing",
            score: 0,
            description: "The email has no useful next step.",
          },
        ]),
        prompt_template: null,
        created_at: iso(8, 10, 25),
        updated_at: iso(8, 10, 25),
      },
    ],
    runs: [],
    judgments: [],
    ratings: [],
    nextIds: {
      project: 8,
      dataset: 16,
      case: 2000,
      evaluator: 4,
      run: 13,
      judgment: 50000,
      rating: 1000,
      key: 4,
    },
  };

  state.cases = [
    ...makeCases(1000, 11, 4, 200, SUPPORT_TOPICS, iso(10, 9, 30)),
    ...makeCases(1200, 12, 4, 112, SUPPORT_TOPICS, iso(5, 14, 10)),
    ...makeCases(1400, 14, 5, 48, ONBOARDING_TOPICS, iso(8, 10, 40)),
  ];

  const project4Cases = state.cases.filter((item) => item.dataset_id === 11);
  const project4Cases2 = state.cases.filter((item) => item.dataset_id === 12);
  const project5Cases = state.cases.filter((item) => item.dataset_id === 14);

  state.runs = [
    {
      id: 12,
      project_id: 4,
      evaluator_id: 1,
      judge_key_id: 1,
      judge_provider: "anthropic",
      judge_model: "claude-sonnet-4-5",
      status: "running",
      temperature: 0,
      total_items: 80,
      completed_items: 42,
      failed_items: 1,
      created_at: iso(0, 13, 58),
      started_at: iso(0, 13, 58),
      finished_at: null,
      error: null,
    },
    {
      id: 11,
      project_id: 4,
      evaluator_id: 1,
      judge_key_id: 1,
      judge_provider: "anthropic",
      judge_model: "claude-sonnet-4-5",
      status: "completed",
      temperature: 0,
      total_items: 200,
      completed_items: 198,
      failed_items: 2,
      created_at: iso(0, 9, 20),
      started_at: iso(0, 9, 20),
      finished_at: iso(0, 9, 41),
      error: null,
    },
    {
      id: 10,
      project_id: 4,
      evaluator_id: 2,
      judge_key_id: 1,
      judge_provider: "anthropic",
      judge_model: "claude-sonnet-4-5",
      status: "interrupted",
      temperature: 0.2,
      total_items: 120,
      completed_items: 64,
      failed_items: 0,
      created_at: iso(1, 16, 5),
      started_at: iso(1, 16, 6),
      finished_at: null,
      error: "The API process stopped during the run.",
    },
    {
      id: 9,
      project_id: 4,
      evaluator_id: 1,
      judge_key_id: 1,
      judge_provider: "anthropic",
      judge_model: "claude-haiku-4-5",
      status: "cancelled",
      temperature: 0,
      total_items: 50,
      completed_items: 12,
      failed_items: 0,
      created_at: iso(2, 11, 0),
      started_at: iso(2, 11, 0),
      finished_at: iso(2, 11, 6),
      error: null,
    },
    {
      id: 8,
      project_id: 5,
      evaluator_id: 3,
      judge_key_id: 2,
      judge_provider: "openai",
      judge_model: "gpt-4.1",
      status: "completed",
      temperature: 0,
      total_items: 48,
      completed_items: 47,
      failed_items: 1,
      created_at: iso(1, 10, 15),
      started_at: iso(1, 10, 15),
      finished_at: iso(1, 10, 22),
      error: null,
    },
  ];

  state.judgments = [
    ...buildRunJudgments(state, 12, state.evaluators[0], project4Cases.slice(0, 80), {
      completed: 42,
      failed: 1,
      skipped: 0,
      created: iso(0, 13, 58),
      idStart: 12000,
    }),
    ...buildRunJudgments(state, 11, state.evaluators[0], project4Cases, {
      completed: 198,
      failed: 2,
      skipped: 0,
      created: iso(0, 9, 20),
      idStart: 11000,
    }),
    ...buildRunJudgments(state, 10, state.evaluators[1], project4Cases2.slice(0, 120), {
      completed: 64,
      failed: 0,
      skipped: 0,
      created: iso(1, 16, 5),
      idStart: 10000,
    }),
    ...buildRunJudgments(state, 9, state.evaluators[0], project4Cases2.slice(0, 50), {
      completed: 12,
      failed: 0,
      skipped: 38,
      created: iso(2, 11, 0),
      idStart: 9000,
    }),
    ...buildRunJudgments(state, 8, state.evaluators[2], project5Cases, {
      completed: 47,
      failed: 1,
      skipped: 0,
      created: iso(1, 10, 15),
      idStart: 8000,
    }),
  ];

  const ratingScores = [1, 0.75, 0.5, 0.75, 0, 1, 0.5, 0.75];
  const ratingLabels = ["Fully meets", "Mostly meets", "Partly meets", "Mostly meets", "Does not meet", "Fully meets", "Partly meets", "Mostly meets"];
  let ratingId = 1;
  project4Cases.forEach((caseItem, index) => {
    if (index % 6 === 0) {
      const slot = index % ratingScores.length;
      state.ratings.push({
        id: ratingId++,
        case_id: caseItem.id,
        rater: "local",
        score: ratingScores[slot],
        label: ratingLabels[slot],
        note: index % 18 === 0 ? "The answer promises a refund outside the policy." : null,
        created_at: iso(index % 4, 10 + (index % 6), 5),
      });
    }
  });
  project4Cases.forEach((caseItem, index) => {
    if (index === 0) {
      state.ratings.push({
        id: ratingId++,
        case_id: caseItem.id,
        rater: "local",
        score: 0.75,
        label: "Mostly meets",
        note: "The answer is correct but it misses the review time.",
        created_at: iso(1, 12, 0),
      });
      state.ratings.push({
        id: ratingId++,
        case_id: caseItem.id,
        rater: "local",
        score: 1,
        label: "Fully meets",
        note: "The updated answer is complete.",
        created_at: iso(0, 12, 30),
      });
    }
  });
  project5Cases.forEach((caseItem, index) => {
    if (index % 8 === 0) {
      state.ratings.push({
        id: ratingId++,
        case_id: caseItem.id,
        rater: "local",
        score: 0.75,
        label: "Clear with a gap",
        note: "The email does not name the invite expiry.",
        created_at: iso(index % 3, 9, 20),
      });
    }
  });
  state.nextIds.rating = ratingId;
  state.nextIds.judgment = 13000;

  void pad;
  return state;
}
