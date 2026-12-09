import type { ExtensionContext, ExtensionResult } from '../contracts.ts'

/** Uses only synthetic draft values; does not modify persistent core fields. */
export function calculateDiscount(context: ExtensionContext): ExtensionResult {
  if (context.contractVersion !== 1) return { success: false, message: 'Unsupported contract.' }
  const { orderAmount, customerType } = context.formData
  const amount = Number(orderAmount)
  if (!orderAmount?.trim() || !Number.isFinite(amount) || amount < 0 || amount > 100000000 ||
      !['Retail', 'Distributor'].includes(customerType))
    return { success: false, message: 'Enter a valid amount and customer type.' }
  const rate = customerType === 'Distributor' ? 0.15 : 0.10
  const discount = Math.round(amount * rate * 100) / 100
  return { success: true, fieldUpdates: {
    discountAmount: discount.toFixed(2),
    netAmount: (amount - discount).toFixed(2),
  } }
}

/** Demonstration client validation against an existing persisted core field. */
export function validateForm(context: ExtensionContext): ExtensionResult {
  if (context.contractVersion !== 1) return { success: false, message: 'Unsupported contract.' }
  const name = context.formData.name?.trim() ?? ''
  return name.length >= 3
    ? { success: true }
    : { success: false, validationErrors: { name: 'Project rule: name must contain at least three characters.' } }
}
