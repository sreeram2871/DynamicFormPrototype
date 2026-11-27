# FormRecordMapping.cs

Source: [FormRecordMapping.cs](../../../../api/DynamicForm.Api/Mapping/FormRecordMapping.cs). Baseline: `f54cfa42762475f8f040d49259c6c5dd87619009`.

## 1. Overview
Maps the tracked or read-only form aggregate to its response, and applies validated save DTO values to tracked records. Separates static data, dynamic values, standalone components and grid collections.

## 2. Dependencies and consumers
System.Text.Json, Models and Dtos. RecordController.Get includes DynamicFieldValues and ComponentValues before mapping. Put loads tracked aggregate, validates, calls ApplyTo, ComponentPersistence.Apply, GridPersistence.Apply, SaveChangesAsync, then ToDto. GridPersistence.ToDtos provides grid projections. [FormRecord](../Models/FormRecord.cs.md) and [SaveRecordDto](../Dtos/SaveRecordDto.cs.md) describe the model/contract.

## 3. Detailed source breakdown
### ToDto(this FormRecord record, IReadOnlyList<DynamicFieldDefinition> definitions)
Returns FormRecordDto with Name, Category, CategoryId, CategoryDependentOptionId, StudentStatus and Priority in the declared response order.
- For each supplied definition, creates DynamicFieldDto with Label, Type, first matching saved value by definition Id (or null), and Format; materializes the list in input definition order.
- Filters ComponentValues to GridKey null, projects ComponentKey, InstanceKey and a deserialized Dictionary<string,string?> (JSON null falls back to new empty dictionary), materializes list. Does not filter keys to current metadata.
- Calls GridPersistence.ToDtos for grid-owned rows. Does not expose storage record ID or tenant ID.

### ApplyTo(this SaveRecordDto dto, FormRecord record, int tenantId, IReadOnlyList<DynamicFieldDefinition> applicableDefinitions, bool includeDynamicFields)
Assigns six static fields in source order (Name, Category, CategoryId, CategoryDependentOptionId, StudentStatus, Priority). If includeDynamicFields is false returns immediately, leaving dynamic values intact. Otherwise loops dto.DynamicFields ?? []. Looks up first applicable definition with ordinal label equality; skips absent definitions. Finds first existing value by definition ID; if absent creates DynamicFieldValue with definition ID and tenant, adds to record navigation (EF relationship fix-up handles owning record when tracked). Assigns Value exactly, including null. Does not delete hidden or omitted fields, or call SaveChanges. Validation and tenant selection are upstream.

### Flow
GET: loaded aggregate + tenant definitions → ToDto → response.
PUT: validated DTO + tracked aggregate → ApplyTo → standalone/grid Apply → controller SaveChangesAsync → response mapping.

## 4. Refactoring changes
No source change. Existing LINQ projections, collection handling and mutation order are preserved.

## 5. Edge cases and gotchas
ToDto projects all supplied definitions, not just visible ones. Missing row and null stored value may produce same response. Malformed stored JSON may throw; null JSON dictionary fallback does not catch malformed JSON. Repeated submitted labels can update the same stored row in loop order if upstream permits. Hidden values are deliberately retained. Static mode still updates base fields. No independent database commit.

## 6. Deferred improvements (not implemented)
Replacing FirstOrDefault loops with dictionaries could alter duplicate behavior, exception timing or ordering; extracting projection methods or changing JSON handling needs independent tests.

## 7. Verification
Static comparison against baseline; runtime build, database and HTTP checks not executed here. See [module checklist](README.md).
