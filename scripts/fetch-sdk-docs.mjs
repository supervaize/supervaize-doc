#!/usr/bin/env node
/**
 * Fetch Supervaizer SDK documentation from github.com/supervaize/supervaizer
 * at the tag in SUPERVAIZER_VERSION, copy into docs/supervaizer-controller/,
 * and apply Docusaurus-specific link and admonition transforms.
 */

import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  readdirSync,
  rmSync,
  existsSync,
  statSync,
} from "fs";
import { join, dirname, basename } from "path";
import { fileURLToPath } from "url";
import { execSync } from "child_process";
import { tmpdir } from "os";

const REPO = "supervaize/supervaizer";
const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = join(__dirname, "..");

const versionRaw = readFileSync(
  join(rootDir, "SUPERVAIZER_VERSION"),
  "utf-8",
).trim();
const tag = versionRaw.startsWith("v") ? versionRaw : `v${versionRaw}`;

const GITHUB_BLOB_MAIN = `https://github.com/${REPO}/blob/main`;
const githubTree = (t) => `https://github.com/${REPO}/tree/${t}`;

function stripUploadFooter(content) {
  return content.replace(/\n*\*Uploaded on[^\n]*\s*$/s, "\n");
}

/** Link and path fixes shared by most ref/ markdown files. */
function applySharedTransforms(content, fileTag) {
  let c = content;

  c = c.replaceAll(
    "](product/feature-map.md)",
    `](${GITHUB_BLOB_MAIN}/docs/product/feature-map.md)`,
  );
  c = c.replaceAll(
    "](rfc/2026_04_002-async-http-client.md)",
    `](${GITHUB_BLOB_MAIN}/docs/rfc/2026_04_002-async-http-client.md)`,
  );
  c = c.replaceAll(
    "](rfc/2025_10_001-cloud-deployment-cli.md)",
    `](${GITHUB_BLOB_MAIN}/docs/rfc/2025_10_001-cloud-deployment-cli.md)`,
  );
  c = c.replaceAll(
    "[RFC-001](rfc/2025_10_001-cloud-deployment-cli.md)",
    `[RFC-001](${GITHUB_BLOB_MAIN}/docs/rfc/2025_10_001-cloud-deployment-cli.md)`,
  );

  c = c.replaceAll(
    "[the Supervaizer README](../README.md#5-connect-to-studio)",
    "[the Supervaizer README](README.md#5-connect-to-studio)",
  );

  c = c.replaceAll("](../SECURITY.md)", `](${GITHUB_BLOB_MAIN}/SECURITY.md)`);
  c = c.replaceAll(
    "[`SECURITY.md`](../SECURITY.md)",
    `[\`SECURITY.md\`](${GITHUB_BLOB_MAIN}/SECURITY.md)`,
  );

  const skillMigrate = `${githubTree(fileTag)}/skills/supervaizer-migrate/`;
  const skillIntegration = `${githubTree(fileTag)}/skills/supervaizer-integration/`;

  c = c.replaceAll(
    "[`skills/supervaizer-migrate/`](../skills/supervaizer-migrate/)",
    `[\`skills/supervaizer-migrate/\`](${skillMigrate})`,
  );
  c = c.replaceAll(
    "[`skills/supervaizer-integration/`](../skills/supervaizer-integration/)",
    `[\`skills/supervaizer-integration/\`](${skillIntegration})`,
  );
  c = c.replaceAll(
    "[supervaizer-migrate](../skills/supervaizer-migrate/)",
    `[supervaizer-migrate](${skillMigrate})`,
  );
  c = c.replaceAll(
    "[supervaizer-integration](../skills/supervaizer-integration/)",
    `[supervaizer-integration](${skillIntegration})`,
  );
  c = c.replaceAll(
    "[`skills/supervaizer-migrate/`](skills/supervaizer-migrate/)",
    `[\`skills/supervaizer-migrate/\`](${skillMigrate})`,
  );
  c = c.replaceAll(
    "[`skills/supervaizer-integration/`](skills/supervaizer-integration/)",
    `[\`skills/supervaizer-integration/\`](${skillIntegration})`,
  );

  return stripUploadFooter(c);
}

function transformReadme(content, fileTag) {
  let c = applySharedTransforms(content, fileTag);
  const tree = githubTree(fileTag);

  const replacements = [
    [
      /\| Was \(pre-2\.0\) \| Now \|\n\| --- \| --- \|\n[\s\S]*?\| `registration` \+ `POST \/a2a` \|\n\n/,
      "See [Upgrade to 2.0](/docs/supervaizer-controller/upgrade-to-2-0) for the rename table, removed APIs, and `supervaizer migrate`.\n\n",
    ],
    [
      "2. Coding-agent skills: [supervaizer-migrate](skills/supervaizer-migrate/) (existing agents) and [supervaizer-integration](skills/supervaizer-integration/) (new or incomplete integrations).",
      `2. Coding-agent skills: [supervaizer-migrate](${tree}/skills/supervaizer-migrate/) (existing agents) and [supervaizer-integration](${tree}/skills/supervaizer-integration/) (new or incomplete integrations).`,
    ],
    [
      "3. Contract docs: [2.0.0 release notes](docs/release_notes_v2_0_0.md), [Supervaizer concepts](docs/2026_05_SUPERVAIZER.md), [Protocols](docs/2026_05_PROTOCOLS.md), [feature map](docs/product/feature-map.md), [CHANGELOG Unreleased](docs/CHANGELOG.md), public guides at [docs.runwaize.com](https://docs.runwaize.com/docs/supervaizer-controller/), example [supervaize_hello_world](https://github.com/supervaize/supervaize_hello_world).",
      "3. Contract docs: [Upgrade to 2.0](/docs/supervaizer-controller/upgrade-to-2-0), [2.0.0 release notes](release_notes_v2_0_0.md), [Supervaizer concepts](2026_05_SUPERVAIZER.md), [Protocols](2026_05_PROTOCOLS.md), [CHANGELOG](CHANGELOG.md), public guides at [docs.runwaize.com](https://docs.runwaize.com/docs/supervaizer-controller/), example [supervaize_hello_world](https://github.com/supervaize/supervaize_hello_world).",
    ],
    [
      "- [Product feature map](docs/product/feature-map.md) — workflows, routes, and the pytest that covers each one",
      `- [Product feature map](${GITHUB_BLOB_MAIN}/docs/product/feature-map.md) — workflows, routes, and the pytest that covers each one`,
    ],
    [
      "- [Supervaizer concepts](docs/2026_05_SUPERVAIZER.md)",
      "- [Supervaizer concepts](2026_05_SUPERVAIZER.md)",
    ],
    [
      "- [Protocols: A2A, A2UI, AG-UI, and Supervaizer](docs/2026_05_PROTOCOLS.md)",
      "- [Protocols: A2A, A2UI, AG-UI, and Supervaizer](2026_05_PROTOCOLS.md)",
    ],
    [
      "- [CLI reference](docs/2025_08_CLI.md)",
      "- [CLI reference](2025_08_CLI.md)",
    ],
    [
      "- [API surfaces and authentication](docs/2025_08_REST_API.md)",
      "- [API surfaces and authentication](2025_08_REST_API.md)",
    ],
    [
      "- [Admin interface and workbench](docs/2025_08_ADMIN_README.md)",
      "- [Admin interface and workbench](2025_08_ADMIN_README.md)",
    ],
    [
      "- [Built-in local Hello World agent](src/supervaizer/examples/hello_world_agent.py)",
      `- [Built-in local Hello World agent](${GITHUB_BLOB_MAIN}/src/supervaizer/examples/hello_world_agent.py)`,
    ],
    [
      "- [Supervaizer integration skill](skills/supervaizer-integration/) — coding agent integrates an existing Python agent step by step",
      `- [Supervaizer integration skill](${tree}/skills/supervaizer-integration/) — coding agent integrates an existing Python agent step by step`,
    ],
    [
      "- [Supervaizer migrate skill](skills/supervaizer-migrate/) — upgrade pre-2.0 V2-prefixed agent source",
      `- [Supervaizer migrate skill](${tree}/skills/supervaizer-migrate/) — upgrade pre-2.0 V2-prefixed agent source`,
    ],
    [
      "- Local built-in implementation: [src/supervaizer/examples/hello_world_agent.py](src/supervaizer/examples/hello_world_agent.py)",
      `- Local built-in implementation: [hello_world_agent.py](${GITHUB_BLOB_MAIN}/src/supervaizer/examples/hello_world_agent.py)`,
    ],
    [
      "- Local server registration: [src/supervaizer/examples/local_server.py](src/supervaizer/examples/local_server.py)",
      `- Local server registration: [local_server.py](${GITHUB_BLOB_MAIN}/src/supervaizer/examples/local_server.py)`,
    ],
    [
      "See [Job Progress Events](docs/2026_05_SUPERVAIZER.md#job-progress-events).",
      "See [Job Progress Events](2026_05_SUPERVAIZER.md#job-progress-events).",
    ],
    [
      "The built-in [Hello World agent](src/supervaizer/examples/hello_world_agent.py) shows all three. [Supervaizer concepts](docs/2026_05_SUPERVAIZER.md) holds the full model.",
      `The built-in [Hello World agent](${GITHUB_BLOB_MAIN}/src/supervaizer/examples/hello_world_agent.py) shows all three. [Supervaizer concepts](2026_05_SUPERVAIZER.md) holds the full model.`,
    ],
    [
      "See [docs/2025_08_CLI.md](docs/2025_08_CLI.md#login).",
      "See [CLI login](2025_08_CLI.md#login).",
    ],
    [
      "see [docs/2026_10_BILLABLE_CONSUMPTION.md](docs/2026_10_BILLABLE_CONSUMPTION.md).",
      "see [Billable consumption](2026_10_BILLABLE_CONSUMPTION.md).",
    ],
    [
      "See [docs/2026_05_WORKSPACE_AGENT_GRANTS.md](docs/2026_05_WORKSPACE_AGENT_GRANTS.md).",
      "See [Workspace agent grants](2026_05_WORKSPACE_AGENT_GRANTS.md).",
    ],
    [
      "are in [docs/2026_05_SUPERVAIZER.md](docs/2026_05_SUPERVAIZER.md) and [docs/2026_05_PROTOCOLS.md](docs/2026_05_PROTOCOLS.md).",
      "are in [Supervaizer concepts](2026_05_SUPERVAIZER.md) and [Protocols](2026_05_PROTOCOLS.md).",
    ],
    [
      "See [docs/2025_08_CLI.md](docs/2025_08_CLI.md) for the full CLI reference and environment variables.",
      "See [CLI reference](2025_08_CLI.md) for the full CLI reference and environment variables.",
    ],
    [
      "are in the [CLI reference](docs/2025_08_CLI.md#deploy).",
      "are in the [CLI reference](2025_08_CLI.md#deploy).",
    ],
    [
      "- [Cloud deployment RFC](docs/rfc/2025_10_001-cloud-deployment-cli.md)",
      `- [Cloud deployment RFC](${GITHUB_BLOB_MAIN}/docs/rfc/2025_10_001-cloud-deployment-cli.md)`,
    ],
    [
      "- [Local Docker testing guide](docs/2025_10_LOCAL_TESTING.md)",
      `- [Local Docker testing guide](${GITHUB_BLOB_MAIN}/docs/2025_10_LOCAL_TESTING.md)`,
    ],
    [
      "See [docs/2025_08_ADMIN_README.md](docs/2025_08_ADMIN_README.md).",
      "See [Admin interface](2025_08_ADMIN_README.md).",
    ],
    [
      "This project is licensed under the [Mozilla Public License 2.0](LICENSE.md).",
      "This project is licensed under the [Mozilla Public License 2.0](https://github.com/supervaize/supervaizer/blob/main/LICENSE).",
    ],
  ];

  for (const [from, to] of replacements) {
    c = typeof from === "string" ? c.replaceAll(from, to) : c.replace(from, to);
  }

  return c;
}

function transformChangelog(content, fileTag) {
  let c = applySharedTransforms(content, fileTag);

  const replacement = `:::danger[Breaking release — Supervaizer 2.0.0]

Breaking for agent source (Python API and controller wire). **Studio 1.23.0+** supports Supervaizer 2.0.0. Supervaizer **&lt; 2.0** (1.x) is still supported. See [Upgrade to 2.0](/docs/supervaizer-controller/upgrade-to-2-0) and [\`release_notes_v2_0_0.md\`](release_notes_v2_0_0.md).

:::

What's new, with examples: [\`docs/release_notes_v2_0_0.md\`](release_notes_v2_0_0.md).`;

  c = c.replace(
    /## \[2\.0\.0\] - 2026-12-08\n\nWhat's new, with examples:[\s\S]*?See \[`docs\/release_notes_v2_0_0\.md`\]\(release_notes_v2_0_0\.md\)\.\n\n/,
    `## [2.0.0] - 2026-12-08\n\n${replacement}\n\n`,
  );

  return c;
}

function transformAdminReadme(content, fileTag) {
  let c = applySharedTransforms(content, fileTag);
  if (!c.includes(":::warning")) {
    c = c.replace(
      /(> \*\*Updated:\*\* 2026-10-11\n\n)/,
      `$1:::warning\n\nThis page covers the 1.x API. 1.x is still supported. For 2.0, see [Upgrade to 2.0](/docs/supervaizer-controller/upgrade-to-2-0).\n\n:::\n\n`,
    );
    c = c.replace(
      /(HTMX\/Alpine\/Tailwind loaded from CDNs\.\n\n)/,
      `$1In Supervaizer 2.0.0, workbench **Start/Stop** controls are removed. Inspect and follow jobs locally; start jobs with \`POST /a2a\`.\n\n`,
    );
  }
  return c;
}

function transformParameterValidation(content, fileTag) {
  let c = applySharedTransforms(content, fileTag);
  c = c.replace(
    /> \*\*Legacy\.\*\* These endpoints validate v1 `AgentMethod` fields and agent `Parameter` values on request\. Supervaizer v2 agents validate inside their `job\.start` surface and action handlers instead \(see \[2026_05_SUPERVAIZER\.md\]\(2026_05_SUPERVAIZER\.md\)\)\./,
    `:::warning\n\nThis page covers the 1.x API. 1.x is still supported. For 2.0, see [Upgrade to 2.0](/docs/supervaizer-controller/upgrade-to-2-0).\n\n:::\n\nThese endpoints validate v1 \`AgentMethod\` fields and agent \`Parameter\` values on request. Supervaizer 2.0 agents validate inside their \`job.start\` surface and action handlers instead (see [2026_05_SUPERVAIZER.md](2026_05_SUPERVAIZER.md)).`,
  );
  return c;
}

const PER_FILE = {
  "README.md": transformReadme,
  "CHANGELOG.md": transformChangelog,
  "2025_08_ADMIN_README.md": transformAdminReadme,
  "2025_08_PARAMETER_VALIDATION.md": transformParameterValidation,
  "2026_10_BILLABLE_CONSUMPTION.md": (c, t) => {
    let x = applySharedTransforms(c, t);
    x = x.replace(
      "supervaizer_v2_registration=registration",
      "registration=registration",
    );
    x = x.replace("- `V2ActionRequest` and the A2A routes", "- `ActionRequest` and the A2A routes");
    return x;
  },
  "2026_10_GUIDED_SETUP_CONTRACT.md": (c, t) => {
    let x = applySharedTransforms(c, t);
    x = x.replace(
      "and the untyped `V2ActionResult.setup_plan`",
      "and the untyped `ActionResult.setup_plan`",
    );
    return x;
  },
  "2026_10_SCHEDULED_START.md": (c, t) => {
    let x = applySharedTransforms(c, t);
    x = x.replace(
      "`build_v2_agent_registration` grows an optional",
      "`build_agent_registration` grows an optional",
    );
    return x;
  },
};

function transformContent(content, destFileName, fileTag) {
  const base = basename(destFileName);
  const fn = PER_FILE[base];
  if (fn) {
    return fn(content, fileTag);
  }
  return applySharedTransforms(content, fileTag);
}

function downloadSdk(tagName) {
  const workDir = join(tmpdir(), `supervaizer-sdk-fetch-${tagName.replace(/\//g, "_")}`);
  rmSync(workDir, { recursive: true, force: true });
  mkdirSync(workDir, { recursive: true });
  const tarball = join(workDir, "repo.tar.gz");
  const url = `https://github.com/${REPO}/archive/refs/tags/${tagName}.tar.gz`;
  console.log(`Downloading ${url} ...`);
  execSync(`curl -fsSL "${url}" -o "${tarball}"`, { stdio: "inherit" });
  execSync(`tar -xzf "${tarball}" -C "${workDir}" --strip-components=1`, {
    stdio: "inherit",
  });
  return workDir;
}

function writeTransformed(srcPath, destPath, logicalName) {
  const raw = readFileSync(srcPath, "utf-8");
  const out = transformContent(raw, logicalName, tag);
  mkdirSync(dirname(destPath), { recursive: true });
  writeFileSync(destPath, out, "utf-8");
}

function main() {
  const sdkRoot = downloadSdk(tag);

  const refDir = join(rootDir, "docs/supervaizer-controller/ref");
  const modelDir = join(rootDir, "docs/supervaizer-controller/model_reference");

  rmSync(refDir, { recursive: true, force: true });
  rmSync(modelDir, { recursive: true, force: true });
  mkdirSync(refDir, { recursive: true });
  mkdirSync(modelDir, { recursive: true });

  const docsDir = join(sdkRoot, "docs");
  for (const name of readdirSync(docsDir)) {
    const src = join(docsDir, name);
    if (name.endsWith(".md") && statSync(src).isFile()) {
      writeTransformed(src, join(refDir, name), name);
    }
  }

  for (const name of [
    "README.md",
    "CODE_OF_CONDUCT.md",
    "CONTRIBUTING.md",
    "LICENSE.md",
  ]) {
    const src = join(sdkRoot, name);
    if (existsSync(src)) {
      writeTransformed(src, join(refDir, name), name);
    }
  }

  const modelSrc = join(docsDir, "model_reference");
  if (existsSync(modelSrc)) {
    for (const name of readdirSync(modelSrc)) {
      if (name.endsWith(".md")) {
        writeTransformed(
          join(modelSrc, name),
          join(modelDir, name),
          `model_reference/${name}`,
        );
      }
    }
  }

  console.log(
    `✓ Fetched Supervaizer SDK docs (${tag}) into docs/supervaizer-controller/ref/ and model_reference/`,
  );
}

main();