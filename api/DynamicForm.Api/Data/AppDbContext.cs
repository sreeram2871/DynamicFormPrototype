using DynamicForm.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace DynamicForm.Api.Data;

public sealed class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<FormRecord> FormRecords => Set<FormRecord>();

    public DbSet<DynamicFieldDefinition> DynamicFieldDefinitions => Set<DynamicFieldDefinition>();

    public DbSet<DynamicFieldValue> DynamicFieldValues => Set<DynamicFieldValue>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        // Id is assigned manually (max(Id) + 1) in RecordController rather than via SQL identity,
        // so a tenant's first record doesn't need an identity-column migration on the existing table.
        modelBuilder.Entity<FormRecord>().Property(r => r.Id).ValueGeneratedNever();
        // Exactly one FormRecord per tenant.
        modelBuilder.Entity<FormRecord>().HasIndex(r => r.TenantId).IsUnique();

        // A tenant cannot configure the same dynamic field label twice.
        modelBuilder.Entity<DynamicFieldDefinition>()
            .HasIndex(d => new { d.TenantId, d.Label })
            .IsUnique();

        // One value row per (record, field definition) pair.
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
    }
}
