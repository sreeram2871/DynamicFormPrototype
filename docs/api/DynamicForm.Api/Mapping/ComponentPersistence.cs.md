# ComponentPersistence.cs

Source: [ComponentPersistence.cs](../../../../api/DynamicForm.Api/Mapping/ComponentPersistence.cs). Baseline: `f54cfa42762475f8f040d49259c6c5dd87619009`.

## 1. Overview
Validates standalone reusable component submissions, validates child values shared with grid rows, applies validated instances to tracked records and merges serialized child values.

## 2. Dependencies and consumers
System.Text.Json; Data, Dtos and Models. RecordController invokes ValidateAsync and Apply in both static/dynamic modes, merges grid errors, saves once. GridPersistence calls ValidateValuesAsync and MergeValues. ComponentApiOptions validates configured API choices. AppDbContext tracks FormComponentValues; see [entity](../Models/FormComponentValue.cs.md).

## 3. Detailed source breakdown
### ValidateAsync(JsonElement root, List<ComponentValueDto>? submitted, AppDbContext db, int tenantId, CancellationToken cancellationToken, FormRecord record)
Returns ordinal Dictionary<string,string[]> errors. Null submitted returns immediately (legacy compatibility). Reads trusted root.fields with type component into ordinal keyed dictionary; seen instances use ordinal-ignore-case.
For each component reject null, blank/over-100 InstanceKey, duplicate key, unknown exact configured key, blank/over-100 ComponentKey, mismatching definition or null Values; error key components and message "Unknown, duplicate or invalid component instance." Continue to next item. Check existing record.ComponentValues for case-insensitive same instance ID with nonnull GridKey or different exact instance spelling; error at instance key "Component identifier is already owned by another instance." Otherwise await ValidateValuesAsync using configured required flag. After loop, configured required instances absent from seen receive "Required component was not submitted." Return errors. Seen insertion occurs within validation expression before later checks, so order matters.

### ValidateValuesAsync(JsonElement root, string componentKey, string prefix, Dictionary<string,string?> values, bool required, Dictionary<string,string[]> errors, AppDbContext db, int tenantId, CancellationToken cancellationToken)
Internal static async Task. Reads definition fields into ordinal dictionary. Unknown submitted child keys get errors[prefix+"."+key] = ["Unknown component field."]. Instance is active if required or any submitted value nonblank. For each configured field, read submitted value if present; blank values trigger required message only when active and field required, then continue. Nonblank value length >4000 yields length error; otherwise dataSource has precedence and calls ComponentApiOptions.ValidateAsync; otherwise configured options must contain exact string. Error dictionary assignments can overwrite an existing entry at same key. No persistence.

### Apply(FormRecord record, List<ComponentValueDto>? submitted, AppDbContext db)
Iterates submitted ?? []. Finds first standalone row with GridKey null and exact InstanceKey. If all submitted values whitespace/null (including empty dictionary), removes existing from record collection and DbSet if present, then continues. Otherwise creates new FormComponentValue if absent with tenant, record ID, component key and instance key; adds to record navigation. Calls MergeValues. No SaveChanges or repeated database save.

### MergeValues(FormComponentValue existing, string componentKey, Dictionary<string,string?> submitted)
Internal static void. If ComponentKey unchanged, deserialize existing ValuesJson or fallback empty dictionary when JSON null; otherwise start fresh dictionary. Set existing.ComponentKey. Loop submitted entries and assign each key/value (including null), retaining keys omitted from submitted when same definition. Serialize back to ValuesJson. GridPersistence uses this same merge behavior.

### Distinguish inputs
| Input | Current behavior |
|---|---|
| Null component list | Skip standalone validation and apply |
| Empty list | Required configured instances can fail validation; no application loop |
| Omitted individual instance | Not removed by Apply |
| Explicit all-blank optional instance | Existing standalone removed after validation |
| Populated instance | Create or merge |
| Changed definition | Reset dictionary in MergeValues |

## 4. Refactoring changes
Whitespace only: remove blank lines after XML summaries before ValidateAsync and Apply; expand null guard to two lines; wrap existing standalone lookup; expand merge foreach body to separate line. No validation or mutation changes.

## 5. Edge cases and gotchas
Null versus empty collection differs. Unknown keys are not silently dropped during validation. Requiredness of an optional instance activates when any submitted value is nonblank. Dictionary null values differ from omitted keys; no JSON exception catch. Component ID ownership is checked case-insensitively, matching uses exact casing; grid rows are excluded from standalone apply. Helpers expect trusted config and validated data; caller commits.

## 6. Deferred improvements (not implemented)
Changing omitted required-component behavior, child-key pruning, partial updates, duplicate handling, JSON parsing policy or ownership checks would alter existing behavior.

## 7. Verification
Static comparison against baseline; runtime build, database and HTTP checks not executed here. See [module checklist](README.md).
