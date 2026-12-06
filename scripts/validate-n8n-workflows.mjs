import { readFile } from "node:fs/promises";

const files = [
  "n8n/workflows/lendloop-event-notifier.json",
  "n8n/workflows/lendloop-overdue-reminders.json",
  "n8n/workflows/lendloop-error-monitor.json",
];

const workflows = await Promise.all(files.map(async (path) => {
  const workflow = JSON.parse(await readFile(new URL(`../${path}`, import.meta.url), "utf8"));
  if (!workflow.name || !Array.isArray(workflow.nodes) || !workflow.connections) {
    throw new Error(`Invalid n8n workflow structure: ${path}`);
  }
  if (workflow.active !== false) {
    throw new Error(`Workflow exports must remain inactive until secrets and URLs are configured: ${path}`);
  }
  const ids = workflow.nodes.map((node) => node.id);
  if (new Set(ids).size !== ids.length) throw new Error(`Duplicate node ID in ${path}`);
  const names = new Set(workflow.nodes.map((node) => node.name));
  for (const source of Object.keys(workflow.connections)) {
    if (!names.has(source)) throw new Error(`Unknown connection source "${source}" in ${path}`);
  }
  for (const branches of Object.values(workflow.connections)) {
    for (const outputs of Object.values(branches)) {
      for (const branch of outputs ?? []) {
        for (const edge of branch) {
          if (!names.has(edge.node)) throw new Error(`Unknown connection target "${edge.node}" in ${path}`);
        }
      }
    }
  }
  const serialized = JSON.stringify(workflow);
  if (/"credentials"\s*:/.test(serialized)) {
    throw new Error(`Workflow exports must not contain credential references or values: ${path}`);
  }
  if (/sk_live_|pk_live_|whsec_|-----BEGIN .*PRIVATE KEY-----/.test(serialized)) {
    throw new Error(`Possible secret value found in workflow export: ${path}`);
  }
  return workflow;
}));

const notifier = workflows[0];
const webhook = notifier.nodes.find((node) => node.type === "n8n-nodes-base.webhook");
if (!webhook?.parameters?.options?.rawBody) {
  throw new Error("Lifecycle webhook must preserve raw request bytes for HMAC verification");
}
if (!notifier.nodes.some((node) => node.type === "n8n-nodes-base.code" && node.parameters.jsCode.includes("timingSafeEqual"))) {
  throw new Error("Lifecycle workflow must perform constant-time HMAC verification");
}
if (!workflows[1].nodes.some((node) => node.type === "n8n-nodes-base.scheduleTrigger")) {
  throw new Error("Overdue workflow must have a daily schedule trigger");
}
if (!workflows[2].nodes.some((node) => node.type === "n8n-nodes-base.errorTrigger")) {
  throw new Error("Failure monitor must use an Error Trigger");
}

process.stdout.write(`Validated ${workflows.length} inactive n8n workflow exports.\n`);
