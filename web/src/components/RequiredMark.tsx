interface RequiredMarkProps {
  required: boolean
}

export function RequiredMark({ required }: RequiredMarkProps) {
  if (!required) return null

  return (
    <>
      <span className="required-indicator" aria-hidden="true">*</span>
      <span className="sr-only"> required</span>
    </>
  )
}
