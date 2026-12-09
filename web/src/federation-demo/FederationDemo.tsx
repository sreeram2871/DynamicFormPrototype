import { Component, useState } from 'react'
import { remoteLoader } from '../federation/federationRuntime'
import { demoProject } from '../extensions/demoProject'
import { findExtension } from '../extensions/metadata'
import type { ComponentType, FormEvent, ReactNode } from 'react'

/** Contains rendering failures from the optional remote component. */
class RemoteErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    return this.state.failed
      ? <p role="alert">The remote component failed to render. Reload the demo to retry.</p>
      : this.props.children
  }
}

/**
 * Demonstrates host consumption of two federated modules on a separate page.
 * The ordinary form never imports this preview. Loading occurs only after
 * an explicit user action, and all calculation inputs are synthetic.
 */
export function FederationDemo() {
  const [RemoteWelcome, setRemoteWelcome] = useState<ComponentType | null>(null)
  const [loading, setLoading] = useState(false)
  const [componentError, setComponentError] = useState('')
  const [input, setInput] = useState('100')
  const [result, setResult] = useState<number | null>(null)
  const [executing, setExecuting] = useState(false)
  const [methodError, setMethodError] = useState('')

  /** Fetches the exposed React component through the Webpack federation runtime. */
  async function loadWelcome() {
    if (loading || RemoteWelcome) return
    setLoading(true)
    setComponentError('')
    try {
      const extension = findExtension(demoProject, 'WELCOME_UI', 'Component')
      const component = await remoteLoader.getModuleExport(demoProject, extension.module, extension.exportName)
      if (typeof component !== 'function') throw new Error('Expected a component function.')
      // The updater returns the component, rather than invoking it as a state updater.
      setRemoteWelcome(() => component as ComponentType)
    } catch (error) {
      console.error('Unable to load remote component.', error)
      setComponentError('Unable to load P&G component. Check the remote server and reload to retry.')
    } finally {
      setLoading(false)
    }
  }

  /** Invokes the project-owned method with validated input and displays its output. */
  async function handleCalculate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (executing) return
    setResult(null)
    setMethodError('')
    const value = Number(input)
    if (input.trim() === '' || !Number.isFinite(value)) {
      setMethodError('Enter a valid finite number.')
      return
    }

    setExecuting(true)
    try {
      const extension = findExtension(demoProject, 'MULTIPLY_VALUE', 'Method')
      const multiplyByTwo = await remoteLoader.getModuleExport(demoProject, extension.module, extension.exportName)
      if (typeof multiplyByTwo !== 'function') throw new Error('Expected a method.')
      const calculated = multiplyByTwo(value)
      if (!Number.isFinite(calculated)) {
        setMethodError('The result exceeds the supported numeric range.')
        return
      }
      setResult(calculated)
    } catch (error) {
      console.error('Unable to execute remote method.', error)
      setMethodError('Unable to execute P&G method. Check the remote server and reload to retry.')
    } finally {
      setExecuting(false)
    }
  }

  return (
    <main className="federation-demo">
      <header>
        <p>TR-08 / Runtime federation demonstration</p>
        <h1>Core Host — Module Federation</h1>
        <p>The core loads project modules from the independent P&G application.</p>
        <a href="./">Return to existing Dynamic Form</a>
      </header>
      <section className="federation-panel">
        <h2>Remote component</h2>
        <button type="button" onClick={() => void loadWelcome()} disabled={loading || !!RemoteWelcome}>
          {loading ? 'Loading component…' : RemoteWelcome ? 'Component loaded' : 'Load P&G component'}
        </button>
        {componentError && <p role="alert">{componentError}</p>}
        {RemoteWelcome && (
          <RemoteErrorBoundary>
            <RemoteWelcome />
          </RemoteErrorBoundary>
        )}
      </section>
      <section className="federation-panel">
        <h2>Remote method: multiplyByTwo()</h2>
        <form onSubmit={handleCalculate} noValidate>
          <label htmlFor="federation-input">Input value</label>
          <input id="federation-input" type="number" step="any" value={input}
            disabled={executing} onChange={(event) => {
              setInput(event.target.value)
              setResult(null)
              setMethodError('')
            }} />
          <button type="submit" disabled={executing}>
            {executing ? 'Executing…' : 'Execute P&G method'}
          </button>
        </form>
        <div aria-live="polite">
          {methodError && <p role="alert">{methodError}</p>}
          {result !== null && <p className="federation-result">Result: {result}</p>}
        </div>
      </section>
    </main>
  )
}
