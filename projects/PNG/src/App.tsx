import { useState } from 'react'
import type { FormEvent } from 'react'
import WelcomeComponent from './components/WelcomeComponent'
import { multiplyByTwo } from './methods/sampleMethods'

/** Hosts the sample component and method in an independent development preview. */
export function App() {
  const [input, setInput] = useState('100')
  const [result, setResult] = useState<number | null>(null)
  const [error, setError] = useState('')

  /**
   * Validates the preview input, invokes the local sample method and displays
   * its result. This is a direct import inside the project itself; the core
   * will invoke the same method through federation in Phase 3.
   */
  function handleCalculate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const value = Number(input)
    if (input.trim() === '' || !Number.isFinite(value)) {
      setResult(null)
      setError('Enter a valid finite number.')
      return
    }

    const calculated = multiplyByTwo(value)
    if (!Number.isFinite(calculated)) {
      setResult(null)
      setError('The result exceeds the supported numeric range.')
      return
    }

    setError('')
    setResult(calculated)
  }

  return (
    <main className="png-preview">
      <header>
        <p className="png-eyebrow">TR-08 / Phase 2</p>
        <h1>P&amp;G Project Application</h1>
        <p>Standalone project preview — no core host or backend required.</p>
      </header>
      <div className="png-panel">
        <WelcomeComponent />
      </div>
      <section className="png-panel" aria-label="Sample method">
        <h2>Sample method: multiplyByTwo()</h2>
        <form onSubmit={handleCalculate} noValidate>
          <label htmlFor="png-input">Input value</label>
          <input
            id="png-input"
            type="number"
            step="any"
            value={input}
            onChange={(event) => {
              setInput(event.target.value)
              setResult(null)
              setError('')
            }}
          />
          <button type="submit">Execute project method</button>
        </form>
        <div aria-live="polite">
          {error && <p className="png-error" role="alert">{error}</p>}
          {result !== null && <p className="png-result">Result: {result}</p>}
        </div>
      </section>
    </main>
  )
}
