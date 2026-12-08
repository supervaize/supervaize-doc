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

const EXPECTED_DOCS_MD = [
  "2025_08_ADMIN_README.md",
  "2025_08_CLI.md",
  "2025_08_PARAMETER_VALIDATION.md",
  "2025_08_PERSISTENCE.md",
  "2025_08_REST_API.md",
  "2025_10_LOCAL_TESTING.md",
  "2026_05_PROTOCOLS.md",
  "2026_05_SUPERVAIZER.md",
  "2026_05_SUPERVAIZER_v2.md",
  "2026_05_WORKSPACE_AGENT_GRANTS.md",
  "2026_07_SECURITY_REVIEW.md",
  "2026_10_BILLABLE_CONSUMPTION.md",
  "2026_10_GUIDED_SETUP_CONTRACT.md",
  "2026_10_SCHEDULED_START.md",
  "CHANGELOG.md",
  "release_notes_v1_14_0.md",
  "release_notes_v2_0_0.md",
];

const EXPECTED_ROOT_MD = [
  "README.md",
  "CODE_OF_CONDUCT.md",
  "CONTRIBUTING.md",
  "LICENSE.md",
];

const EXPECTED_MODEL_MD = ["model_core.md", "model_extra.md"];

const PATCH_FAIL =
  "If the SDK fixed it upstream, delete the patch; otherwise update it.";

function patchError(id, file) {
  return `SDK docs changed: patch ${id} no longer matches ${file}. ${PATCH_FAIL}`;
}

function countMatches(content, from) {
  if (typeof from === "string") {
    let count = 0;
    let i = 0;
    while ((i = content.indexOf(from, i)) !== -1) {
      count += 1;
      i += from.length;
    }
    return count;
  }
  const flags = from.flags.includes("g") ? from.flags : `${from.flags}g`;
  const re = new RegExp(from.source, flags);
  return [...content.matchAll(re)].length;
}

function applyPatch(content, patch, fileTag) {
  const matches = countMatches(content, patch.from);
  if (matches === 0) {
    return { content, matches: 0 };
  }
  const to =
    typeof patch.to === "function" ? patch.to(fileTag) : patch.to;
  let next = content;
  if (typeof patch.from === "string") {
    next = next.replaceAll(patch.from, to);
  } else {
    next = next.replace(patch.from, to);
  }
  return { content: next, matches };
}

class PatchRegistry {
  /** @type {Map<string, { scope: string, file?: string, total: number }>} */
  #meta = new Map();

  define(id, scope, file) {
    this.#meta.set(id, { scope, file, total: 0 });
  }

  record(id, matches) {
    const entry = this.#meta.get(id);
    if (!entry) {
      throw new Error(`Internal error: unregistered patch ${id}`);
    }
    entry.total += matches;
  }

  failures() {
    const errors = [];
    for (const [id, entry] of this.#meta) {
      if (entry.total > 0) {
        continue;
      }
      const file =
        entry.scope === "shared" ? "(all files)" : entry.file ?? "(unknown)";
      errors.push(patchError(id, file));
    }
    return errors;
  }
}

function sharedPatches() {
  return [
    {
      id: "strip-upload-footer",
      from: /\n*\*Uploaded on[^\n]*\s*$/s,
      to: "\n",
    },
    {
      id: "link-product-feature-map",
      from: "](product/feature-map.md)",
      to: `](${GITHUB_BLOB_MAIN}/docs/product/feature-map.md)`,
    },
    {
      id: "link-rfc-async-http",
      from: "](rfc/2026_04_002-async-http-client.md)",
      to: `](${GITHUB_BLOB_MAIN}/docs/rfc/2026_04_002-async-http-client.md)`,
    },
    {
      id: "link-rfc-cloud-deploy",
      from: "](rfc/2025_10_001-cloud-deployment-cli.md)",
      to: `](${GITHUB_BLOB_MAIN}/docs/rfc/2025_10_001-cloud-deployment-cli.md)`,
    },
    {
      id: "link-readme-connect-studio",
      from: "[the Supervaizer README](../README.md#5-connect-to-studio)",
      to: "[the Supervaizer README](README.md#5-connect-to-studio)",
    },
    {
      id: "link-security-md-paren",
      from: "](../SECURITY.md)",
      to: `](${GITHUB_BLOB_MAIN}/SECURITY.md)`,
    },
    {
      id: "link-skills-migrate-changelog",
      from: "[`skills/supervaizer-migrate/`](../skills/supervaizer-migrate/)",
      to: (t) =>
        `[\`skills/supervaizer-migrate/\`](${githubTree(t)}/skills/supervaizer-migrate/)`,
    },
    {
      id: "link-skills-integration-changelog",
      from: "[`skills/supervaizer-integration/`](../skills/supervaizer-integration/)",
      to: (t) =>
        `[\`skills/supervaizer-integration/\`](${githubTree(t)}/skills/supervaizer-integration/)`,
    },
  ];
}

function perFilePatches() {
  const tree = (t) => githubTree(t);
  return {
    "README.md": [
      {
        id: "readme-drop-rename-table",
        from: /\| Was \(pre-2\.0\) \| Now \|\n\| --- \| --- \|\n[\s\S]*?\| `registration` \+ `POST \/a2a` \|\n\n/,
        to: "See [Upgrade to 2.0](/docs/supervaizer-controller/upgrade-to-2-0) for the rename table, removed APIs, and `supervaizer migrate`.\n\n",
      },
      {
        id: "readme-coding-agent-skills",
        from: "2. Coding-agent skills: [supervaizer-migrate](skills/supervaizer-migrate/) (existing agents) and [supervaizer-integration](skills/supervaizer-integration/) (new or incomplete integrations).",
        to: (t) =>
          `2. Coding-agent skills: [supervaizer-migrate](${tree(t)}/skills/supervaizer-migrate/) (existing agents) and [supervaizer-integration](${tree(t)}/skills/supervaizer-integration/) (new or incomplete integrations).`,
      },
      {
        id: "readme-contract-docs-line",
        from: "3. Contract docs: [2.0.0 release notes](docs/release_notes_v2_0_0.md), [Supervaizer concepts](docs/2026_05_SUPERVAIZER.md), [Protocols](docs/2026_05_PROTOCOLS.md), [feature map](docs/product/feature-map.md), [CHANGELOG Unreleased](docs/CHANGELOG.md), public guides at [docs.runwaize.com](https://docs.runwaize.com/docs/supervaizer-controller/), example [supervaize_hello_world](https://github.com/supervaize/supervaize_hello_world).",
        to: "3. Contract docs: [Upgrade to 2.0](/docs/supervaizer-controller/upgrade-to-2-0), [2.0.0 release notes](release_notes_v2_0_0.md), [Supervaizer concepts](2026_05_SUPERVAIZER.md), [Protocols](2026_05_PROTOCOLS.md), [CHANGELOG](CHANGELOG.md), public guides at [docs.runwaize.com](https://docs.runwaize.com/docs/supervaizer-controller/), example [supervaize_hello_world](https://github.com/supervaize/supervaize_hello_world).",
      },
      {
        id: "readme-start-feature-map",
        from: "- [Product feature map](docs/product/feature-map.md) — workflows, routes, and the pytest that covers each one",
        to: `- [Product feature map](${GITHUB_BLOB_MAIN}/docs/product/feature-map.md) — workflows, routes, and the pytest that covers each one`,
      },
      {
        id: "readme-start-concepts",
        from: "- [Supervaizer concepts](docs/2026_05_SUPERVAIZER.md)",
        to: "- [Supervaizer concepts](2026_05_SUPERVAIZER.md)",
      },
      {
        id: "readme-start-protocols",
        from: "- [Protocols: A2A, A2UI, AG-UI, and Supervaizer](docs/2026_05_PROTOCOLS.md)",
        to: "- [Protocols: A2A, A2UI, AG-UI, and Supervaizer](2026_05_PROTOCOLS.md)",
      },
      {
        id: "readme-start-cli",
        from: "- [CLI reference](docs/2025_08_CLI.md)",
        to: "- [CLI reference](2025_08_CLI.md)",
      },
      {
        id: "readme-start-rest-api",
        from: "- [API surfaces and authentication](docs/2025_08_REST_API.md)",
        to: "- [API surfaces and authentication](2025_08_REST_API.md)",
      },
      {
        id: "readme-start-admin",
        from: "- [Admin interface and workbench](docs/2025_08_ADMIN_README.md)",
        to: "- [Admin interface and workbench](2025_08_ADMIN_README.md)",
      },
      {
        id: "readme-start-hello-world-agent",
        from: "- [Built-in local Hello World agent](src/supervaizer/examples/hello_world_agent.py)",
        to: `- [Built-in local Hello World agent](${GITHUB_BLOB_MAIN}/src/supervaizer/examples/hello_world_agent.py)`,
      },
      {
        id: "readme-start-integration-skill",
        from: "- [Supervaizer integration skill](skills/supervaizer-integration/) — coding agent integrates an existing Python agent step by step",
        to: (t) =>
          `- [Supervaizer integration skill](${tree(t)}/skills/supervaizer-integration/) — coding agent integrates an existing Python agent step by step`,
      },
      {
        id: "readme-start-migrate-skill",
        from: "- [Supervaizer migrate skill](skills/supervaizer-migrate/) — upgrade pre-2.0 V2-prefixed agent source",
        to: (t) =>
          `- [Supervaizer migrate skill](${tree(t)}/skills/supervaizer-migrate/) — upgrade pre-2.0 V2-prefixed agent source`,
      },
      {
        id: "readme-local-hello-impl",
        from: "- Local built-in implementation: [src/supervaizer/examples/hello_world_agent.py](src/supervaizer/examples/hello_world_agent.py)",
        to: `- Local built-in implementation: [hello_world_agent.py](${GITHUB_BLOB_MAIN}/src/supervaizer/examples/hello_world_agent.py)`,
      },
      {
        id: "readme-local-server",
        from: "- Local server registration: [src/supervaizer/examples/local_server.py](src/supervaizer/examples/local_server.py)",
        to: `- Local server registration: [local_server.py](${GITHUB_BLOB_MAIN}/src/supervaizer/examples/local_server.py)`,
      },
      {
        id: "readme-job-progress-events",
        from: "See [Job Progress Events](docs/2026_05_SUPERVAIZER.md#job-progress-events).",
        to: "See [Job Progress Events](2026_05_SUPERVAIZER.md#job-progress-events).",
      },
      {
        id: "readme-hello-world-inline",
        from: "The built-in [Hello World agent](src/supervaizer/examples/hello_world_agent.py) shows all three. [Supervaizer concepts](docs/2026_05_SUPERVAIZER.md) holds the full model.",
        to: `The built-in [Hello World agent](${GITHUB_BLOB_MAIN}/src/supervaizer/examples/hello_world_agent.py) shows all three. [Supervaizer concepts](2026_05_SUPERVAIZER.md) holds the full model.`,
      },
      {
        id: "readme-cli-login",
        from: "See [docs/2025_08_CLI.md](docs/2025_08_CLI.md#login).",
        to: "See [CLI login](2025_08_CLI.md#login).",
      },
      {
        id: "readme-billable-link",
        from: "see [docs/2026_10_BILLABLE_CONSUMPTION.md](docs/2026_10_BILLABLE_CONSUMPTION.md).",
        to: "see [Billable consumption](2026_10_BILLABLE_CONSUMPTION.md).",
      },
      {
        id: "readme-workspace-grants",
        from: "See [docs/2026_05_WORKSPACE_AGENT_GRANTS.md](docs/2026_05_WORKSPACE_AGENT_GRANTS.md).",
        to: "See [Workspace agent grants](2026_05_WORKSPACE_AGENT_GRANTS.md).",
      },
      {
        id: "readme-concepts-protocols",
        from: "are in [docs/2026_05_SUPERVAIZER.md](docs/2026_05_SUPERVAIZER.md) and [docs/2026_05_PROTOCOLS.md](docs/2026_05_PROTOCOLS.md).",
        to: "are in [Supervaizer concepts](2026_05_SUPERVAIZER.md) and [Protocols](2026_05_PROTOCOLS.md).",
      },
      {
        id: "readme-cli-reference",
        from: "See [docs/2025_08_CLI.md](docs/2025_08_CLI.md) for the full CLI reference and environment variables.",
        to: "See [CLI reference](2025_08_CLI.md) for the full CLI reference and environment variables.",
      },
      {
        id: "readme-cli-deploy",
        from: "are in the [CLI reference](docs/2025_08_CLI.md#deploy).",
        to: "are in the [CLI reference](2025_08_CLI.md#deploy).",
      },
      {
        id: "readme-rfc-link",
        from: "- [Cloud deployment RFC](docs/rfc/2025_10_001-cloud-deployment-cli.md)",
        to: `- [Cloud deployment RFC](${GITHUB_BLOB_MAIN}/docs/rfc/2025_10_001-cloud-deployment-cli.md)`,
      },
      {
        id: "readme-local-testing",
        from: "- [Local Docker testing guide](docs/2025_10_LOCAL_TESTING.md)",
        to: `- [Local Docker testing guide](${GITHUB_BLOB_MAIN}/docs/2025_10_LOCAL_TESTING.md)`,
      },
      {
        id: "readme-admin-link",
        from: "See [docs/2025_08_ADMIN_README.md](docs/2025_08_ADMIN_README.md).",
        to: "See [Admin interface](2025_08_ADMIN_README.md).",
      },
      {
        id: "readme-license",
        from: "This project is licensed under the [Mozilla Public License 2.0](LICENSE.md).",
        to: "This project is licensed under the [Mozilla Public License 2.0](https://github.com/supervaize/supervaizer/blob/main/LICENSE).",
      },
    ],
    "CHANGELOG.md": [
      {
        id: "changelog-2-0-danger-admonition",
        from: /## \[2\.0\.0\] - 2026-12-08\n\nWhat's new, with examples:[\s\S]*?See \[`docs\/release_notes_v2_0_0\.md`\]\(release_notes_v2_0_0\.md\)\.\n\n/,
        to: `## [2.0.0] - 2026-12-08

:::danger[Breaking release — Supervaizer 2.0.0]

Breaking for agent source (Python API and controller wire). **Studio 1.23.0+** supports Supervaizer 2.0.0. Supervaizer **&lt; 2.0** (1.x) is still supported. See [Upgrade to 2.0](/docs/supervaizer-controller/upgrade-to-2-0) and [\`release_notes_v2_0_0.md\`](release_notes_v2_0_0.md).

:::

What's new, with examples: [\`docs/release_notes_v2_0_0.md\`](release_notes_v2_0_0.md).

`,
      },
    ],
    "2025_08_ADMIN_README.md": [
      {
        id: "admin-1x-warning-admonition",
        from: /(> \*\*Updated:\*\* 2026-10-11\n\n)/,
        to: `$1:::warning

This page covers the 1.x API. 1.x is still supported. For 2.0, see [Upgrade to 2.0](/docs/supervaizer-controller/upgrade-to-2-0).

:::

`,
      },
      {
        id: "admin-workbench-2-0-note",
        from: /(HTMX\/Alpine\/Tailwind loaded from CDNs\.\n\n)/,
        to: `$1In Supervaizer 2.0.0, workbench **Start/Stop** controls are removed. Inspect and follow jobs locally; start jobs with \`POST /a2a\`.

`,
      },
    ],
    "2025_08_PARAMETER_VALIDATION.md": [
      {
        id: "parameter-validation-legacy-callout",
        from: /> \*\*Legacy\.\*\* These endpoints validate v1 `AgentMethod` fields and agent `Parameter` values on request\. Supervaizer v2 agents validate inside their `job\.start` surface and action handlers instead \(see \[2026_05_SUPERVAIZER\.md\]\(2026_05_SUPERVAIZER\.md\)\)\./,
        to: `:::warning

This page covers the 1.x API. 1.x is still supported. For 2.0, see [Upgrade to 2.0](/docs/supervaizer-controller/upgrade-to-2-0).

:::

These endpoints validate v1 \`AgentMethod\` fields and agent \`Parameter\` values on request. Supervaizer 2.0 agents validate inside their \`job.start\` surface and action handlers instead (see [2026_05_SUPERVAIZER.md](2026_05_SUPERVAIZER.md)).`,
      },
    ],
    "2026_10_BILLABLE_CONSUMPTION.md": [
      {
        id: "billable-registration-kwarg",
        from: "supervaizer_v2_registration=registration",
        to: "registration=registration",
      },
      {
        id: "billable-action-request-name",
        from: "- `V2ActionRequest` and the A2A routes",
        to: "- `ActionRequest` and the A2A routes",
      },
    ],
    "2026_10_GUIDED_SETUP_CONTRACT.md": [
      {
        id: "guided-setup-action-result-name",
        from: "and the untyped `V2ActionResult.setup_plan`",
        to: "and the untyped `ActionResult.setup_plan`",
      },
    ],
    "2026_10_SCHEDULED_START.md": [
      {
        id: "scheduled-start-build-registration-name",
        from: "`build_v2_agent_registration` grows an optional",
        to: "`build_agent_registration` grows an optional",
      },
    ],
  };
}

function buildRegistry() {
  const registry = new PatchRegistry();
  const shared = sharedPatches();
  const perFile = perFilePatches();

  for (const patch of shared) {
    registry.define(patch.id, "shared");
  }
  for (const [file, patches] of Object.entries(perFile)) {
    for (const patch of patches) {
      registry.define(patch.id, "file", file);
    }
  }
  return { registry, shared, perFile };
}

function transformContent(raw, destFileName, fileTag, registry, shared, perFile) {
  const base = basename(destFileName);
  let content = raw;

  for (const patch of shared) {
    const { content: next, matches } = applyPatch(content, patch, fileTag);
    registry.record(patch.id, matches);
    content = next;
  }

  const filePatches = perFile[base];
  if (filePatches) {
    for (const patch of filePatches) {
      const { content: next, matches } = applyPatch(content, patch, fileTag);
      registry.record(patch.id, matches);
      content = next;
    }
  }

  return content;
}

function assertExpectedFiles(sdkRoot, docsDir) {
  const missing = [];
  for (const name of EXPECTED_DOCS_MD) {
    if (!existsSync(join(docsDir, name))) {
      missing.push(`docs/${name}`);
    }
  }
  for (const name of EXPECTED_ROOT_MD) {
    if (!existsSync(join(sdkRoot, name))) {
      missing.push(name);
    }
  }
  for (const name of EXPECTED_MODEL_MD) {
    if (!existsSync(join(docsDir, "model_reference", name))) {
      missing.push(`docs/model_reference/${name}`);
    }
  }

  const perFile = perFilePatches();
  for (const file of Object.keys(perFile)) {
    if (file === "README.md" || EXPECTED_ROOT_MD.includes(file)) {
      if (!existsSync(join(sdkRoot, file))) {
        missing.push(file);
      }
    } else if (!existsSync(join(docsDir, file))) {
      missing.push(`docs/${file}`);
    }
  }

  if (missing.length > 0) {
    console.error("SDK docs changed: expected file(s) missing from tarball:");
    for (const m of missing) {
      console.error(`  - ${m}`);
    }
    console.error(PATCH_FAIL);
    process.exit(1);
  }
}

function downloadSdk(tagName) {
  const workDir = join(
    tmpdir(),
    `supervaizer-sdk-fetch-${tagName.replace(/\//g, "_")}`,
  );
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

function failOnPatchDrift(registry) {
  const failures = registry.failures();
  if (failures.length === 0) {
    return;
  }
  console.error("SDK docs patch validation failed:");
  for (const line of failures) {
    console.error(line);
  }
  process.exit(1);
}

function main() {
  const { registry, shared, perFile } = buildRegistry();
  const sdkRoot = downloadSdk(tag);
  const docsDir = join(sdkRoot, "docs");

  assertExpectedFiles(sdkRoot, docsDir);

  const refDir = join(rootDir, "docs/supervaizer-controller/ref");
  const modelDir = join(rootDir, "docs/supervaizer-controller/model_reference");

  rmSync(refDir, { recursive: true, force: true });
  rmSync(modelDir, { recursive: true, force: true });
  mkdirSync(refDir, { recursive: true });
  mkdirSync(modelDir, { recursive: true });

  for (const name of EXPECTED_DOCS_MD) {
    const src = join(docsDir, name);
    const dest = join(refDir, name);
    const raw = readFileSync(src, "utf-8");
    writeTransformed(registry, shared, perFile, raw, dest, name);
  }

  for (const name of EXPECTED_ROOT_MD) {
    const src = join(sdkRoot, name);
    const dest = join(refDir, name);
    const raw = readFileSync(src, "utf-8");
    writeTransformed(registry, shared, perFile, raw, dest, name);
  }

  for (const name of EXPECTED_MODEL_MD) {
    const src = join(docsDir, "model_reference", name);
    const dest = join(modelDir, name);
    const raw = readFileSync(src, "utf-8");
    writeTransformed(
      registry,
      shared,
      perFile,
      raw,
      dest,
      `model_reference/${name}`,
    );
  }

  failOnPatchDrift(registry);

  console.log(
    `✓ Fetched Supervaizer SDK docs (${tag}) into docs/supervaizer-controller/ref/ and model_reference/`,
  );
}

function writeTransformed(registry, shared, perFile, raw, destPath, logicalName) {
  const out = transformContent(
    raw,
    logicalName,
    tag,
    registry,
    shared,
    perFile,
  );
  mkdirSync(dirname(destPath), { recursive: true });
  writeFileSync(destPath, out, "utf-8");
}

main();