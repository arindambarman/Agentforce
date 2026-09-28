# wealth-demo: Salesforce project conventions

## Environment
- Source API version: 65.0 (keep in sync with `sfdx-project.json` and `manifest/package.xml`).
- Target org alias: `wealthdev` (Developer Edition). Never point tools at production.
- Salesforce DX MCP server is configured in `.mcp.json` and limited to `wealthdev`.

## Rules
- Show metadata or Apex to the user before deploying, and say which org it goes to.
- Run relevant Apex tests before deploying; aim for 90%+ coverage on new classes.
- Bulkify all Apex (no SOQL/DML in loops). Use `with sharing` unless told otherwise.
- Custom objects/fields use `Snake_Case__c` with a label; picklists are restricted.
- Put one class per file with a matching `*Test` class in `force-app/main/default/classes`.
- Never commit auth files, `.sf/`, `.sfdx/`, or client secrets.
- Ask before running destructive data operations (delete, bulk update).

## Useful commands
- `sf org list`
- `sf project deploy start --source-dir force-app --target-org wealthdev`
- `sf project retrieve start --manifest manifest/package.xml`
- `sf apex run test --test-level RunLocalTests --target-org wealthdev --result-format human`
