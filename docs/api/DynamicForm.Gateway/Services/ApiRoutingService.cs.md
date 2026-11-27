# ApiRoutingService.cs — Route lookup and target construction

## 1. Overview
Resolves an active tenant-specific API Master record and constructs an approved URI. Separates destination selection from network forwarding.

## 2. Dependencies
Imports gateway data, EF Core, Microsoft.AspNetCore.WebUtilities (QueryHelpers), and regular expressions. Primary constructor receives GatewayDbContext db and IConfiguration config. [Program.cs](../Program.cs.md) calls both public methods and forwards a successful URI to [ApiProxyService](ApiProxyService.cs.md). [appsettings.json](../appsettings.json.md) supplies allowed origins.

## 3. Detailed breakdown (source order)
### ResolveAsync(int tenant, string code, string method, CancellationToken ct)
Returns Task<ApiMaster?>. Accesses db.ApiMaster, applies AsNoTracking for read-only query materialization and SingleOrDefaultAsync with all four predicates: TenantId equals tenant, ApiCode equals code, HttpMethod equals method, IsActive true. Passes ct to EF. A single match is returned; no match gives null; multiple matches throw. SQL collation determines database string equality. No fallback tenant or cache is present.

### BuildTarget(ApiMaster route, IQueryCollection query)
Returns named tuple (Uri? Uri, int Status, string? Error). No HTTP call or database write occurs here.
1. Copy route.TargetUrl to local url. Create case-insensitive HashSet<string> consumed to remember query keys used in path substitution.
2. Regex.Matches finds placeholders consisting of a letter followed by letters/digits/underscore inside braces. Iterates matches from the original URL. Extract token.Groups[1].Value as key.
3. The short-circuit guard accepts only literal parentCategoryId or id; query must contain exactly one value parseable as a positive int. Otherwise return (null,400,"Invalid path parameter"). int.TryParse uses existing culture defaults; conversion back to text uses invariant culture.
4. url.Replace substitutes each occurrence of the token with the parsed integer text. consumed.Add(key) prevents forwarding the same path input as a query parameter.
5. Destination validation runs in order: reject remaining braces; reject invalid/non-absolute URI; require http or https; disallow user info, fragment, existing query; reject paths starting /api/gateway ignoring case; require authority in Gateway:AllowedOrigins using case-insensitive comparison. Failure returns (null,502,"Unapproved API destination"). This preserves short-circuit behavior and the null-forgiving operator on the configured array.
6. Switch on route.ApiCode chooses the query allowlist:

| Code | Allowed query parameters |
|---|---|
| GET_CATEGORIES | page, limit |
| GET_DEPENDENT_OPTIONS | page, limit (path inputs consumed separately) |
| GET_CONDITIONAL_FIELDS | page, limit, parentFieldKey, selectedValue |
| FORM_SAVE | static |
| Other codes | None |

7. Iterate the incoming query entries in their existing order. Skip consumed keys. Require an exact ordinal match to an allowed key and exactly one value; otherwise return (null,400,"Unsupported query parameter"). QueryHelpers.AddQueryString encodes each value; null becomes empty string. No validation of page or limit ranges here; the business API owns those rules.
8. Return (new Uri(url),200,null). The 200 is an internal success marker, not the ultimate upstream HTTP status.

### Example
For GET_DEPENDENT_OPTIONS with TargetUrl http://localhost:5196/api/v1/categories/{parentCategoryId}/dependent-options and query parentCategoryId=7&page=1&limit=100, the path token is replaced with 7 and only page and limit are appended.

```mermaid
flowchart TD
 A[API Master mapping] --> B[Substitute supported placeholders]
 B --> C{Valid path inputs?}
 C -- No --> D[400 Invalid path parameter]
 C -- Yes --> E{Approved absolute destination?}
 E -- No --> F[502 Unapproved API destination]
 E -- Yes --> G[Process allowed query keys]
 G --> H{All valid?}
 H -- No --> I[400 Unsupported query parameter]
 H -- Yes --> J[Return URI and internal 200]
```

## 4. Refactoring notes
Only blank lines, switch brace placement and continue statement layout changed. Predicate, regex, comparisons, replacement, evaluation order, status/title strings and return tuple are unchanged.

## 5. Edge cases and gotchas
- Path token names are case-sensitive; consumed keys are case-insensitive, but allowed query keys use ordinal comparison.
- Repeated query values are rejected, not silently reduced to one.
- Existing query or fragment in TargetUrl is rejected rather than merged.
- A missing allowed-origin array can throw because the null-forgiving operator is not a runtime null check.
- The origin check is not a complete DNS or network trust policy; existing behavior is preserved.
- Do not reorder guards: error precedence is part of behavior.

## 6. Future improvement suggestions (not implemented)
Validate configuration at startup, formalize routing templates, strengthen destination policy and use caching only under an approved invalidation policy. These can change failures, routing or request frequency.

## 7. Verification
Static whitespace comparison passed. SQL resolution and target validation cases require runtime testing; see [module review](../README.md).
