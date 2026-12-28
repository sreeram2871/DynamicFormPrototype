using DynamicForm.Gateway.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.AspNetCore.WebUtilities;
using System.Text.RegularExpressions;

namespace DynamicForm.Gateway.Services;

public sealed class ApiRoutingService(GatewayDbContext db, IConfiguration config)
{
    public Task<ApiMaster?> ResolveAsync(int tenant, string code, string method, CancellationToken ct) =>
        db.ApiMaster.AsNoTracking().SingleOrDefaultAsync(x => x.TenantId == tenant &&
            x.ApiCode == code && x.HttpMethod == method && x.IsActive, ct);

    public (Uri? Uri, int Status, string? Error) BuildTarget(ApiMaster route, IQueryCollection query)
    {
        var url = route.TargetUrl;
        var consumed = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (Match token in Regex.Matches(url, @"\{([A-Za-z][A-Za-z0-9_]*)\}"))
        {
            var key = token.Groups[1].Value;
            if (key is not ("parentCategoryId" or "id") || !query.TryGetValue(key, out var value) ||
                value.Count != 1 || !int.TryParse(value[0], out var id) || id <= 0)
                return (null, 400, "Invalid path parameter");
            url = url.Replace(token.Value, id.ToString(System.Globalization.CultureInfo.InvariantCulture));
            consumed.Add(key);
        }
        if (url.Contains('{') || url.Contains('}') ||
            !Uri.TryCreate(url, UriKind.Absolute, out var uri) ||
            uri.Scheme is not ("http" or "https") || uri.UserInfo.Length != 0 ||
            uri.Fragment.Length != 0 || uri.Query.Length != 0 ||
            uri.AbsolutePath.StartsWith("/api/gateway", StringComparison.OrdinalIgnoreCase) ||
            !config.GetSection("Gateway:AllowedOrigins").Get<string[]>()!
                .Contains(uri.GetLeftPart(UriPartial.Authority), StringComparer.OrdinalIgnoreCase))
            return (null, 502, "Unapproved API destination");
        var allowed = route.ApiCode switch
        {
            "GET_CATEGORIES" or "GET_DEPENDENT_OPTIONS" => new[] { "page", "limit" },
            "GET_CONDITIONAL_FIELDS" => new[] { "page", "limit", "parentFieldKey", "selectedValue" },
            "FORM_SAVE" or "FORM_SAVE_WITH_FILES" or "FORM_SAVE_WITH_PROJECT" or "FORM_SAVE_WITH_PROJECT_AND_FILES" => new[] { "static" },
            "FILE_VIEW" or "FILE_DOWNLOAD" => new[] { "attachmentId" },
            _ => Array.Empty<string>()
        };
        foreach (var item in query)
        {
            if (consumed.Contains(item.Key))
                continue;
            if (!allowed.Contains(item.Key, StringComparer.Ordinal) || item.Value.Count != 1)
                return (null, 400, "Unsupported query parameter");
            url = QueryHelpers.AddQueryString(url, item.Key, item.Value[0] ?? "");
        }
        return (new Uri(url), 200, null);
    }
}