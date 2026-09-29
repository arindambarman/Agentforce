// Deploys the Market_Research_Tunnel Named Credential to a Salesforce org.
// The shared secret is read from .secrets/agent-secret (gitignored) and written only to a
// gitignored mdapi folder, so it never enters version control.
//
// Usage: node scripts/tunnel/deploy-named-credential.mjs <https-tunnel-url> [org-alias]
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const [url, org = "wealthdev"] = process.argv.slice(2);
if (!url || !/^https:\/\/[^/\s]+$/.test(url)) {
  console.error("Pass the tunnel base URL, for example https://something.trycloudflare.com (no trailing slash).");
  process.exit(1);
}

const root = resolve(import.meta.dirname, "..", "..");
const secret = readFileSync(join(root, ".secrets", "agent-secret"), "utf8").trim();

const out = join(root, ".secrets", "mdapi");
mkdirSync(join(out, "namedCredentials"), { recursive: true });

writeFileSync(
  join(out, "package.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>
<Package xmlns="http://soap.sforce.com/2006/04/metadata">
    <types><members>Market_Research_Tunnel</members><name>NamedCredential</name></types>
    <version>65.0</version>
</Package>
`,
);

writeFileSync(
  join(out, "namedCredentials", "Market_Research_Tunnel.namedCredential"),
  `<?xml version="1.0" encoding="UTF-8"?>
<NamedCredential xmlns="http://soap.sforce.com/2006/04/metadata">
    <label>Market Research Tunnel</label>
    <endpoint>${url}</endpoint>
    <principalType>NamedUser</principalType>
    <protocol>Password</protocol>
    <username>salesforce</username>
    <password>${secret}</password>
    <allowMergeFieldsInBody>false</allowMergeFieldsInBody>
    <allowMergeFieldsInHeader>false</allowMergeFieldsInHeader>
    <generateAuthorizationHeader>true</generateAuthorizationHeader>
</NamedCredential>
`,
);

execFileSync("sf", ["project", "deploy", "start", "--metadata-dir", out, "--target-org", org, "--wait", "10"], {
  stdio: "inherit",
  shell: true,
});
