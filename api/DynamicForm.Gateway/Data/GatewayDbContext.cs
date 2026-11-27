using Microsoft.EntityFrameworkCore;

namespace DynamicForm.Gateway.Data;

public sealed class ApiMaster
{
    public int Id { get; set; }
    public int TenantId { get; set; }
    public string ApiCode { get; set; } = "";
    public string HttpMethod { get; set; } = "";
    public string TargetUrl { get; set; } = "";
    public bool IsActive { get; set; } = true;
}

public sealed class GatewayDbContext(DbContextOptions<GatewayDbContext> options) : DbContext(options)
{
    public DbSet<ApiMaster> ApiMaster => Set<ApiMaster>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        var e = b.Entity<ApiMaster>();
        e.ToTable("ApiMaster");
        e.Property(x => x.ApiCode).HasMaxLength(100);
        e.Property(x => x.HttpMethod).HasMaxLength(10);
        e.Property(x => x.TargetUrl).HasMaxLength(1000);
        e.HasIndex(x => new { x.TenantId, x.ApiCode, x.HttpMethod }).IsUnique();
    }
}