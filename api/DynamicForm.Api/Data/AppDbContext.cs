using DynamicForm.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace DynamicForm.Api.Data;

public sealed class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<FormRecord> FormRecords => Set<FormRecord>();
    public DbSet<DynamicFieldDefinition> DynamicFieldDefinitions => Set<DynamicFieldDefinition>();
    public DbSet<DynamicFieldValue> DynamicFieldValues => Set<DynamicFieldValue>();
    public DbSet<DynamicFieldDependency> DynamicFieldDependencies => Set<DynamicFieldDependency>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<FormRecord>().Property(r => r.Id).ValueGeneratedNever();
        modelBuilder.Entity<FormRecord>().HasIndex(r => r.TenantId).IsUnique();

        var definition = modelBuilder.Entity<DynamicFieldDefinition>();
        definition.HasIndex(d => new { d.TenantId, d.Label }).IsUnique();
        definition.HasAlternateKey(d => new { d.TenantId, d.Id })
            .HasName("AK_DynamicFieldDefinitions_TenantId_Id");

        modelBuilder.Entity<DynamicFieldValue>()
            .HasIndex(v => new { v.FormRecordId, v.DynamicFieldDefinitionId })
            .IsUnique();
        modelBuilder.Entity<DynamicFieldValue>()
            .HasOne<FormRecord>()
            .WithMany(r => r.DynamicFieldValues)
            .HasForeignKey(v => v.FormRecordId)
            .OnDelete(DeleteBehavior.Cascade);
        modelBuilder.Entity<DynamicFieldValue>()
            .HasOne<DynamicFieldDefinition>()
            .WithMany()
            .HasForeignKey(v => v.DynamicFieldDefinitionId)
            .OnDelete(DeleteBehavior.Restrict);

        var dependency = modelBuilder.Entity<DynamicFieldDependency>();
        dependency.Property(d => d.ParentFieldKey).HasMaxLength(100).IsRequired();
        dependency.Property(d => d.TriggerValue).HasMaxLength(200).IsRequired();
        dependency.Property(d => d.DisplayOrder).HasDefaultValue(1);
        dependency.Property(d => d.IsActive).HasDefaultValue(true);
        dependency.HasIndex(d => new
        {
            d.TenantId,
            d.ParentFieldKey,
            d.TriggerValue,
            d.DynamicFieldDefinitionId
        }).IsUnique();
        dependency.HasIndex(d => new
        {
            d.TenantId,
            d.ParentFieldKey,
            d.TriggerValue,
            d.IsActive
        });
        dependency.HasOne<DynamicFieldDefinition>()
            .WithMany()
            .HasForeignKey(d => new { d.TenantId, d.DynamicFieldDefinitionId })
            .HasPrincipalKey(d => new { d.TenantId, d.Id })
            .OnDelete(DeleteBehavior.Restrict);
    }
}