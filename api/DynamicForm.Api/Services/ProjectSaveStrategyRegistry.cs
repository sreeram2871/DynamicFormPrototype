namespace DynamicForm.Api.Services;

/// <summary>Resolves only explicitly registered project persistence strategies.</summary>
public sealed class ProjectSaveStrategyRegistry
{
    private readonly IReadOnlyDictionary<string, IProjectSaveStrategy> strategies;
    public ProjectSaveStrategyRegistry(IEnumerable<IProjectSaveStrategy> registered)
    {
        var list = registered.ToList();
        if (list.Any(x => string.IsNullOrWhiteSpace(x.ProjectCode)) ||
            list.Select(x => x.ProjectCode).Distinct(StringComparer.Ordinal).Count() != list.Count)
            throw new InvalidOperationException("Invalid or duplicate project save strategy registration.");
        strategies = list.ToDictionary(x => x.ProjectCode, StringComparer.Ordinal);
    }
    public IProjectSaveStrategy? Resolve(string code) => strategies.GetValueOrDefault(code);
}
